import {createHash} from 'node:crypto';
import {and,eq,inArray,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {appendAudit} from './audit';
import {targetUser} from './guard';
import {bad,conflict,forbidden,notFound} from './http';
import {lockRoleManagement,mayConfigureRole} from './role-management';
import {ROLES,RANK,permissionsFor,type Role} from './permissions';
import {PLATFORM_PERMISSIONS,legacyPlatformPermissions,effectiveRolePermissions,isRetiredSystemRole,APPROVER_DENIED,type PlatformPermission} from './platform-permissions';
import {ProfileInput,saveProfile} from './profile-management';
import {activeTopics} from './taxonomy';
import {invitationRequirements} from './invitations';
import {securityPolicy} from './platform-config';
import type {AuthUser} from './session';
import type {AccountTransaction as Tx} from './account-security';
export type StoredRole=typeof schema.platformRoles.$inferSelect;
export const digest=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const RoleProfileInput=ProfileInput.pick({title:true,affiliation:true,bio:true,expertise:true});
const legacyInput=z.array(z.enum(ROLES).exclude(['reader'])).max(6);
export const AssignmentInput=z.object({requestId:z.uuid(),revision:z.string().regex(/^[a-f0-9]{64}$/),roleIds:z.array(z.uuid()).max(50),legacyRoles:legacyInput.optional(),profile:RoleProfileInput.optional(),reason:z.string().trim().max(500).default('')}).strict();
/** Existing receipt in the append-only audit is sufficient for lost-response recovery. */
export async function roleOperation(tx:Tx,actor:AuthUser,requestId:string|undefined,inputDigest:string,action:string,targetId?:string){
 if(!requestId)return null;
 const [row]=await tx.select({actorId:schema.auditLog.actorId,targetId:schema.auditLog.targetId,action:schema.auditLog.action,after:schema.auditLog.after}).from(schema.auditLog).where(sql`${schema.auditLog.after}->>'requestId'=${requestId}`).limit(1);
 if(!row)return null;const after=row.after as {inputDigest?:string;result?:Record<string,unknown>};
 if(row.actorId!==actor.id||row.action!==action||targetId&&row.targetId!==targetId||after.inputDigest!==inputDigest)throw conflict('This request was already used for different changes. Reload before trying again.');
 return after.result||{ok:true};
}
export async function legacyFor(tx:Pick<Tx,'select'>,id:string):Promise<Role[]>{return ['reader',...(await tx.select({role:schema.userRoles.role}).from(schema.userRoles).where(eq(schema.userRoles.userId,id))).map(r=>r.role)];}
export async function assignedFor(tx:Pick<Tx,'select'>,id:string){return (await tx.select({role:schema.platformRoles}).from(schema.platformRoleGrants).innerJoin(schema.platformRoles,eq(schema.platformRoles.id,schema.platformRoleGrants.roleId)).where(eq(schema.platformRoleGrants.userId,id))).map(r=>r.role);}
export function rawPermissions(roles:Pick<StoredRole,'permissions'>[],legacy:Role[]=[]){return new Set([...permissionsFor(legacy),...legacy.flatMap(r=>legacyPlatformPermissions([r])),...roles.flatMap(r=>r.permissions)]);}
export function validRoleUnion(roles:Pick<StoredRole,'permissions'>[],legacy:Role[]=[]){const p=rawPermissions(roles,legacy);if((p.has('research.review')||p.has('review.perform'))&&[...APPROVER_DENIED].some(v=>p.has(v)))throw bad('An Approver cannot also hold editorial identity-access permissions.','roleIds');return p;}
export function assignmentRules(roles:Pick<StoredRole,'key'|'permissions'>[],legacy:Role[]=[]){const p=rawPermissions(roles,legacy),rules=invitationRequirements(roles);return {...rules,permissions:p,reviewer:rules.reviewer||legacy.includes('reviewer'),research:rules.research||legacy.includes('contributor'),contributor:rules.contributor||legacy.includes('contributor')||legacy.includes('reviewer'),bioMax:rules.expert?120:160};}
export async function validateNewRoleProfile(tx:Tx,user:typeof schema.users.$inferSelect,before:StoredRole[],after:StoredRole[],legacyBefore:Role[],legacyAfter:Role[],input?:z.infer<typeof RoleProfileInput>){
 const old=assignmentRules(before,legacyBefore),next=assignmentRules(after,legacyAfter),[profile]=await tx.select().from(schema.profiles).where(eq(schema.profiles.userId,user.id));
 const merged={...profile,...input};
 if((next.research&&!old.research||next.reviewer&&!old.reviewer||next.expert&&!old.expert)&&!merged.title?.trim())throw bad('Provide a designation for the added role.','profile.title');
 if(next.contributor&&!old.contributor){if(!merged.expertise?.length)throw bad('Choose 1 to 5 expertise areas for the added role.','profile.expertise');}
 if((next.research&&!old.research||next.reviewer&&!old.reviewer)&&!merged.affiliation?.trim())throw bad('Provide an institution for the added role.','profile.affiliation');
 if(next.reviewer&&!old.reviewer&&(merged.bio?.trim().length||0)<20)throw bad('Provide a professional description of at least 20 characters.','profile.bio');
 if(next.expert&&!old.expert&&!merged.bio?.trim())throw bad('Provide a short professional biography for the Expert role.','profile.bio');
 if((next.bioMax<old.bioMax||input?.bio!==undefined)&&(merged.bio?.length||0)>next.bioMax)throw bad(`Use at most ${next.bioMax} characters for these roles.`,'profile.bio');
 if(input&&Object.keys(input).length){try{await saveProfile(tx,user,{platformRoles:after,permissions:next.permissions},input);}catch(e){if(e&&typeof e==='object'&&'field' in e&&typeof e.field==='string')e.field='profile.'+e.field;throw e;}}
 return next;
}
function canAssign(actor:AuthUser,role:StoredRole){try{mayConfigureRole(actor,{...role,permissions:effectiveRolePermissions(role.key,role.permissions)});return true;}catch{return false;}}
function legacyGrant(actor:AuthUser,role:Role){if(role==='super_admin'||RANK[role]>=actor.rank)throw forbidden('You can only manage roles ranked below your own account.');const p=rawPermissions([], [role]);if(!actor.roles.includes('super_admin')&&!actor.platformRoles.some(r=>r.key==='super_admin')&&[...p].some(v=>!actor.permissions.has(v as never)))throw forbidden('You cannot grant or remove permissions you do not hold.');}
async function assignmentState(tx:Tx,actor:AuthUser,id:string){
 const {user,roles:legacy}=await targetUser(actor,id,false,tx);if(user.deletedAt)throw conflict('Restore this account before changing its roles.');if(user.status==='banned')throw conflict('Permanently restricted accounts are read-only.');
 const [locked]=await tx.select().from(schema.users).where(eq(schema.users.id,id)).for('update');
 if(locked.passwordHash==='!invited'){
  const [invitation]=await tx.select({revokedAt:schema.userInvitations.revokedAt}).from(schema.userInvitations).where(eq(schema.userInvitations.userId,id));
  if(invitation?.revokedAt)throw conflict('This invitation has been revoked.');
 }
 const assigned=await assignedFor(tx,id),all=await tx.select().from(schema.platformRoles),[profile]=await tx.select().from(schema.profiles).where(eq(schema.profiles.userId,id));
 const revision=digest([locked.statusVersion,legacy.slice().sort(),assigned.map(r=>r.id).sort(),all.map(r=>[r.id,r.version]).sort(),profile||null]);
 return {user:locked,legacy,assigned,all,profile,revision};
}
export async function assignmentOptions(initial:AuthUser,id:string){return db.transaction(async tx=>{
 const actor=await lockRoleManagement(tx,initial,'users.assign_roles'),s=await assignmentState(tx,actor,id),policy=await securityPolicy(tx);
 return {name:s.user.name,revision:s.revision,assigned:s.assigned.map(r=>r.id),legacyRoles:s.legacy.filter(r=>r!=='reader'),legacyAssignable:Object.fromEntries(s.legacy.filter(r=>r!=='reader').map(r=>{try{legacyGrant(actor,r);return [r,true];}catch{return [r,false];}})),legacyPermissions:Object.fromEntries(s.legacy.filter(r=>r!=='reader').map(r=>[r,[...rawPermissions([], [r])]])),roles:s.all.filter(r=>!isRetiredSystemRole(r.key)&&canAssign(actor,r)||s.assigned.some(a=>a.id===r.id)).map(r=>({...r,permissions:effectiveRolePermissions(r.key,r.permissions),assignable:canAssign(actor,r)})),profile:{title:s.profile?.title||'',affiliation:s.profile?.affiliation||'',bio:s.profile?.bio||'',expertise:s.profile?.expertise||[]},topics:await activeTopics(),extraMfaRoleKeys:policy.additionalMfaRoleKeys,mfaRequiredByAdmin:s.user.mfaRequiredByAdmin,canEditProfile:actor.permissions.has('users.edit')};
});}
type AssignmentChange=z.infer<typeof AssignmentInput>|{roleId?:string;role?:Role;grant:boolean;profile?:z.infer<typeof RoleProfileInput>;reason?:string};
export async function replaceAssignments(req:Request,initial:AuthUser,id:string,data:AssignmentChange){
 return db.transaction(async tx=>replaceAssignmentsInTransaction(req,tx,await lockRoleManagement(tx,initial,'users.assign_roles'),id,data));
}
export async function replaceAssignmentsInTransaction(req:Request,tx:Tx,actor:AuthUser,id:string,data:AssignmentChange){
 const s=await assignmentState(tx,actor,id),modern='roleIds' in data;
 const inputDigest=digest(data),requestId=modern?data.requestId:undefined;
 const replay=await roleOperation(tx,actor,requestId,inputDigest,'user.roles_changed',id);if(replay)return {...replay,replayed:true};
 if(modern&&s.revision!==data.revision)throw conflict('Roles or profile details changed while you were editing. Reload the saved record before trying again.');
 const requested=modern?data.roleIds:data.roleId?(data.grant?[...new Set([...s.assigned.map(r=>r.id),data.roleId])]:s.assigned.map(r=>r.id).filter(r=>r!==data.roleId)):s.assigned.map(r=>r.id);
 if(new Set(requested).size!==requested.length)throw bad('Choose each role once.','roleIds');
 const next=s.all.filter(r=>requested.includes(r.id));if(next.length!==requested.length)throw bad('Choose existing roles.','roleIds');
 let legacy:Role[]=modern?['reader',...(data.legacyRoles??s.legacy.filter(r=>r!=='reader'))]:data.role?(data.grant?[...new Set([...s.legacy,data.role])]:s.legacy.filter(r=>r!==data.role)):s.legacy;
 legacy=[...new Set(legacy)];if(modern&&legacy.some(r=>!s.legacy.includes(r)))throw bad('Legacy roles can only be removed here. Choose a current role instead.','legacyRoles');
 const changedRoles=s.all.filter(r=>s.assigned.some(a=>a.id===r.id)!==next.some(a=>a.id===r.id));for(const role of changedRoles)mayConfigureRole(actor,{...role,permissions:effectiveRolePermissions(role.key,role.permissions)});
 for(const role of [...new Set([...s.legacy,...legacy])])if(s.legacy.includes(role)!==legacy.includes(role))legacyGrant(actor,role);
 if(changedRoles.some(r=>isRetiredSystemRole(r.key)&&next.some(n=>n.id===r.id)))throw bad('Choose the Academic or PSF Reviewer role instead of the former Approver role.','roleIds');
 validRoleUnion(next,legacy);if(s.user.passwordHash==='!invited'&&!next.length&&legacy.length<=1)throw bad('An unused invitation must keep at least one role. Revoke the invitation to remove its access.','roleIds');
 if(data.profile&&Object.keys(data.profile).length&&!actor.permissions.has('users.edit')){
  // Role setup permits contributor fields for a newly added contributor and newly required track fields; unrelated profile edits stay guarded.
  const old=assignmentRules(s.assigned,s.legacy),n=assignmentRules(next,legacy);const allowed=new Set<string>();
  if(n.contributor&&!old.contributor){allowed.add('title');allowed.add('expertise');}if(n.research&&!old.research||n.reviewer&&!old.reviewer)allowed.add('affiliation');if(n.expert&&!old.expert||n.reviewer&&!old.reviewer||n.bioMax<old.bioMax)allowed.add('bio');
  if(Object.keys(data.profile).some(k=>!allowed.has(k)))throw forbidden('You may only supply profile fields newly required by the selected roles.');
 }
 await validateNewRoleProfile(tx,s.user,s.assigned,next,s.legacy,legacy,data.profile);
 const changed=changedRoles.length>0||digest(s.legacy.slice().sort())!==digest(legacy.slice().sort());
 if(changed){
  for(const role of changedRoles){if(next.some(r=>r.id===role.id))await tx.insert(schema.platformRoleGrants).values({userId:id,roleId:role.id,grantedBy:actor.id});else await tx.delete(schema.platformRoleGrants).where(and(eq(schema.platformRoleGrants.userId,id),eq(schema.platformRoleGrants.roleId,role.id)));}
  for(const role of [...new Set([...s.legacy,...legacy])])if(role!=='reader'&&s.legacy.includes(role)!==legacy.includes(role)){if(legacy.includes(role))await tx.insert(schema.userRoles).values({userId:id,role,grantedBy:actor.id});else await tx.delete(schema.userRoles).where(and(eq(schema.userRoles.userId,id),eq(schema.userRoles.role,role)));}
  await tx.update(schema.sessions).set({revokedAt:new Date()}).where(eq(schema.sessions.userId,id));
 }
 const result={ok:true,changed};if(changed||data.profile&&Object.keys(data.profile).length)await appendAudit(req,{actorId:actor.id,actorEmail:actor.email,action:'user.roles_changed',targetType:'user',targetId:id,before:{roles:s.assigned.map(r=>({id:r.id,name:r.name})),legacy:s.legacy.filter(r=>r!=='reader')},after:{roles:next.map(r=>({id:r.id,name:r.name})),legacy:legacy.filter(r=>r!=='reader'),reason:data.reason||'',profileFields:Object.keys(data.profile||{}),requestId,inputDigest,result}},tx);
 return result;
}
