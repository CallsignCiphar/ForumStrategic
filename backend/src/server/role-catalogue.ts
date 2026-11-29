import {randomUUID} from 'node:crypto';
import {and,eq,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {appendAudit} from './audit';
import {bad,conflict,forbidden,notFound} from './http';
import {lockRoleManagement,mayConfigureRole,RoleInput} from './role-management';
import {assignedFor,legacyFor,validRoleUnion,validateNewRoleProfile,roleOperation,digest,type StoredRole} from './role-assignments';
import {targetUser} from './guard';
import type {AuthUser} from './session';
import type {AccountTransaction as Tx} from './account-security';
import {PLATFORM_PERMISSIONS,effectiveRolePermissions,isRetiredSystemRole} from './platform-permissions';
export const CreateRoleInput=RoleInput.extend({requestId:z.uuid().optional()});
export const EditRoleInput=RoleInput.extend({version:z.number().int().positive(),requestId:z.uuid().optional(),acknowledgeSystemChange:z.boolean().default(false)});
export const DeleteRoleInput=z.object({requestId:z.uuid().optional(),revision:z.string().regex(/^[a-f0-9]{64}$/).optional(),reassignTo:z.uuid().optional(),replacementVersion:z.number().int().positive().optional(),reason:z.string().trim().max(500).default('')}).strict();
const superAdmin=(actor:AuthUser)=>actor.roles.includes('super_admin')||actor.platformRoles.some(r=>r.key==='super_admin');
async function uniqueName(tx:Tx,name:string,id?:string){const [existing]=await tx.select({id:schema.platformRoles.id}).from(schema.platformRoles).where(sql`lower(trim(${schema.platformRoles.name}))=lower(${name}) ${id?sql`and ${schema.platformRoles.id}<>${id}`:sql``}`).limit(1);if(existing)throw conflict('A role with this name already exists. Choose a different name.','name');}
async function manageable(tx:Tx,actor:AuthUser,id:string,deleting=false){
 const [role]=await tx.select().from(schema.platformRoles).where(eq(schema.platformRoles.id,id)).for('update');if(!role)throw notFound('Role not found.');
 if(role.key==='super_admin'||role.rank>=actor.rank||deleting&&role.system)throw forbidden('This role cannot be changed by your account.');
 if((role.system||role.permissions.includes('roles.manage'))&&!superAdmin(actor))throw forbidden('Only a Super Admin may edit system roles.');
 const [own]=await tx.select().from(schema.platformRoleGrants).where(and(eq(schema.platformRoleGrants.roleId,id),eq(schema.platformRoleGrants.userId,actor.id)));if(own)throw forbidden('You cannot change a role assigned to your own account.');
 return role;
}
async function holders(tx:Tx,id:string){return (await tx.select({userId:schema.platformRoleGrants.userId}).from(schema.platformRoleGrants).where(eq(schema.platformRoleGrants.roleId,id))).map(g=>g.userId).sort();}
async function deletionRevision(tx:Tx,role:StoredRole){const ids=await holders(tx,role.id);const rows=[];for(const id of ids){const [user]=await tx.select({status:schema.users.status,statusVersion:schema.users.statusVersion}).from(schema.users).where(eq(schema.users.id,id));const roles=await assignedFor(tx,id),legacy=await legacyFor(tx,id),[profile]=await tx.select().from(schema.profiles).where(eq(schema.profiles.userId,id));rows.push([id,user,roles.map(r=>[r.id,r.version]).sort(),legacy.slice().sort(),profile]);}return {ids,revision:digest([role,rows])};}
export async function roleDeletePreview(initial:AuthUser,id:string){return db.transaction(async tx=>{
 const actor=await lockRoleManagement(tx,initial,'roles.manage'),role=await manageable(tx,actor,id,true),{ids,revision}=await deletionRevision(tx,role);
 const roles=await tx.select().from(schema.platformRoles);const items=roles.filter(r=>{if(r.id===id||isRetiredSystemRole(r.key))return false;try{mayConfigureRole(actor,{...r,permissions:effectiveRolePermissions(r.key,r.permissions)});return true;}catch{return false;}});
 // No holder identities are disclosed by roles.manage alone.
 return {name:role.name,userCount:ids.length,revision,roles:items.map(role=>({...role,permissions:effectiveRolePermissions(role.key,role.permissions)})),canReassign:actor.permissions.has('users.assign_roles')};
});}
export async function createRole(req:Request,initial:AuthUser,data:z.infer<typeof CreateRoleInput>){return db.transaction(async tx=>{
 const actor=await lockRoleManagement(tx,initial,'roles.manage');mayConfigureRole(actor,data);const inputDigest=digest(data),replay=await roleOperation(tx,actor,data.requestId,inputDigest,'role.created');
 if(replay){const [item]=await tx.select().from(schema.platformRoles).where(eq(schema.platformRoles.id,String(replay.id)));if(!item)throw conflict('This role was removed after creation. Reload the role list.');return {item,replayed:true};}
 await uniqueName(tx,data.name);const {requestId,...values}=data;const [item]=await tx.insert(schema.platformRoles).values({...values,key:'custom_'+randomUUID()}).returning();
 await appendAudit(req,{actorId:actor.id,actorEmail:actor.email,action:'role.created',targetType:'role',targetId:item.id,after:{...item,requestId,inputDigest,result:{id:item.id}}},tx);return {item};
});}
export async function editRole(req:Request,initial:AuthUser,id:string,data:z.infer<typeof EditRoleInput>){return db.transaction(async tx=>{
 const actor=await lockRoleManagement(tx,initial,'roles.manage'),before=await manageable(tx,actor,id);mayConfigureRole(actor,data);
 const inputDigest=digest(data),replay=await roleOperation(tx,actor,data.requestId,inputDigest,'role.updated',id);if(replay)return {item:before,replayed:true};
 if(before.version!==data.version)throw conflict('This role changed in another session. Reload before saving.');
 if(before.system&&!data.acknowledgeSystemChange)throw bad('Confirm that this system-role change affects every assigned account.','acknowledgeSystemChange');
 await uniqueName(tx,data.name,id);
 const ids=await holders(tx,id),next={...before,...data};
 for(const userId of ids){const {user,roles:legacy}=await targetUser(actor,userId,false,tx);if(user.status==='banned')throw conflict('This role belongs to a permanently restricted account. Its retained role history is read-only.');const assigned=await assignedFor(tx,userId),after=assigned.map(r=>r.id===id?next:r);validRoleUnion(after,legacy);try{await validateNewRoleProfile(tx,user,assigned,after,legacy,legacy);}catch(e){if(e instanceof Error)throw conflict('One or more assigned accounts need profile details for these capabilities. Update those profiles before changing this role.');throw e;}}
 const {version,requestId,acknowledgeSystemChange,...values}=data;
 const [item]=await tx.update(schema.platformRoles).set({...values,version:version+1,updatedAt:new Date()}).where(eq(schema.platformRoles.id,id)).returning();
 for(const userId of ids)await tx.update(schema.sessions).set({revokedAt:new Date()}).where(eq(schema.sessions.userId,userId));
 await appendAudit(req,{actorId:actor.id,actorEmail:actor.email,action:'role.updated',targetType:'role',targetId:id,before,after:{...item,requestId,inputDigest,result:{id}}},tx);return {item};
});}
export async function deleteRole(req:Request,initial:AuthUser,id:string,data:z.infer<typeof DeleteRoleInput>){return db.transaction(async tx=>{
 const actor=await lockRoleManagement(tx,initial,'roles.manage');if(data.reassignTo&&!actor.permissions.has('users.assign_roles'))throw forbidden('Reassigning accounts also requires permission to assign user roles.');
 const inputDigest=digest(data),replay=await roleOperation(tx,actor,data.requestId,inputDigest,'role.deleted',id);if(replay)return {...replay,replayed:true};
 const before=await manageable(tx,actor,id,true),{ids,revision}=await deletionRevision(tx,before);
 if(data.revision&&data.revision!==revision)throw conflict('This role or its assigned accounts changed. Reload the removal review.');
 if(ids.length&&!data.reassignTo)throw conflict('Choose a replacement role before removing a role assigned to accounts.');
 if(ids.length&&!data.revision)throw conflict('Review the current role and assigned accounts before reassigning them.');
 let replacement:StoredRole|undefined;
 if(data.reassignTo){if(data.reassignTo===id)throw bad('Choose a different replacement role.','reassignTo');[replacement]=await tx.select().from(schema.platformRoles).where(eq(schema.platformRoles.id,data.reassignTo));if(!replacement||isRetiredSystemRole(replacement.key))throw bad('The replacement role is unavailable.','reassignTo');mayConfigureRole(actor,{...replacement,permissions:effectiveRolePermissions(replacement.key,replacement.permissions)});if(data.replacementVersion!==replacement.version)throw conflict('The replacement role changed. Reload the removal review.');}
 for(const userId of ids){const {user,roles:legacy}=await targetUser(actor,userId,false,tx);if(user.status==='banned')throw conflict('Permanently restricted accounts retain their role history. This role cannot be removed.');const assigned=await assignedFor(tx,userId),next=assigned.filter(r=>r.id!==id);if(replacement&&!next.some(r=>r.id===replacement!.id))next.push(replacement);validRoleUnion(next,legacy);try{await validateNewRoleProfile(tx,user,assigned,next,legacy,legacy);}catch(e){if(e instanceof Error)throw conflict('One or more accounts need profile details for the replacement role. Update those profiles or choose another role.');throw e;}}
 // Validate the entire group before mutating any account; preserve unrelated grant provenance.
 for(const userId of ids){await tx.delete(schema.platformRoleGrants).where(and(eq(schema.platformRoleGrants.userId,userId),eq(schema.platformRoleGrants.roleId,id)));if(replacement)await tx.insert(schema.platformRoleGrants).values({userId,roleId:replacement.id,grantedBy:actor.id}).onConflictDoNothing();await tx.update(schema.sessions).set({revokedAt:new Date()}).where(eq(schema.sessions.userId,userId));await appendAudit(req,{actorId:actor.id,actorEmail:actor.email,action:'user.roles_reassigned',targetType:'user',targetId:userId,before:{roleId:id,name:before.name},after:{roleId:replacement?.id,name:replacement?.name,reason:data.reason}},tx);}
 await tx.delete(schema.platformRoles).where(eq(schema.platformRoles.id,id));const result={ok:true,reassigned:ids.length};
 await appendAudit(req,{actorId:actor.id,actorEmail:actor.email,action:'role.deleted',targetType:'role',targetId:id,before,after:{replacementId:replacement?.id||null,reason:data.reason,requestId:data.requestId,inputDigest,result}},tx);return result;
});}

export async function roleCreationOptions(initial:AuthUser){return db.transaction(async tx=>{const actor=await lockRoleManagement(tx,initial,'roles.manage'),all=await tx.select().from(schema.platformRoles);return {permissions:PLATFORM_PERMISSIONS,items:all.filter(r=>{try{mayConfigureRole(actor,{...r,permissions:effectiveRolePermissions(r.key,r.permissions)});return true;}catch{return false;}}).map(role=>({...role,permissions:effectiveRolePermissions(role.key,role.permissions)}))};});}
