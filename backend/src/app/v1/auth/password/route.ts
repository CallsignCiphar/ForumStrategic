import { appendAudit } from "@/server/audit";
import { and, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { lockAccount } from "@/server/account-security";
import { bad, body, clientIp, conflict, ok } from "@/server/http";
import { hashPassword, passwordProblem, verifyPassword } from "@/server/password";
import { deliverQueuedEmail } from "@/server/mail";
import { limit } from "@/server/rate-limit";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { checkBreachedPassword } from "@/server/signup-security";

/** Password change, token invalidation and session revocation commit together. */
export const POST = api(async req => {
  const actor = await requireUser(req);
  await limit(`pwchange:${actor.id}`, 5, 3600);
  const { current, next } = await body(req, z.object({ current: z.string().max(128), next: z.string().max(128) }));
  const [candidate] = await db.select().from(schema.users).where(eq(schema.users.id, actor.id));
  if (!await verifyPassword(candidate.passwordHash, current)) throw bad("Your current password is incorrect.", "current");
  const problem = passwordProblem(next, candidate.email, candidate.name);
  if (problem) throw bad(problem, "next");
  if (next === current) throw bad("Choose a password different from your current password.", "next");
  await checkBreachedPassword(next);
  const passwordHash = await hashPassword(next);
  const mail = await db.transaction(async tx => {
    const user = await lockAccount(tx, actor);
    if (user.passwordHash !== candidate.passwordHash) throw conflict("Your password changed while this request was running. Sign in again.");
    const now = new Date();
    await tx.update(schema.users).set({ passwordHash, passwordChangedAt: now, updatedAt: now, failedLogins: 0, loginFailureWindowAt: null, lockedUntil: null }).where(eq(schema.users.id, user.id));
    await tx.update(schema.sessions).set({ revokedAt: now }).where(and(eq(schema.sessions.userId, user.id), ne(schema.sessions.id, actor.sessionId), isNull(schema.sessions.revokedAt)));
    await tx.update(schema.authTokens).set({ usedAt: now }).where(and(eq(schema.authTokens.userId, user.id), eq(schema.authTokens.kind, "reset_password"), isNull(schema.authTokens.usedAt)));
    await tx.update(schema.trustedDevices).set({revokedAt:new Date()}).where(eq(schema.trustedDevices.userId,user.id));
    await tx.delete(schema.emailChanges).where(eq(schema.emailChanges.userId, user.id));
    await tx.delete(schema.mfaReplacements).where(eq(schema.mfaReplacements.userId, user.id));
    await appendAudit(req,{ actorId: user.id, actorEmail: user.email, action: "auth.password_changed", targetType: "user", targetId: user.id, ip: clientIp(req) },tx);
    const [mail] = await tx.insert(schema.emailOutbox).values({ to: user.email, kind: "password_changed", subject: "Your PSF password was changed", body: "Your Pakistan Strategic Forum password was changed. Other signed-in devices and old password-reset links have been signed out or invalidated. If you did not make this change, contact PSF immediately using the contact page on our website." }).returning({ id: schema.emailOutbox.id });
    return mail.id;
  });
  await deliverQueuedEmail(mail);
  return ok({ ok: true });
});
