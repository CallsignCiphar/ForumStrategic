import { appendAudit } from "@/server/audit";
import { and, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { lockAccount } from "@/server/account-security";
import {verifyFreshTotp} from "@/server/fresh-totp";
import { bad, body, clientIp, forbidden, ok } from "@/server/http";
import { verifyPassword } from "@/server/password";
import { deliverQueuedEmail } from "@/server/mail";
import { limit } from "@/server/rate-limit";
import { lockRoleManagement } from "@/server/role-management";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

export const POST = api(async req => {
  const actor = await requireUser(req);
  if (actor.mfaRequired) throw forbidden("Two-factor authentication is required for your role.");
  await limit(`mfa-disable:${actor.id}`, 5, 3600);
  const { password, code } = await body(req, z.object({ password: z.string().max(128), code: z.string().trim().regex(/^\d{6}$/) }));
  const mail = await db.transaction(async tx => {
    const fresh = await lockRoleManagement(tx, actor, "account.self");
    if (fresh.mfaRequired) throw forbidden("Two-factor authentication is required for your role.");
    const user = await lockAccount(tx, actor);
    if (!user.mfaEnabled || !await verifyPassword(user.passwordHash, password) || !user.mfaSecret || !await verifyFreshTotp(user.id,user.mfaSecret,code,tx)) throw bad("Password or code is incorrect.");
    await tx.update(schema.users).set({ mfaEnabled: false, mfaRecoveryReceiptHash:null, mfaSecret: null, updatedAt: new Date() }).where(eq(schema.users.id, user.id));
    await tx.delete(schema.mfaRecoveryCodes).where(eq(schema.mfaRecoveryCodes.userId, user.id));
    await tx.update(schema.trustedDevices).set({revokedAt:new Date()}).where(eq(schema.trustedDevices.userId,user.id));
    await tx.delete(schema.emailChanges).where(eq(schema.emailChanges.userId, user.id));
    await tx.delete(schema.mfaReplacements).where(eq(schema.mfaReplacements.userId, user.id));
    await tx.update(schema.sessions).set({ revokedAt: new Date() }).where(and(eq(schema.sessions.userId, user.id), ne(schema.sessions.id, actor.sessionId), isNull(schema.sessions.revokedAt)));
    await appendAudit(req,{ actorId: user.id, actorEmail: user.email, action: "auth.mfa_disabled", targetType: "user", targetId: user.id, ip: clientIp(req) },tx);
    const [mail] = await tx.insert(schema.emailOutbox).values({ to: user.email, kind: "mfa_changed", subject: "Two-factor authentication was turned off", body: "Two-factor authentication was turned off for your Pakistan Strategic Forum account. Recovery codes were invalidated and other signed-in devices were signed out. If you did not make this change, contact PSF immediately using the contact page on our website." }).returning({ id: schema.emailOutbox.id });
    return mail.id;
  });
  await deliverQueuedEmail(mail);
  return ok({ ok: true });
});
