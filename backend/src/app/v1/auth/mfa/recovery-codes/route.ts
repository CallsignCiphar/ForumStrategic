import {eq} from 'drizzle-orm';
import {randomToken,sha256} from '@/server/crypto';
import { appendAudit } from "@/server/audit";
import { z } from "zod";
import { db,schema } from "@/db/client";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { bad,body,clientIp,ok } from "@/server/http";
import { verifyPassword } from "@/server/password";
import {verifyFreshTotp} from "@/server/fresh-totp";
import { writeRecoveryCodes } from "@/server/mfa-recovery";
import { limit } from "@/server/rate-limit";
import { lockAccount } from "@/server/account-security";
import { queueSecurityNotice } from "@/server/security-notice";
import { deliverQueuedEmail } from "@/server/mail";
export const POST=api(async req=>{
 const u=await requireUser(req);await limit("mfa:recovery:"+u.id,5,3600);
 const {password,code}=await body(req,z.object({password:z.string().max(128),code:z.string().trim().regex(/^\d{6}$/)}));
 const result=await db.transaction(async tx=>{
  const row=await lockAccount(tx,u);
  if(!row.mfaEnabled||!row.mfaSecret||!(await verifyPassword(row.passwordHash,password))||!(await verifyFreshTotp(row.id,row.mfaSecret,code,tx)))throw bad("Password or authenticator code is incorrect or already used. Wait for a new code.");
  const codes=await writeRecoveryCodes(tx,u.id),receipt=randomToken();
  await tx.update(schema.users).set({mfaRecoveryReceiptHash:sha256(receipt)}).where(eq(schema.users.id,u.id));
  await appendAudit(req,{actorId:u.id,actorEmail:row.email,action:"auth.recovery_codes_regenerated",targetType:"user",targetId:u.id,ip:clientIp(req)},tx);
  return {codes,receipt,mail:await queueSecurityNotice(tx,req,row,"recovery_codes_changed")};
 });
 await deliverQueuedEmail(result.mail);return ok({codes:result.codes,receipt:result.receipt});
});
