import { appendAudit } from "@/server/audit";
import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { sha256 } from "@/server/crypto";
import { bad, body, clientIp, ok } from "@/server/http";
import { hashPassword, passwordProblem } from "@/server/password";
import { limit } from "@/server/rate-limit";
import { api } from "@/server/route";
import { checkBreachedPassword } from "@/server/signup-security";
import { queueEmail } from "@/server/mail";

export const POST = api(async (req) => {
  await limit(`reset:ip:${clientIp(req)}`, 10, 3600);
  const { token, password } = await body(req, z.object({ token: z.string().min(20).max(100), password: z.string().max(128) }));
  const invalid = () => bad("This reset link is invalid or has expired. Request a new one.");
  const validToken = () => and(eq(schema.authTokens.tokenHash, sha256(token)), eq(schema.authTokens.kind, "reset_password"), isNull(schema.authTokens.usedAt), gt(schema.authTokens.expiresAt, new Date()));
  const [candidate] = await db.select({ user: schema.users }).from(schema.authTokens).innerJoin(schema.users, eq(schema.users.id, schema.authTokens.userId)).where(validToken()).limit(1);
  if (!candidate || candidate.user.status !== "active" || !candidate.user.passwordHash.startsWith("$argon2")) throw invalid();
  const problem = passwordProblem(password, candidate.user.email, candidate.user.name);
  if (problem) throw bad(problem, "password");
  await checkBreachedPassword(password);
  const passwordHash = await hashPassword(password);
  // Validation does not burn the link. Claiming it, changing the password and
  // revoking all sessions form one transaction, including concurrent requests.
  const u = await db.transaction(async tx => {
    const [user] = await tx.select().from(schema.users).where(eq(schema.users.id, candidate.user.id)).for("update");
    if (!user || user.status !== "active" || !user.passwordHash.startsWith("$argon2")) throw invalid();
    const [claimed] = await tx.update(schema.authTokens).set({ usedAt: new Date() }).where(validToken()).returning({ id: schema.authTokens.id });
    if (!claimed) throw invalid();
    await tx.update(schema.users).set({ passwordHash, passwordChangedAt: new Date(), failedLogins: 0, loginFailureWindowAt: null, lockedUntil: null, updatedAt: new Date() }).where(eq(schema.users.id, user.id));
    await tx.update(schema.authTokens).set({ usedAt: new Date() }).where(and(eq(schema.authTokens.userId, user.id), eq(schema.authTokens.kind, "reset_password"), isNull(schema.authTokens.usedAt)));
    await tx.update(schema.sessions).set({ revokedAt: new Date() }).where(and(eq(schema.sessions.userId, user.id), isNull(schema.sessions.revokedAt)));
    await appendAudit(req,{ actorId: user.id, actorEmail: user.email, action: "auth.password_reset", targetType: "user", targetId: user.id, ip: clientIp(req) },tx);
    return user;
  });
  await queueEmail(u.email, "password_changed", "Your PSF password was changed", "Your Pakistan Strategic Forum password has been changed and all signed-in sessions have ended. If you did not make this change, contact PSF immediately using the contact page on our website.");
  return ok({ ok: true });
});
