import {randomUUID} from 'node:crypto';
import {and,eq,gt,inArray,isNull,lte,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {invitationToken,randomToken,sha256} from './crypto';
import {bad,conflict,notFound} from './http';
import {appendAudit} from './audit';
import {templateFields} from './email-templates';
import {lockRoleManagement,mayConfigureRole} from './role-management';
import {targetUser} from './guard';
import {emailIsBlocked,lockEmail} from './email-blocklist';
import {ProfileInput,saveProfile} from './profile-management';
import {activeTopics} from './taxonomy';
import {securityPolicy} from './platform-config';
import {ADMIN_PERMISSIONS,APPROVER_DENIED,effectiveRolePermissions,isRetiredSystemRole,type PlatformPermission} from './platform-permissions';
import type {AuthUser} from './session';
import type {AccountTransaction} from './account-security';
import {notify} from './notifications';
import {accessFor} from './access';
import {accountIsAvailable} from './account-state';

type InviteRole=typeof schema.platformRoles.$inferSelect;
export const InvitationInput=z.object({
 requestId:z.uuid().optional(),name:ProfileInput.shape.name,firstName:ProfileInput.shape.firstName,lastName:ProfileInput.shape.lastName,
 personalMessage:z.string().trim().max(500,"Use 500 characters or fewer for the personal message.")
  .refine(text=>!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text),"Remove invalid characters from the personal message.")
  .transform(text=>text||undefined).optional(),
 email:z.string().trim().toLowerCase().email().max(254),roleIds:z.array(z.uuid()).min(1).max(10),
 institution:z.string().trim().max(120).default(''),designation:z.string().trim().max(80).default(''),description:z.string().trim().max(600).default(''),
 expertise:z.array(z.string().trim().min(2).max(200)).max(5).default([]),
 department:ProfileInput.shape.department,programme:ProfileInput.shape.programme,graduationStatus:ProfileInput.shape.graduationStatus,graduationYear:ProfileInput.shape.graduationYear,
 socialLinks:ProfileInput.shape.socialLinks,affiliationType:ProfileInput.shape.affiliationType,orcid:ProfileInput.shape.orcid,scholarUrl:ProfileInput.shape.scholarUrl,linkedInUrl:ProfileInput.shape.linkedInUrl,xUrl:ProfileInput.shape.xUrl,website:ProfileInput.shape.website,
 photoId:ProfileInput.shape.photoId,isPublic:z.boolean().default(false),requireMfa:z.boolean().default(false),
}).strict();
export function invitationRequirements(roles:Pick<InviteRole,'key'|'permissions'>[]){
 const permissions=new Set(roles.flatMap(r=>effectiveRolePermissions(r.key,r.permissions))),reviewer=permissions.has('research.review'),research=roles.some(r=>r.key==='research_writer'),expert=roles.some(r=>r.key==='expert');
 const contributor=reviewer||roles.some(r=>['article_writer','research_writer','expert'].includes(r.key));
 return {permissions,reviewer,research,expert,contributor,bioMax:expert?120:160,mandatoryMfa:reviewer||[...permissions].some(p=>ADMIN_PERMISSIONS.has(p as PlatformPermission))};
}
function grantable(actor:AuthUser,roles:InviteRole[]){
 for(const role of roles)mayConfigureRole(actor,{...role,permissions:effectiveRolePermissions(role.key,role.permissions)});
 const requirements=invitationRequirements(roles);
 if(requirements.reviewer&&[...APPROVER_DENIED].some(p=>requirements.permissions.has(p)))throw bad('An Approver cannot also hold editorial identity-access permissions.','roleIds');
 return requirements;
}
export async function invitationOptions(actor:AuthUser){return db.transaction(async tx=>{
 const current=await lockRoleManagement(tx,actor,'users.create'),roles=await tx.select().from(schema.platformRoles),policy=await securityPolicy(tx);
 const items=roles.filter(role=>{if(isRetiredSystemRole(role.key))return false;try{grantable(current,[role]);return true;}catch{return false;}});
 return {items:items.map(role=>({...role,permissions:effectiveRolePermissions(role.key,role.permissions)})),mandatoryMfaRoleIds:items.filter(r=>invitationRequirements([r]).mandatoryMfa||policy.additionalMfaRoleKeys.includes(r.key)).map(r=>r.id),topics:await activeTopics()};
});}
export const invitationUrl=(token:string)=>(process.env.SITE_URL||process.env.FRONTEND_PUBLIC_URL||'http://www.localhost:3001').replace(/\/$/,'')+'/set-password?token='+token;
async function queueInvitation(tx:AccountTransaction,user:{id:string;email:string;name:string},roles:InviteRole[],token:string,inviter:string,personalMessage?:string){
 const url=invitationUrl(token),names=roles.map(r=>r.name).join(', ');
 const note=personalMessage?'\n\nPersonal message from '+inviter+'\n'+personalMessage:'';
 const [mail]=await tx.insert(schema.emailOutbox).values({to:user.email,recipientId:user.id,kind:'invitation',subject:'You’ve been invited to Pakistan Strategic Forum',body:`Hello ${user.name},\n\nYou have been invited to join Pakistan Strategic Forum as ${names}.${note}\n\nSet up your account using this single-use link within 72 hours:\n${url}\n\nIf you were not expecting this invitation, you can ignore it.`,...templateFields({key:'invite',variables:{firstName:user.name.split(' ')[0],inviterName:inviter,roleNames:names,actionUrl:url}})}).returning({id:schema.emailOutbox.id});return mail.id;
}
export async function createInvitation(req:Request,initial:AuthUser,d:z.infer<typeof InvitationInput>){
 const id=d.requestId||randomUUID(),requestHash=sha256(JSON.stringify({...d,requestId:undefined,roleIds:[...new Set(d.roleIds)].sort(),expertise:[...d.expertise].sort()}));
 return db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,initial,'users.create');
  const roles=await tx.select().from(schema.platformRoles).where(inArray(schema.platformRoles.id,[...new Set(d.roleIds)]));
  if(roles.length!==new Set(d.roleIds).size)throw bad('Choose existing roles.','roleIds');
  if(roles.some(r=>isRetiredSystemRole(r.key)))throw bad('Choose the Academic or PSF Reviewer role instead of the former Approver role.','roleIds');
  const rules=grantable(actor,roles),[prior]=await tx.select().from(schema.userInvitations).where(eq(schema.userInvitations.id,id));
  if(prior){if(prior.invitedBy!==actor.id||prior.requestHash!==requestHash)throw conflict('This request was already used for different details. Start a new invitation.');await targetUser(actor,prior.userId,false,tx);return {userId:prior.userId,invitationId:prior.id,expiresAt:prior.expiresAt,replayed:true,mailId:null};}
  if((d.firstName===undefined)!==(d.lastName===undefined)||!d.name&&!d.firstName)throw bad('Provide both first and last names.','firstName');
  const name=d.firstName?d.firstName+' '+d.lastName:d.name!;
  if(d.name&&d.firstName&&d.name!==name)throw bad('The full name must match the first and last names.','firstName');
  if((rules.research||rules.reviewer||rules.expert)&&!d.designation)throw bad('Provide a designation for this role.','designation');
  if(d.orcid)throw bad('ORCID is no longer collected. Use the social and professional links list.','orcid');
  if((rules.research||rules.reviewer)&&!d.institution)throw bad('Provide an institution for this role.','institution');
  if(rules.reviewer&&d.description.length<20)throw bad('Provide a professional description of at least 20 characters.','description');
  if(rules.expert&&!d.description)throw bad('Provide a short professional biography.','description');
  if(d.description.length>rules.bioMax)throw bad(`Use at most ${rules.bioMax} characters for these roles.`,'description');
  if(rules.contributor&&!d.expertise.length)throw bad('Choose 1 to 5 areas of expertise.','expertise');
  if(!rules.contributor&&(d.isPublic||d.description||d.expertise.length||d.institution||d.socialLinks?.length||d.affiliationType||d.orcid||d.scholarUrl||d.linkedInUrl||d.xUrl||d.website||d.department))throw bad('These profile details apply only to contributor roles.','roleIds');
  if(!rules.research&&(d.programme||d.graduationStatus||d.graduationYear))throw bad('Education details apply only to Research Writers.','programme');
  await lockEmail(tx,d.email);const [existing]=await tx.select({id:schema.users.id}).from(schema.users).where(eq(schema.users.email,d.email));
  if(existing||await emailIsBlocked(tx,d.email))throw conflict('This email cannot be invited. Check existing users and applications.','email');
  const [user]=await tx.insert(schema.users).values({name,email:d.email,passwordHash:'!invited',mfaRequiredByAdmin:d.requireMfa}).returning();
  await tx.insert(schema.platformRoleGrants).values(roles.map(r=>({userId:user.id,roleId:r.id,grantedBy:actor.id})));
  if(d.photoId){const [photo]=await tx.select().from(schema.profilePhotos).where(eq(schema.profilePhotos.id,d.photoId)).for('update');if(!photo||photo.userId||photo.uploadedBy!==actor.id||!photo.expiresAt||photo.expiresAt<=new Date())throw bad('Upload a current invitation photo from this account.','photoId');await tx.update(schema.profilePhotos).set({userId:user.id}).where(eq(schema.profilePhotos.id,photo.id));}
  await saveProfile(tx,user,{platformRoles:roles,permissions:rules.permissions},{firstName:d.firstName,lastName:d.lastName,title:d.designation,affiliation:d.institution,bio:d.description,...d.expertise.length?{expertise:d.expertise}:{},department:d.department,programme:d.programme,graduationStatus:d.graduationStatus,graduationYear:d.graduationYear,socialLinks:d.socialLinks,affiliationType:d.affiliationType||(d.institution?'institution':'independent'),orcid:d.orcid,scholarUrl:d.scholarUrl,linkedInUrl:d.linkedInUrl,xUrl:d.xUrl,website:d.website,photoId:d.photoId,isPublic:d.isPublic},undefined,d.isPublic);
  const nonce=randomToken(),token=invitationToken(id,nonce),expiresAt=new Date(Date.now()+72*3600000);
  await tx.insert(schema.userInvitations).values({id,userId:user.id,tokenHash:sha256(token),linkNonce:nonce,requestHash,expiresAt,invitedBy:actor.id});
  await tx.delete(schema.pendingSignups).where(eq(schema.pendingSignups.email,d.email));
  const mailId=await queueInvitation(tx,user,roles,token,actor.name,d.personalMessage);
  await appendAudit(req,{actorId:actor.id,actorEmail:actor.email,action:'user.invited',targetType:'user',targetId:user.id,after:{roles:roles.map(r=>r.key),publicProfile:d.isPublic,requireMfa:d.requireMfa,photoId:d.photoId||null}},tx);
  return {userId:user.id,invitationId:id,expiresAt,replayed:false,mailId};
 });
}
export async function manageInvitation(req:Request,initial:AuthUser,id:string,action:'resend'|'revoke'|'copy'){
 return db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,initial,'users.create'),[row]=await tx.select().from(schema.userInvitations).where(eq(schema.userInvitations.id,id)).for('update');
  if(!row)throw notFound();if(row.usedAt)throw conflict('This invitation has already been accepted.');
  const {user}=await targetUser(actor,row.userId,false,tx);
  if(user.passwordHash!=='!invited'||user.deletedAt||action!=='revoke'&&(row.revokedAt||user.status!=='active'))throw conflict('This account cannot receive an invitation.');
  if(row.revokedAt)return {ok:true,url:undefined,expiresAt:row.expiresAt,mailId:undefined};
  const roles=await tx.select({role:schema.platformRoles}).from(schema.platformRoleGrants).innerJoin(schema.platformRoles,eq(schema.platformRoles.id,schema.platformRoleGrants.roleId)).where(eq(schema.platformRoleGrants.userId,user.id));
  if(action!=='revoke'){if(!roles.length)throw conflict('Assign an eligible role before sending an invitation.');grantable(actor,roles.map(r=>r.role));}
  let url:string|undefined,mailId:string|undefined,expiresAt=row.expiresAt;
  if(action==='copy'){
   if(expiresAt<=new Date())throw conflict('This invitation has expired. Resend it to create a new link.');
   if(!row.linkNonce)throw conflict('Resend this invitation before copying its link.');
   const token=invitationToken(row.id,row.linkNonce);if(sha256(token)!==row.tokenHash)throw conflict('Resend this invitation to create a current link.');url=invitationUrl(token);
  }else{
   await tx.update(schema.emailOutbox).set({sentAt:new Date(),providerId:'suppressed',deliveryState:'suppressed',lastError:'Invitation replaced or revoked'}).where(and(eq(schema.emailOutbox.recipientId,user.id),eq(schema.emailOutbox.kind,'invitation'),isNull(schema.emailOutbox.sentAt)));
   if(action==='resend'){const nonce=randomToken(),token=invitationToken(row.id,nonce);expiresAt=new Date(Date.now()+72*3600000);await tx.update(schema.userInvitations).set({linkNonce:nonce,tokenHash:sha256(token),expiresAt}).where(eq(schema.userInvitations.id,id));mailId=await queueInvitation(tx,user,roles.map(r=>r.role),token,actor.name);}
   else{
    const now=new Date();
    await tx.update(schema.userInvitations).set({revokedAt:now,linkNonce:null}).where(eq(schema.userInvitations.id,id));
    await tx.update(schema.users).set({statusVersion:sql`${schema.users.statusVersion}+1`,updatedAt:now}).where(eq(schema.users.id,user.id));
    await tx.delete(schema.platformRoleGrants).where(eq(schema.platformRoleGrants.userId,user.id));
    await tx.delete(schema.userRoles).where(eq(schema.userRoles.userId,user.id));
    await tx.update(schema.sessions).set({revokedAt:now}).where(and(eq(schema.sessions.userId,user.id),isNull(schema.sessions.revokedAt)));
    await tx.update(schema.authTokens).set({usedAt:now}).where(and(eq(schema.authTokens.userId,user.id),isNull(schema.authTokens.usedAt)));
    await tx.update(schema.trustedDevices).set({revokedAt:now}).where(and(eq(schema.trustedDevices.userId,user.id),isNull(schema.trustedDevices.revokedAt)));
   }
  }
  await appendAudit(req,{actorId:actor.id,actorEmail:actor.email,action:'invitation.'+action,targetType:'user',targetId:user.id},tx);
  return {ok:true,url,expiresAt,mailId};
 });
}
export async function invitationAccess(userId:string,reader:Pick<typeof db,'select'>=db){const roles=await reader.select({role:schema.userRoles.role}).from(schema.userRoles).where(eq(schema.userRoles.userId,userId));return accessFor(userId,['reader',...roles.map(r=>r.role)],reader);}
export async function invitationByToken(token:string,executor:Pick<typeof db,'select'>=db){
 const [row]=await executor.select({invitation:schema.userInvitations,user:schema.users}).from(schema.userInvitations).innerJoin(schema.users,eq(schema.users.id,schema.userInvitations.userId)).where(and(eq(schema.userInvitations.tokenHash,sha256(token)),isNull(schema.userInvitations.usedAt),isNull(schema.userInvitations.revokedAt),gt(schema.userInvitations.expiresAt,new Date())));
 if(!row||row.user.status!=='active'||row.user.passwordHash!=='!invited')throw bad('This invitation is invalid or has expired. Request a new link from PSF.');return row;
}
/** A renewal request alerts current staff; it never restores revoked access or rotates a token. */
export async function requestInvitation(req:Request,token:string){return db.transaction(async tx=>{
 await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
 const [row]=await tx.select({invitation:schema.userInvitations,user:schema.users}).from(schema.userInvitations).innerJoin(schema.users,eq(schema.users.id,schema.userInvitations.userId)).where(and(eq(schema.userInvitations.tokenHash,sha256(token)),isNull(schema.userInvitations.usedAt),isNull(schema.userInvitations.revokedAt)));
 if(!row||row.user.status!=='active'||row.user.passwordHash!=='!invited')return;
 const targetAccess=await invitationAccess(row.user.id,tx);
 const candidates=await tx.select().from(schema.users).where(sql`exists(select 1 from platform_role_grants g join platform_roles r on r.id=g.role_id where g.user_id=${schema.users.id} and 'users.create'=any(r.permissions)) or exists(select 1 from user_roles ur where ur.user_id=${schema.users.id} and ur.role in ('admin','super_admin'))`);
 for(const staff of candidates){if(!accountIsAvailable(staff))continue;const access=await invitationAccess(staff.id,tx);if(access.rank<=targetAccess.rank||!access.permissions.has('users.create')||!access.permissions.has('users.view'))continue;
  await notify(tx,{userId:staff.id,permission:'users.view',kind:'invitation_renewal',category:'account',title:'Invitation link requested',body:`${row.user.name} requested a new account setup link. Review their account before resending.`,href:'/admin/users/'+row.user.id,dedupeKey:'invitation-renewal:'+row.invitation.id+':'+new Date().toISOString().slice(0,10),email:false});
 }
 await appendAudit(req,{actorId:null,action:'invitation.renewal_requested',targetType:'user',targetId:row.user.id},tx);
});}
export async function clearExpiredInvitationNonces(){return db.update(schema.userInvitations).set({linkNonce:null}).where(lte(schema.userInvitations.expiresAt,new Date()));}
