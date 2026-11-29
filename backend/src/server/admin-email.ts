import {and,eq,isNull} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {appendAudit} from './audit';
import {lockRoleManagement} from './role-management';
import {lockAccount} from './account-security';
import {targetUser} from './guard';
import {securityRevision} from './user-administration';
import {verifyPassword} from './password';
import {verifyFreshTotp} from './fresh-totp';
import {revokeTrustedDevices} from './trusted-devices';
import {bad,conflict,forbidden,HttpError} from './http';
import {emailIsBlocked,lockEmail} from './email-blocklist';
import {emailSuppression} from './mail-feedback';
import {randomToken,sha256} from './crypto';
import {deliverQueuedEmail,mailConfigured} from './mail';
import {templateFields} from './email-templates';
import type {AuthUser} from './session';
export const ManagedEmailInput=z.object({revision:z.string().regex(/^[a-f0-9]{64}$/),email:z.string().trim().toLowerCase().email().max(254),reason:z.string().trim().min(20).max(1000),password:z.string().max(128),code:z.string().regex(/^\d{6}$/)}).strict();
/** Email correction is a fresh-authenticated staff operation, never an account self-service grant. */
export async function changeManagedEmail(req:Request,actor:AuthUser,id:string,input:z.infer<typeof ManagedEmailInput>){
 if(!mailConfigured())throw new HttpError(503,'email_unavailable','Configure transactional email before changing an account address.');
 const result=await db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,'users.change_email'),acting=await lockAccount(tx,current);
  await targetUser(current,id,false,tx);
  const [user]=await tx.select().from(schema.users).where(eq(schema.users.id,id)).for('update');
  if(user.deletedAt)throw conflict('Restore this account before correcting its email.');
  if(user.status==='banned')throw forbidden('A permanently restricted account cannot change its sign-in address.');
  if(input.revision!==securityRevision(user))throw conflict('Account security changed. Reload its current details before continuing.','revision');
  if(user.email.toLowerCase()===input.email)throw bad('Enter a different email address.','email');
  if(!await verifyPassword(acting.passwordHash,input.password))throw bad('Your current administrator password is incorrect.','password');
  if(!acting.mfaEnabled||!acting.mfaSecret||!await verifyFreshTotp(acting.id,acting.mfaSecret,input.code,tx))throw bad('Enter a fresh code from your administrator authenticator.','code');
  await lockEmail(tx,input.email);
  const [exists]=await tx.select({id:schema.users.id}).from(schema.users).where(eq(schema.users.email,input.email));
  if(exists||await emailIsBlocked(tx,input.email))throw conflict('That email address is unavailable. Review the account record or choose another address.','email');
  const now=new Date(),suppressed=await emailSuppression(input.email,tx);
  await tx.update(schema.users).set({email:input.email,emailVerifiedAt:null,emailSuppressedAt:suppressed?.eventAt??null,emailDeliveryIssue:suppressed?.reason??null,statusVersion:user.statusVersion+1,updatedAt:now}).where(eq(schema.users.id,id));
  await tx.update(schema.sessions).set({revokedAt:now}).where(and(eq(schema.sessions.userId,id),isNull(schema.sessions.revokedAt)));
  await revokeTrustedDevices(tx,id);
  await tx.delete(schema.emailChanges).where(eq(schema.emailChanges.userId,id));
  await tx.delete(schema.authTokens).where(eq(schema.authTokens.userId,id));
  const token=randomToken();
  await tx.insert(schema.authTokens).values({userId:id,kind:'verify_email',tokenHash:sha256(token),expiresAt:new Date(now.getTime()+48*3600000)});
  const site=new URL(process.env.SITE_URL||'https://www.forumstrategic.com').origin,url=site+'/verify-email#token='+token;
  const common='A PSF administrator changed the sign-in email on your account from '+user.email+' to '+input.email+'. All previously signed-in sessions, trusted devices and outstanding security links were invalidated. Your password and authenticator remain unchanged.\n\nReason: '+input.reason+'\n\nIf you did not request this change, contact Pakistan Strategic Forum through '+site+'/contact immediately.';
  const mails=await tx.insert(schema.emailOutbox).values([
   {...templateFields({key:'security_notice',variables:{event:'Email changed by an administrator'}}),to:user.email,kind:'email_changed',subject:'Your PSF sign-in email was changed',body:common},
   {...templateFields({key:'security_notice',variables:{event:'Confirm the corrected email address',actionUrl:url}}),to:input.email,kind:'email_changed',subject:'Confirm your corrected PSF email address',body:'Hello '+user.name+',\n\n'+common+'\n\nVerify ownership of this new address before continuing your contribution:\n'+url+'\n\nThis verification link expires in 48 hours and works once.'},
  ]).returning({id:schema.emailOutbox.id});
  await appendAudit(req,{actorId:current.id,actorEmail:current.email,action:'user.email_changed',targetType:'user',targetId:id,before:{email:user.email,verified:!!user.emailVerifiedAt},after:{email:input.email,verified:false,reason:input.reason,version:user.statusVersion+1,notices:mails.length}},tx);
  return {mails:mails.map(mail=>mail.id),version:user.statusVersion+1};
 });
 await Promise.all(result.mails.map(deliverQueuedEmail));
 return {ok:true,version:result.version,verificationRequired:true,noticesQueued:result.mails.length};
}
