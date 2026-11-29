import { appendAudit } from "@/server/audit";
import {digest,roleOperation} from "./role-assignments";
import { createHash } from "node:crypto";
import { and,desc,eq,gt,isNull,sql } from "drizzle-orm";
import { z } from "zod";
import { db,schema } from "@/db/client";
import { accessFor } from "./access";
import { accountIsAvailable } from "./account-state";
import { type AccountTransaction,lockAccount } from "./account-security";
import { queueAccountLink } from "./accounts";
import {verifyPassword} from "./password";
import {verifyFreshTotp} from "./fresh-totp";
import { targetUser } from "./guard";
import { bad,clientIp,conflict,HttpError } from "./http";
import { deliverQueuedEmail,mailConfigured } from "./mail";
import { ProfileInput,profileView,saveProfile } from "./profile-management";
import { lockRoleManagement } from "./role-management";
import type { AuthUser } from "./session";

async function managed(tx:AccountTransaction,actor:AuthUser,id:string){
 const current=await lockRoleManagement(tx,actor,"users.edit");
 const {roles}=await targetUser(current,id,false,tx);
 const [user]=await tx.select().from(schema.users).where(eq(schema.users.id,id)).for("update");
 if(user.deletedAt)throw conflict("Restore this account before editing it.");
 return {current,user,access:await accessFor(id,roles,tx)};
}
export async function managedProfile(actor:AuthUser,id:string){
 return db.transaction(async tx=>{const {user,access}=await managed(tx,actor,id);return profileView(user,access,tx);});
}
export const ManagedProfileInput=ProfileInput.extend({requestId:z.uuid().optional(),publicListingApproved:z.boolean().optional(),revision:z.string().regex(/^[a-f0-9]{64}$/),reason:z.string().trim().max(500).default("")});
export async function editManagedProfile(req:Request,actor:AuthUser,id:string,data:z.infer<typeof ManagedProfileInput>){
 return db.transaction(async tx=>{
  const {current,user,access}=await managed(tx,actor,id);
  if(user.status==="banned")throw conflict("Permanently restricted accounts are read-only.");
  const {requestId,revision,reason,publicListingApproved,...input}=data;
  const inputDigest=digest(data),replay=await roleOperation(tx,current,requestId,inputDigest,"user.profile_updated",id);if(replay)return profileView(user,access,tx);
  const result=await saveProfile(tx,user,access,input,revision,publicListingApproved);
  await appendAudit(req,{actorId:current.id,actorEmail:current.email,action:"user.profile_updated",targetType:"user",targetId:id,after:{fields:[...Object.keys(input),...(publicListingApproved!==undefined?["publicListingApproved"]:[])],reason,...requestId?{requestId,inputDigest,result:{ok:true}}:{}},ip:clientIp(req)},tx);
  return result;
 });
}
export async function accountNotes(actor:AuthUser,id:string,pageInput:string|null){
 await targetUser(actor,id);
 const [count]=await db.select({n:sql<number>`count(*)::int`}).from(schema.userAdminNotes).where(eq(schema.userAdminNotes.userId,id));
 const pageCount=Math.max(1,Math.ceil(count.n/20)),page=Math.min(pageCount,Math.max(1,Math.floor(Number(pageInput)||1)));
 const items=await db.select({id:schema.userAdminNotes.id,body:schema.userAdminNotes.body,authorName:schema.userAdminNotes.authorName,createdAt:schema.userAdminNotes.createdAt}).from(schema.userAdminNotes).where(eq(schema.userAdminNotes.userId,id)).orderBy(desc(schema.userAdminNotes.createdAt),desc(schema.userAdminNotes.id)).limit(20).offset((page-1)*20);
 return {items,page,pageCount,total:count.n};
}
export const NoteInput=z.object({requestId:z.uuid(),body:z.string().trim().min(1).max(2000)}).strict();
export async function addAccountNote(req:Request,actor:AuthUser,id:string,input:z.infer<typeof NoteInput>){
 return db.transaction(async tx=>{
  const {current}=await managed(tx,actor,id);
  const [existing]=await tx.select().from(schema.userAdminNotes).where(eq(schema.userAdminNotes.id,input.requestId));
  if(existing){if(existing.userId!==id||existing.authorId!==current.id||existing.body!==input.body)throw conflict("This request was already used for a different note.");return {ok:true,id:existing.id};}
  await tx.insert(schema.userAdminNotes).values({id:input.requestId,userId:id,authorId:current.id,authorName:current.name,body:input.body});
  await appendAudit(req,{actorId:current.id,actorEmail:current.email,action:"user.note_added",targetType:"user",targetId:id,after:{noteId:input.requestId},ip:clientIp(req)},tx);
  return {ok:true,id:input.requestId};
 });
}
export const securityRevision=(u:typeof schema.users.$inferSelect)=>createHash("sha256").update(JSON.stringify([u.id,u.email,u.statusVersion,u.mfaEnabled,u.mfaSecret,u.mfaResetRequired,u.mfaRequiredByAdmin,u.mfaRecoveryReceiptHash,u.passwordChangedAt])).digest("hex");
export async function securityPreview(actor:AuthUser,id:string){
 const {user}=await targetUser(actor,id);
 const [count]=await db.select({n:sql<number>`count(*)::int`}).from(schema.sessions).where(and(eq(schema.sessions.userId,id),isNull(schema.sessions.revokedAt),gt(schema.sessions.expiresAt,new Date()),gt(schema.sessions.idleExpiresAt,new Date())));
 return {token:securityRevision(user),enabled:user.mfaEnabled,resetRequired:user.mfaResetRequired,canReset:accountIsAvailable(user)&&user.mfaEnabled,canSendPasswordReset:accountIsAvailable(user)&&!!user.emailVerifiedAt&&user.passwordHash.startsWith('$argon2'),sessions:count.n,mailConfigured:mailConfigured()};
}
export const ResetMfaInput=z.object({token:z.string().regex(/^[a-f0-9]{64}$/),email:z.string().trim().toLowerCase().max(254),reason:z.string().trim().min(10).max(1000),password:z.string().min(1).max(128),code:z.string().trim().regex(/^\d{6}$/)}).strict();
async function requireFreshSecurityProof(tx:AccountTransaction,current:AuthUser,input:{password:string;code:string}){
 const authorizer=await lockAccount(tx,current);
 if(!authorizer.mfaEnabled||!authorizer.mfaSecret||!await verifyPassword(authorizer.passwordHash,input.password)||!await verifyFreshTotp(authorizer.id,authorizer.mfaSecret,input.code,tx)){
  throw bad("Check your own password and enter a fresh code from your authenticator. Wait for the next code if you just signed in.","code");
 }
}

