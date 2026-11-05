import {and,asc,eq,inArray,isNull,lte,ne} from 'drizzle-orm';
import {verify} from 'otplib';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {newTotpSecret,totpUri} from './accounts';
import {lockAccount} from './account-security';
import {lockRoleManagement} from './role-management';
import {accountSecurityRevision,revokeTrustedDevices} from './trusted-devices';
import {decrypt,encrypt,randomToken,sha256} from './crypto';
import {verifyPassword} from './password';
import {verifyFreshTotp} from './fresh-totp';
import {writeRecoveryCodes} from './mfa-recovery';
import {audit} from './audit';
import {bad,conflict} from './http';
import {queueSecurityNotice} from './security-notice';
import type {AuthUser} from './session';

export const MfaReplacementStart=z.object({password:z.string().min(1).max(128),code:z.string().trim().regex(/^\d{6}$/)}).strict();
export const MfaReplacementToken=z.object({token:z.string().regex(/^[A-Za-z0-9_-]{43}$/)}).strict();
export const MfaReplacementConfirm=MfaReplacementToken.extend({code:z.string().trim().regex(/^\d{6}$/)}).strict();
const unavailable='This authenticator setup is no longer available. Reload your account or start again with a fresh code from your current app.';
function ready(user:typeof schema.users.$inferSelect){if(!user.mfaEnabled||!user.mfaSecret||user.mfaResetRequired)throw conflict('Set up two-factor authentication before replacing an authenticator.');if(user.mfaRecoveryReceiptHash)throw conflict('Save and confirm your current recovery codes before replacing your authenticator.');}
/** No current factor, recovery code, session or trusted credential is replaced at this stage. */
export async function startMfaReplacement(req:Request,actor:AuthUser,input:z.infer<typeof MfaReplacementStart>){
 return db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,'account.self'),user=await lockAccount(tx,current);ready(user);
  if(!await verifyPassword(user.passwordHash,input.password)||!await verifyFreshTotp(user.id,user.mfaSecret!,input.code,tx))throw bad('Check your password and enter a fresh code from your current authenticator. Recovery codes cannot authorise this change.','code');
  const secret=newTotpSecret(),token=randomToken(),createdAt=new Date(),expiresAt=new Date(createdAt.getTime()+10*60000);
  await tx.delete(schema.mfaReplacements).where(eq(schema.mfaReplacements.userId,user.id));
  await tx.insert(schema.mfaReplacements).values({userId:user.id,sessionId:actor.sessionId,tokenHash:sha256(token),secretCiphertext:encrypt(secret),securityRevision:accountSecurityRevision(user),createdAt,expiresAt});
  await audit(req,current,'auth.mfa_replacement_started',{type:'user',id:user.id},null,{expiresAt:expiresAt.toISOString()},tx);
  return {token,secret,uri:totpUri(user.email,secret),createdAt:createdAt.toISOString(),expiresAt:expiresAt.toISOString()};
 });
}
/** Cancellation removes only this same-session pending setup; the active factor is untouched. */
export async function cancelMfaReplacement(req:Request,actor:AuthUser,input:z.infer<typeof MfaReplacementToken>){
 return db.transaction(async tx=>{const current=await lockRoleManagement(tx,actor,'account.self');await lockAccount(tx,current);const rows=await tx.delete(schema.mfaReplacements).where(and(eq(schema.mfaReplacements.userId,actor.id),eq(schema.mfaReplacements.sessionId,actor.sessionId),eq(schema.mfaReplacements.tokenHash,sha256(input.token)))).returning({id:schema.mfaReplacements.id});if(rows.length)await audit(req,current,'auth.mfa_replacement_cancelled',{type:'user',id:actor.id},null,null,tx);return {cancelled:true};});
}
/** New-factor proof and the entire rotation commit together; wrong-code counters survive rejection. */
export async function confirmMfaReplacement(req:Request,actor:AuthUser,input:z.infer<typeof MfaReplacementConfirm>){
 const result=await db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,'account.self'),user=await lockAccount(tx,current);ready(user);
  const [pending]=await tx.select().from(schema.mfaReplacements).where(eq(schema.mfaReplacements.userId,user.id)).for('update');
  if(!pending||pending.sessionId!==actor.sessionId||pending.tokenHash!==sha256(input.token))return {ok:false as const,error:unavailable};
  const now=new Date();
  if(pending.expiresAt<=now||pending.securityRevision!==accountSecurityRevision(user)){
   await tx.delete(schema.mfaReplacements).where(eq(schema.mfaReplacements.id,pending.id));return {ok:false as const,error:unavailable};
  }
  let verified;try{verified=await verify({secret:decrypt(pending.secretCiphertext),token:input.code,epochTolerance:30});}catch{verified={valid:false};}
  if(!verified.valid||!('timeStep' in verified)||typeof verified.timeStep!=='number'||!Number.isSafeInteger(verified.timeStep)){
   const attempts=pending.attempts+1;
   if(attempts>=5)await tx.delete(schema.mfaReplacements).where(eq(schema.mfaReplacements.id,pending.id));else await tx.update(schema.mfaReplacements).set({attempts}).where(eq(schema.mfaReplacements.id,pending.id));
   return {ok:false as const,error:attempts>=5?'This setup was closed after too many incorrect codes. Your current authenticator still works. Start again with a fresh code.':'That code did not work. Use the six-digit code from your new authenticator app.'};
  }
  const receipt=randomToken();
  await tx.update(schema.users).set({mfaEnabled:true,mfaSecret:pending.secretCiphertext,mfaLastTimeStep:verified.timeStep,mfaResetRequired:false,mfaRecoveryReceiptHash:sha256(receipt),updatedAt:now}).where(eq(schema.users.id,user.id));
  const codes=await writeRecoveryCodes(tx,user.id);
  // Preserve only this active session, without extending it or retaining old device trust.
  await tx.update(schema.sessions).set({mfaPassed:true,trustedDeviceId:null}).where(eq(schema.sessions.id,actor.sessionId));
  await revokeTrustedDevices(tx,user.id);
  await tx.update(schema.sessions).set({revokedAt:now}).where(and(eq(schema.sessions.userId,user.id),ne(schema.sessions.id,actor.sessionId),isNull(schema.sessions.revokedAt)));
  await tx.update(schema.authTokens).set({usedAt:now}).where(and(eq(schema.authTokens.userId,user.id),isNull(schema.authTokens.usedAt)));
  await tx.delete(schema.emailChanges).where(eq(schema.emailChanges.userId,user.id));
  await tx.delete(schema.reauthentications).where(eq(schema.reauthentications.userId,user.id));
  await tx.delete(schema.mfaReplacements).where(eq(schema.mfaReplacements.id,pending.id));
  await audit(req,current,'auth.mfa_replaced',{type:'user',id:user.id},null,{otherSessionsRevoked:true,trustedDevicesRevoked:true,recoveryCodesReplaced:true},tx);
  const mail=await queueSecurityNotice(tx,req,user,'mfa_replaced');
  return {ok:true as const,codes,receipt,mail};
 });
 if(!result.ok)throw bad(result.error,'code');return {codes:result.codes,receipt:result.receipt,mail:result.mail};
}
/** Encrypted inactive setups expire after10minutes; bounded registered minute cleanup removes them. */
export async function expireMfaReplacements(now=new Date()){
 return db.transaction(async tx=>{const rows=await tx.select({id:schema.mfaReplacements.id}).from(schema.mfaReplacements).where(lte(schema.mfaReplacements.expiresAt,now)).orderBy(asc(schema.mfaReplacements.expiresAt),asc(schema.mfaReplacements.id)).limit(1000).for('update',{skipLocked:true});if(rows.length)await tx.delete(schema.mfaReplacements).where(inArray(schema.mfaReplacements.id,rows.map(r=>r.id)));return {expired:rows.length};});
}
