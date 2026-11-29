import {eq} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {appendAudit} from './audit';
import {lockRoleManagement} from './role-management';
import {type AccountTransaction,lockAccount,revokeAccountAccess,reviewerAvailability} from './account-security';
import {targetUser} from './guard';
import {bad,conflict,forbidden,notFound} from './http';
import {verifyPassword} from './password';
import {verifyFreshTotp} from './fresh-totp';
import {isSuperAdmin} from './publication-authors';
import {templateFields} from './email-templates';
import {deliverQueuedEmail} from './mail';
import {notifyStaff} from './notifications';
import {bustLive} from '@/lib/live';
import {revalidateSite} from './revalidate';
import type {AuthUser} from './session';
export const SelfDeactivation=z.object({email:z.string().trim().toLowerCase().email().max(254),password:z.string().max(128),code:z.string().regex(/^\d{6}$/).optional(),acknowledged:z.literal(true),reason:z.string().trim().max(1000).default('')}).strict();
export const ManagedRemoval=z.object({version:z.number().int().positive(),confirmEmail:z.string().trim().toLowerCase().email().max(254),reason:z.string().trim().min(20).max(1000)}).strict();
const snapshot=(user:typeof schema.users.$inferSelect)=>({id:user.id,name:user.name,email:user.email,status:user.status,statusVersion:user.statusVersion,statusReason:user.statusReason,suspendedUntil:user.suspendedUntil,deletedAt:user.deletedAt,deletionReason:user.deletionReason});
export async function deactivateOwnAccount(req:Request,actor:AuthUser,input:z.infer<typeof SelfDeactivation>){
 const result=await db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,'account.self'),user=await lockAccount(tx,current);
  if(isSuperAdmin(current))throw forbidden('Super Admin accounts require a reviewed handover and cannot be self-deactivated.');
  if(input.email!==user.email.toLowerCase())throw bad('Type your current account email to confirm.','email');
  if(!await verifyPassword(user.passwordHash,input.password))throw bad('Your current password is incorrect.','password');
  if(user.mfaEnabled&&(!user.mfaSecret||!input.code||!await verifyFreshTotp(user.id,user.mfaSecret,input.code,tx)))throw bad('Enter a fresh code from your authenticator.','code');
  const now=new Date(),reason=input.reason||'Requested by the account holder';
  await tx.update(schema.users).set({status:'suspended',statusReason:reason,statusVersion:user.statusVersion+1,statusChangedAt:now,statusChangedBy:user.id,suspendedUntil:null,updatedAt:now}).where(eq(schema.users.id,user.id));
  await revokeAccountAccess(tx,user.id);const reviews=await reviewerAvailability(tx,user.id,user.id,false);
  await appendAudit(req,{actorId:user.id,actorEmail:user.email,action:'account.self_deactivated',targetType:'user',targetId:user.id,before:{status:user.status,version:user.statusVersion},after:{status:'suspended',version:user.statusVersion+1,reason,reviewsFlagged:reviews.length}},tx);
  await notifyStaff(tx,'users.deactivate',{kind:'account_self_deactivated',category:'account',title:'Contributor account deactivated',body:'An account holder paused access. Review any assigned work before arranging reactivation.',href:'/admin/users/'+user.id,dedupeKey:'self-deactivated:'+user.id+':'+(user.statusVersion+1),email:false});
  const [mail]=await tx.insert(schema.emailOutbox).values({...templateFields({key:'account_status',variables:{firstName:user.name.split(' ')[0],status:'deactivated',reasonLine:reason}}),to:user.email,kind:'account_status',subject:'Your PSF account has been deactivated',body:'You deactivated your Pakistan Strategic Forum account. All signed-in sessions, trusted devices and security links have ended. Your account records, published work and ID cards are retained. To request reactivation, contact PSF through '+new URL('/contact',process.env.SITE_URL||'https://www.forumstrategic.com').href+'.'}).returning({id:schema.emailOutbox.id});
  return {mailId:mail.id};
 });
 await deliverQueuedEmail(result.mailId);return {ok:true,deactivated:true};
}
/** Recoverable removal only. No user, publication, card or audit row is erased; access credentials are revoked. */
export async function setUserRemoval(req:Request,actor:AuthUser,id:string,action:'delete'|'restore',input:z.infer<typeof ManagedRemoval>){
 const result=await db.transaction(async tx=>setUserRemovalInTransaction(req,tx,await lockRoleManagement(tx,actor,'users.soft_delete'),id,action,input));
 await refreshRemovals();
 await deliverQueuedEmail(result.mailId);
 return {ok:true,version:result.version,status:result.status,deletedAt:result.deletedAt,accessRestored:false};
}

export async function refreshRemovals(){
 bustLive();
 await revalidateSite(['authors','gallery','home','sitemap','articles','reports','research','topics','coverage','search']);
}

export async function setUserRemovalInTransaction(req:Request,tx:AccountTransaction,current:AuthUser,id:string,action:'delete'|'restore',input:z.infer<typeof ManagedRemoval>){
  await targetUser(current,id,false,tx);
  const [user]=await tx.select().from(schema.users).where(eq(schema.users.id,id)).for('update');if(!user)throw notFound();
  if(input.version!==user.statusVersion)throw conflict('This account changed. Reload before continuing.','version');
  if(input.confirmEmail!==user.email.toLowerCase())throw bad('Type this account’s email to confirm.','confirmEmail');
  if(action==='delete'&&user.deletedAt||action==='restore'&&!user.deletedAt)throw conflict(action==='delete'?'This account is already in Deleted.':'This account has already been restored.');
  const now=new Date(),status=user.status==='banned'?'banned':'suspended';
  await tx.update(schema.users).set({deletedAt:action==='delete'?now:null,deletedBy:action==='delete'?current.id:null,deletionReason:action==='delete'?input.reason:null,status,suspendedUntil:null,statusVersion:user.statusVersion+1,statusChangedAt:now,statusChangedBy:current.id,updatedAt:now}).where(eq(schema.users.id,id));
  await revokeAccountAccess(tx,id);
  if(action==='delete'){
   await tx.update(schema.profiles).set({isPublic:false,updatedAt:now}).where(eq(schema.profiles.userId,id));
   if(user.status!=='banned')await reviewerAvailability(tx,id,current.id,false);
  }
  const [after]=await tx.select().from(schema.users).where(eq(schema.users.id,id));
  await appendAudit(req,{actorId:current.id,actorEmail:current.email,action:action==='delete'?'user.soft_deleted':'user.restored',targetType:'user',targetId:id,before:snapshot(user),after:{...snapshot(after),reason:input.reason,accessRestored:false,publicationsPreserved:true,cardsPreserved:true}},tx);
  const [mail]=await tx.insert(schema.emailOutbox).values({...templateFields({key:'account_status',variables:{firstName:user.name.split(' ')[0],status:action==='delete'?'removed':'restored',reasonLine:input.reason}}),to:user.email,kind:'account_status',subject:action==='delete'?'Your PSF account was removed from the directory':'Your PSF account record was restored',body:action==='delete'?'A PSF administrator removed your account from the directory. This is recoverable. Access has ended and your public profile is hidden. Your retained records, published work, copyright credits and issued cards have not been deleted.\n\nReason: '+input.reason:'A PSF administrator restored your account record. Access remains deactivated; restoring a record does not lift a ban, restore an old session or reactivate your public profile. Contact PSF about reactivation.\n\nReason: '+input.reason}).returning({id:schema.emailOutbox.id});
  return {mailId:mail.id,version:after.statusVersion,status:after.status,deletedAt:after.deletedAt};
}