export async function sendManagedPasswordReset(req:Request,actor:AuthUser,id:string,input:z.infer<typeof ResetMfaInput>){
 const mailId=await db.transaction(async tx=>{
  const {current,user}=await managed(tx,actor,id);
  if(!mailConfigured())throw new HttpError(503,'email_unavailable','Password reset email is currently unavailable.');
  if(input.token!==securityRevision(user))throw conflict("Account security changed. Reload this review before trying again.");
  if(!accountIsAvailable(user)||!user.emailVerifiedAt||!user.passwordHash.startsWith('$argon2'))throw conflict('Only an active account with a verified email and an existing password can receive a password reset.');
  if(input.email!==user.email.toLowerCase())throw bad("Enter this account’s email address to confirm.","email");
  const [existing]=await tx.select({id:schema.authTokens.id}).from(schema.authTokens).where(and(
   eq(schema.authTokens.userId,id),eq(schema.authTokens.kind,'reset_password'),isNull(schema.authTokens.usedAt),gt(schema.authTokens.expiresAt,new Date())
  )).limit(1);
  if(existing)throw conflict('A current password reset link has already been issued to this account.');
  await requireFreshSecurityProof(tx,current,input);
  const queued=await queueAccountLink(tx,user,'reset_password');
  await appendAudit(req,{actorId:current.id,actorEmail:current.email,action:'user.password_reset_queued',targetType:'user',targetId:id,after:{reason:input.reason},ip:clientIp(req)},tx);
  return queued;
 });
 await deliverQueuedEmail(mailId);
 return {ok:true,queued:true};
}

export async function resetManagedMfa(req:Request,actor:AuthUser,id:string,input:z.infer<typeof ResetMfaInput>){
 const mailId=await db.transaction(async tx=>{
  const {current,user}=await managed(tx,actor,id);
  if(input.token!==securityRevision(user))throw conflict("Account security changed. Reload this review before trying again.");
  if(!accountIsAvailable(user)||!user.mfaEnabled)throw conflict("Only an active account with two-factor authentication can be reset.");
  if(input.email!==user.email.toLowerCase())throw bad("Enter this account’s email address to confirm.","email");
  await requireFreshSecurityProof(tx,current,input);
  const now=new Date();
  await tx.update(schema.users).set({mfaEnabled:false,mfaSecret:null,mfaRecoveryReceiptHash:null,mfaResetRequired:true,updatedAt:now}).where(eq(schema.users.id,id));
  await tx.update(schema.trustedDevices).set({revokedAt:now}).where(eq(schema.trustedDevices.userId,id));
  await tx.delete(schema.mfaRecoveryCodes).where(eq(schema.mfaRecoveryCodes.userId,id));
  await tx.delete(schema.emailChanges).where(eq(schema.emailChanges.userId,id));
  await tx.delete(schema.mfaReplacements).where(eq(schema.mfaReplacements.userId,id));
  await tx.delete(schema.reauthentications).where(eq(schema.reauthentications.userId,id));
  await tx.delete(schema.authTokens).where(eq(schema.authTokens.userId,id));
  await tx.update(schema.sessions).set({revokedAt:now}).where(and(eq(schema.sessions.userId,id),isNull(schema.sessions.revokedAt)));
  await appendAudit(req,{actorId:current.id,actorEmail:current.email,action:"user.mfa_reset",targetType:"user",targetId:id,after:{reason:input.reason,enrolmentRequired:true},ip:clientIp(req)},tx);
  const [mail]=await tx.insert(schema.emailOutbox).values({to:user.email,kind:"mfa_reset",subject:"Your PSF two-factor authentication was reset",body:"A PSF administrator reset two-factor authentication on your account. All signed-in devices were signed out. Your previous authenticator, recovery codes and outstanding security links no longer work. Your password is unchanged. Sign in through the PSF website and enrol a new authenticator before using your workspace. If you did not request this recovery, contact PSF immediately through our website."}).returning({id:schema.emailOutbox.id});
  return mail.id;
 });
 await deliverQueuedEmail(mailId);
 return {ok:true,resetRequired:true,noticeQueued:true};
}
