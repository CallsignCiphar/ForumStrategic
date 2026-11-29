import {and,asc,eq,inArray,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import type {AuthUser} from './session';
import type {AccountTransaction as Tx} from './account-security';
import {lockRoleManagement,mayConfigureRole} from './role-management';
import {targetUser} from './guard';
import {accountIsAvailable} from './account-state';
import {accessFor} from './access';
import {legacyFor,assignedFor,digest,roleOperation,replaceAssignmentsInTransaction} from './role-assignments';
import {refreshRemovals,setUserRemovalInTransaction} from './account-lifecycle';
import {effectiveRolePermissions,isRetiredSystemRole} from './platform-permissions';
import {bad,conflict,forbidden} from './http';
import {appendAudit} from './audit';
import {changeAccountAvailability,DEACTIVATION_REASONS} from './account-status';
import {templateFields} from './email-templates';
const StaffMessageCopy=z.object({subject:z.string().trim().min(3).max(220).refine(value=>!/[\r\n\u0000-\u001f\u007f]/.test(value),'Subject must be a single line.'),body:z.string().trim().min(11).max(12000).refine(value=>!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value),'Remove unsupported control characters.')});
import {limit} from './rate-limit';
export const BulkUsers=z.array(z.uuid()).min(1).max(100).refine(v=>new Set(v).size===v.length,'Select each account only once.');
const permissions={deactivate:'users.deactivate',email:'users.edit',change_role:'users.assign_roles',delete:'users.soft_delete'} as const;
const auditActions={deactivate:'users.bulk_deactivated',email:'users.bulk_emailed',change_role:'users.bulk_roles_changed',delete:'users.bulk_soft_deleted'} as const;
type Action=keyof typeof permissions;
export const BulkPreview=z.object({action:z.enum(['deactivate','email','change_role','delete']),ids:BulkUsers}).strict();
const base={requestId:z.uuid(),ids:BulkUsers,revision:z.string().regex(/^[a-f0-9]{64}$/)};
export const BulkUserAction=z.discriminatedUnion('action',[
 z.object({...base,action:z.literal('deactivate'),reason:z.enum(['inactive','requested','investigation','other']),note:z.string().trim().max(1000).default('')}).strict(),
 z.object({...base,action:z.literal('email'),template:z.enum(['workspace_notice','profile_reminder']),subject:StaffMessageCopy.shape.subject,body:StaffMessageCopy.shape.body}).strict(),
 z.object({...base,action:z.literal('change_role'),roleId:z.uuid(),grant:z.boolean(),reason:z.string().trim().max(500).default('')}).strict(),
 z.object({...base,action:z.literal('delete'),confirmation:z.literal('DELETE'),reason:z.string().trim().min(20).max(1000)}).strict()
]).superRefine((v,c)=>{if(v.action==='deactivate'&&v.reason==='other'&&v.note.length<10)c.addIssue({code:'custom',path:['note'],message:'Explain the reason in at least 10 characters.'});});
export const USER_MESSAGE_TEMPLATES=[
 {key:'workspace_notice',name:'Workspace notice',subject:'A message about your PSF account',body:'Please review the following information about your PSF account.\n\n[Write your message here.]'},
 {key:'profile_reminder',name:'Profile reminder',subject:'Please review your PSF contributor profile',body:'Please sign in to your PSF workspace and review your professional profile. Keeping your designation, institution and expertise current helps the editorial team direct relevant work to you.'}
] as const;
async function reviewed(tx:Tx,actor:AuthUser,action:Action,ids:string[]){
 if(!actor.permissions.has('users.view'))throw forbidden();
 const roleCatalogue=action==='change_role'?await tx.select().from(schema.platformRoles).orderBy(asc(schema.platformRoles.id)):[];
 const choices=roleCatalogue.filter(role=>{
  if(isRetiredSystemRole(role.key))return false;
  try{
   mayConfigureRole(actor,{...role,permissions:effectiveRolePermissions(role.key,role.permissions)});
   return true;
  }catch{return false;}
 });
 const targets=[];
 for(const id of [...ids].sort()){
  const {user}=await targetUser(actor,id,false,tx);
  if(user.deletedAt)throw conflict('The selection contains an account already in Deleted.');
  if(action!=='delete'&&user.status==='banned')throw conflict('The selection contains a permanently restricted account. Refresh the list and select eligible accounts.');
  if((action==='deactivate'||action==='email')&&(!accountIsAvailable(user)||user.passwordHash==='!invited'))throw conflict('Select active accounts that have completed invitation setup.');
  const [profile]=action==='change_role'?await tx.select().from(schema.profiles).where(eq(schema.profiles.userId,id)):[];
  if(action==='email'&&!user.emailVerifiedAt)throw conflict('Every recipient must have a verified email address.');
  const roles=await assignedFor(tx,id),legacy=await legacyFor(tx,id);
  const reviews=await tx.select({id:schema.reviewAssignments.id,status:schema.reviewAssignments.status,dueAt:schema.reviewAssignments.dueAt}).from(schema.reviewAssignments).where(and(eq(schema.reviewAssignments.reviewerId,id),inArray(schema.reviewAssignments.status,['invited','accepted']))).orderBy(schema.reviewAssignments.id);
  targets.push({user,roles,legacy,reviews,profile});
 }
 const revision=digest([action,roleCatalogue.map(role=>[role.id,role.version]),targets.map(t=>[t.user.id,t.user.email,t.user.name,t.user.statusVersion,t.user.status,t.user.emailVerifiedAt,t.user.passwordHash==='!invited',t.roles.map(r=>[r.id,r.version]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))),[...t.legacy].sort(),t.reviews,t.profile])]);
 return {targets,revision,choices};
}
export async function previewUserBulk(initial:AuthUser,input:z.infer<typeof BulkPreview>){
 return db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,initial,permissions[input.action]);
  const result=await reviewed(tx,actor,input.action,input.ids);
  return {revision:result.revision,users:result.targets.map(t=>({id:t.user.id,name:t.user.name,email:t.user.email,openReviews:t.reviews.length})),reviewCount:result.targets.reduce((n,t)=>n+t.reviews.length,0),
   ...(input.action==='email'?{templates:USER_MESSAGE_TEMPLATES}:{}),
   ...(input.action==='change_role'?{roles:result.choices.map(({id,name})=>({id,name}))}:{})};
 });
}
export async function executeUserBulk(req:Request,initial:AuthUser,input:z.infer<typeof BulkUserAction>){
 await limit('users:bulk:'+initial.id,15,3600);
 const outcome=await db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,initial,permissions[input.action]);if(!actor.permissions.has('users.view'))throw forbidden();
  const inputDigest=digest(input),action=auditActions[input.action],replayed=await roleOperation(tx,actor,input.requestId,inputDigest,action);if(replayed)return {...replayed,replayed:true};
  const checked=await reviewed(tx,actor,input.action,input.ids);if(checked.revision!==input.revision)throw conflict('The selected accounts changed. Reload the review before continuing.');
  if(input.action==='change_role'&&!checked.choices.some(role=>role.id===input.roleId))throw forbidden('Choose a role you can manage.');
  let reviewsFlagged=0,count=0;const mailIds:string[]=[];
  for(const t of checked.targets){
   if(input.action==='deactivate'){
    const result=await changeAccountAvailability(tx,req,actor,t.user.id,{action:'deactivate',version:t.user.statusVersion,reason:DEACTIVATION_REASONS[input.reason]+(input.note?': '+input.note:'')});reviewsFlagged+=result.openReviews;mailIds.push(result.mailId);
    count++;
   }else if(input.action==='delete'){
    const removed=await setUserRemovalInTransaction(req,tx,actor,t.user.id,'delete',{version:t.user.statusVersion,confirmEmail:t.user.email.toLowerCase(),reason:input.reason});
    mailIds.push(removed.mailId);
    reviewsFlagged+=t.user.status==='banned'?0:t.reviews.length;
    count++;
   }else if(input.action==='change_role'){
    const assignment=await replaceAssignmentsInTransaction(req,tx,actor,t.user.id,{roleId:input.roleId,grant:input.grant,reason:input.reason});
    if('changed' in assignment&&assignment.changed)count++;
   }else{
    count++;
    if(input.body.includes('[Write your message here.]'))throw bad('Replace the template instruction with your message.','body');
    const template=USER_MESSAGE_TEMPLATES.find(t=>t.key===input.template)!;
    const [mail]=await tx.insert(schema.emailOutbox).values({to:t.user.email,recipientId:t.user.id,kind:'user_admin_message',subject:input.subject,body:`Hello ${t.user.name},\n\n${input.body}\n\nPakistan Strategic Forum\nThis message concerns your contributor account. For help, use the contact page on the PSF website.`,...templateFields({key:'admin_message',variables:{firstName:t.user.name.split(' ')[0],templateName:template.name}})}).returning({id:schema.emailOutbox.id});mailIds.push(mail.id);
    await appendAudit(req,{actorId:actor.id,actorEmail:actor.email,action:'user.message_queued',targetType:'user',targetId:t.user.id,after:{bulkRequestId:input.requestId,template:input.template,mailId:mail.id}},tx);
   }
  }
  const result={ok:true,count,reviewsFlagged,...input.action==='change_role'?{}:{delivery:'queued'}};
  await appendAudit(req,{actorId:actor.id,actorEmail:actor.email,action,targetType:'user_group',targetId:input.requestId,after:{requestId:input.requestId,inputDigest,result,count,mailIds}},tx);
  return result;
 });
 if(input.action==='delete'&&'count' in outcome&&outcome.count)await refreshRemovals();
 return outcome;
}
/** Fixed recipients, current sender rank and permissions are rechecked before delayed delivery. */
export async function resolveUserMessage(mail:typeof schema.emailOutbox.$inferSelect){
 const recipientId=mail.recipientId;if(!recipientId)return null;
 return db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
  const [receipt]=await tx.select({actorId:schema.auditLog.actorId}).from(schema.auditLog).where(and(eq(schema.auditLog.action,'user.message_queued'),eq(schema.auditLog.targetId,recipientId),sql`${schema.auditLog.after}->>'mailId'=${mail.id}`)).limit(1);
  if(!receipt?.actorId)return null;
  const [sender]=await tx.select().from(schema.users).where(eq(schema.users.id,receipt.actorId)),[recipient]=await tx.select().from(schema.users).where(eq(schema.users.id,recipientId));
  if(!sender||!recipient||!accountIsAvailable(sender)||!accountIsAvailable(recipient)||!recipient.emailVerifiedAt||recipient.passwordHash==='!invited'||recipient.email!==mail.to||sender.mfaRecoveryReceiptHash)return null;
  const access=await accessFor(sender.id,await legacyFor(tx,sender.id),tx),target=await accessFor(recipient.id,await legacyFor(tx,recipient.id),tx);
  if(!access.permissions.has('users.view')||!access.permissions.has('users.edit')||access.rank<=target.rank||access.mfaRequired&&!sender.mfaEnabled)return null;
  return {to:recipient.email,subject:mail.subject,body:mail.body};
 });
}
