import {randomToken,sha256} from '@/server/crypto';
import { appendAudit } from "@/server/audit";
import { and, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { db,schema } from "@/db/client";
import { lockAccount } from "@/server/account-security";
import { writeRecoveryCodes } from "@/server/mfa-recovery";
import {verifyFreshTotp} from "@/server/fresh-totp";
import { bad,body,clientIp,conflict,ok } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { api } from "@/server/route";
import { queueSecurityNotice } from "@/server/security-notice";
import { deliverQueuedEmail } from "@/server/mail";
import { requireUser } from "@/server/session";
export const POST=api(async req=>{
 const u=await requireUser(req);await limit(`mfa:enable:${u.id}`,8,900);const {code}=await body(req,z.object({code:z.string().trim().length(6)}));
 const result=await db.transaction(async tx=>{
  const row=await lockAccount(tx,u);
  if(row.mfaEnabled)throw conflict("Two-factor authentication is already enabled.");
  if(!row.mfaSecret||!(await verifyFreshTotp(row.id,row.mfaSecret,code,tx)))throw bad("That code did not work or was already used. Wait for a new code from your app.","code");
  await tx.update(schema.users).set({mfaEnabled:true,mfaResetRequired:false,updatedAt:new Date()}).where(eq(schema.users.id,u.id));
  await tx.update(schema.sessions).set({mfaPassed:true}).where(eq(schema.sessions.id,u.sessionId));
  await tx.update(schema.sessions).set({revokedAt:new Date()}).where(and(eq(schema.sessions.userId,u.id),ne(schema.sessions.id,u.sessionId),isNull(schema.sessions.revokedAt)));
  const codes=await writeRecoveryCodes(tx,u.id),receipt=randomToken();
  await tx.update(schema.users).set({mfaRecoveryReceiptHash:sha256(receipt)}).where(eq(schema.users.id,u.id));
  await appendAudit(req,{actorId:u.id,actorEmail:u.email,action:"auth.mfa_enabled",targetType:"user",targetId:u.id,ip:clientIp(req)},tx);
  const mail=await queueSecurityNotice(tx,req,row,"mfa_enabled");return {codes,receipt,mail};
 });await deliverQueuedEmail(result.mail);return ok({ok:true,codes:result.codes,receipt:result.receipt});
});
