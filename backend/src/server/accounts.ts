import { and, eq, gt, isNull } from "drizzle-orm";
import { generateSecret, generateURI, verify } from "otplib";
import { db, schema } from "@/db/client";
import { slugify } from "@/lib/content";
import { decrypt, randomToken, sha256 } from "./crypto";
import {deliverQueuedEmail} from "./mail";
import {accountIsAvailable} from "./account-state";
import {templateFields} from "./email-templates";
import type {AccountTransaction} from "./account-security";

/** TOTP check, tolerating one 30-second step of clock drift. */
export async function totpValid(encSecret: string, code: string) {
  if (!/^\d{6}$/.test(code)) return false;
  try { return (await verify({ secret: decrypt(encSecret), token: code, epochTolerance: 30 })).valid; } catch { return false; }
}
export const newTotpSecret = () => generateSecret();
export const totpUri = (email: string, secret: string) => generateURI({ issuer: "Pakistan Strategic Forum", label: email, secret });

export async function uniqueProfileSlug(name: string) {
  const base = slugify(name).slice(0, 40) || "member";
  for (let i = 0; i < 50; i++) {
    const slug = i ? `${base}-${i + 1}` : base;
    const [hit] = await db.select({ s: schema.profiles.slug }).from(schema.profiles).where(eq(schema.profiles.slug, slug)).limit(1);
    if (!hit) return slug;
  }
  return `${base}-${randomToken(4).toLowerCase()}`;
}

type AccountLinkKind = 'verify_email' | 'reset_password';

/** The caller must hold the account row lock and verify the destination and account state. */
export async function queueAccountLink(tx:AccountTransaction,user:Pick<typeof schema.users.$inferSelect,'id'|'email'|'name'>,kind:AccountLinkKind){
  const token=randomToken(),ttl=kind==='verify_email'?48*3600000:3600000,site=new URL(process.env.SITE_URL||'http://www.localhost:3001').origin;
  await tx.insert(schema.authTokens).values({userId:user.id,kind,tokenHash:sha256(token),expiresAt:new Date(Date.now()+ttl)});
  const href=kind==='verify_email'?site+'/verify-email#token='+token:site+'/reset-password?token='+token;
  const subject=kind==='verify_email'?'Confirm your Pakistan Strategic Forum email':'Reset your Pakistan Strategic Forum password';
  const body=kind==='verify_email'?'Hello '+user.name+',\n\nConfirm your PSF email address:\n'+href+'\n\nThis link expires in 48 hours and works once. If you did not request this verification, contact PSF.':'Someone asked to reset the password for this account.\n\nReset it here (valid for 1 hour):\n'+href+'\n\nIf this was not you, you can ignore this email. Your password will not change.';
  const [mail]=await tx.insert(schema.emailOutbox).values({to:user.email,kind,subject,body,...templateFields({key:kind==='verify_email'?'security_notice':'password_reset',variables:{actionUrl:href}})}).returning({id:schema.emailOutbox.id});
  return mail.id;
}

/** Verification and reset issuance serialize with email corrections under the account row lock. */
async function accountLink(userId:string,expectedEmail:string,kind:AccountLinkKind){
 const queued=await db.transaction(async tx=>{
  const [user]=await tx.select().from(schema.users).where(eq(schema.users.id,userId)).for('update');
  if(!user||user.email.toLowerCase()!==expectedEmail.toLowerCase()||!accountIsAvailable(user)||kind==='reset_password'&&!user.passwordHash.startsWith('$argon2'))return null;
  return queueAccountLink(tx,user,kind);
 });
 if(queued)await deliverQueuedEmail(queued);
}
export async function sendVerification(userId:string,email:string,_name:string){return accountLink(userId,email,'verify_email');}
export async function sendReset(userId:string,email:string){return accountLink(userId,email,'reset_password');}
/** Lock account before token, matching administrator changes. A consumed old-address token cannot verify a newly corrected address. */
export async function consumeEmailVerification(token:string){return db.transaction(async tx=>{
 const digest=sha256(token),[hint]=await tx.select({userId:schema.authTokens.userId}).from(schema.authTokens).where(and(eq(schema.authTokens.tokenHash,digest),eq(schema.authTokens.kind,'verify_email')));
 if(!hint)return null;
 const [user]=await tx.select().from(schema.users).where(eq(schema.users.id,hint.userId)).for('update');
 if(!user||user.deletedAt||user.status==='banned')return null;
 const [claimed]=await tx.update(schema.authTokens).set({usedAt:new Date()}).where(and(eq(schema.authTokens.tokenHash,digest),eq(schema.authTokens.kind,'verify_email'),eq(schema.authTokens.userId,user.id),isNull(schema.authTokens.usedAt),gt(schema.authTokens.expiresAt,new Date()))).returning({id:schema.authTokens.id});
 if(!claimed)return null;
 await tx.update(schema.users).set({emailVerifiedAt:new Date(),updatedAt:new Date()}).where(eq(schema.users.id,user.id));
 return {id:user.id,email:user.email};
});}
