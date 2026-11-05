import { randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { signValue } from "./crypto";
import { verifyFreshTotp } from "./fresh-totp";
const normalise=(code:string)=>code.toLowerCase().replace(/[^a-f0-9]/g,"");
const digest=(userId:string,code:string)=>signValue("mfa-recovery",userId+":"+normalise(code));
export async function writeRecoveryCodes(tx:Parameters<Parameters<typeof db.transaction>[0]>[0],userId:string){
  const codes=Array.from({length:10},()=>randomBytes(10).toString("hex").match(/.{1,5}/g)!.join("-"));
  await tx.select({id:schema.users.id}).from(schema.users).where(eq(schema.users.id,userId)).for("update");
    await tx.delete(schema.mfaRecoveryCodes).where(eq(schema.mfaRecoveryCodes.userId,userId));
    await tx.insert(schema.mfaRecoveryCodes).values(codes.map(code=>({userId,codeHash:digest(userId,code)})));
  return codes;
}
export async function verifyMfa(userId:string,secret:string,code:string,executor:Pick<typeof db,"update">=db){
  if(/^\d{6}$/.test(code))return verifyFreshTotp(userId,secret,code,executor);
  if(!/^[a-fA-F0-9]{5}(?:-[a-fA-F0-9]{5}){3}$/.test(code))return false;
  const [row]=await executor.update(schema.mfaRecoveryCodes).set({usedAt:new Date()}).where(and(eq(schema.mfaRecoveryCodes.userId,userId),eq(schema.mfaRecoveryCodes.codeHash,digest(userId,code)),isNull(schema.mfaRecoveryCodes.usedAt))).returning({id:schema.mfaRecoveryCodes.id});return !!row;
}
