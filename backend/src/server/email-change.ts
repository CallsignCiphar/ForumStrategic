import {emailSuppression} from './mail-feedback';
import {templateFields} from './email-templates';
import { appendAudit } from "@/server/audit";
import { randomInt } from "node:crypto";
import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { totpValid } from "./accounts";
import { lockAccount } from "./account-security";
import { randomToken, safeEqual, sha256, signValue } from "./crypto";
import { bad, clientIp, HttpError, tooMany } from "./http";
import { deliverQueuedEmail, mailConfigured } from "./mail";
import { verifyPassword } from "./password";
import { limit } from "./rate-limit";
import { emailIsBlocked, lockEmail } from "./email-blocklist";
import type { AuthUser } from "./session";

const invalid = () => bad("That code is invalid or has expired. Request a new code and try again.", "code");
const digest = (id: string, code: string) => signValue("email-change", id + ":" + code);

export async function startEmailChange(req: Request, actor: AuthUser, input: { email: string; password: string; code?: string }) {
  await limit("email-change:start:" + actor.id, 5, 3600);
  if (!mailConfigured()) throw new HttpError(503, "email_unavailable", "Email verification is temporarily unavailable. Please try again later.");
  const challenge = randomToken(), code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  const result = await db.transaction(async tx => {
    const user = await lockAccount(tx, actor);
    if (!await verifyPassword(user.passwordHash, input.password)) throw bad("Your current password is incorrect.", "password");
    if (user.mfaEnabled && (!input.code || !user.mfaSecret || !await totpValid(user.mfaSecret, input.code))) throw bad("Enter the current code from your authenticator app.", "code");
    if (user.email.toLowerCase() === input.email) throw bad("Enter a different email address.", "email");
    const [previous] = await tx.select().from(schema.emailChanges).where(eq(schema.emailChanges.userId, user.id));
    const now = new Date();
    if (previous && now.getTime() - previous.lastSentAt.getTime() < 60_000) throw tooMany("Wait 60 seconds before requesting another code.");
    await limit("email-change:target:" + sha256(input.email), 5, 3600);
    // Use the same destination lock as signup to serialize competing claims to an address.
    await lockEmail(tx, input.email);
    const [exists] = await tx.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, input.email));
    const blocked = await emailIsBlocked(tx, input.email);
    // Always invalidate an older request, including when the requested address is unavailable.
    await tx.delete(schema.emailChanges).where(eq(schema.emailChanges.userId, user.id));
    if (exists || blocked) return null;
    const id = crypto.randomUUID();
    await tx.insert(schema.emailChanges).values({ id, userId: user.id, sessionId: actor.sessionId, previousEmail: user.email, requestedEmail: input.email, passwordChangedAt: user.passwordChangedAt, tokenHash: sha256(challenge), codeHash: digest(id, code), expiresAt: new Date(now.getTime() + 600_000) });
    const [mail] = await tx.insert(schema.emailOutbox).values({ ...templateFields({key:"otp",variables:{code}}),to: input.email, kind: "email_change_otp", subject: "Verify your new PSF email", body: `Your Pakistan Strategic Forum email-change code is ${code}.\n\nIt expires in 10 minutes and works once. Your account email will not change until you confirm this code. If you did not request this change, ignore this message.` }).returning({ id: schema.emailOutbox.id });
    await appendAudit(req,{ actorId: user.id, actorEmail: user.email, action: "auth.email_change_requested", targetType: "user", targetId: user.id, ip: clientIp(req) },tx);
    return mail.id;
  });
  if (result) await deliverQueuedEmail(result);
  return { challenge, email: input.email, resendAfter: 60, expiresIn: 600 };
}

export async function verifyEmailChange(req: Request, actor: AuthUser, challenge: string, code: string) {
  await limit("email-change:verify:" + actor.id, 15, 900);
  const result = await db.transaction(async tx => {
    const user = await lockAccount(tx, actor);
    const [pending] = await tx.select().from(schema.emailChanges).where(and(eq(schema.emailChanges.userId, actor.id), eq(schema.emailChanges.sessionId, actor.sessionId), eq(schema.emailChanges.tokenHash, sha256(challenge)))).for("update");
    if (!pending || pending.expiresAt <= new Date() || pending.attempts >= 5 || pending.previousEmail !== user.email || pending.passwordChangedAt?.getTime() !== user.passwordChangedAt?.getTime()) return null;
    if (!safeEqual(pending.codeHash, digest(pending.id, code))) {
      await tx.update(schema.emailChanges).set({ attempts: pending.attempts + 1 }).where(eq(schema.emailChanges.id, pending.id));
      return null; // Commit failed attempts; throwing here would roll the counter back.
    }
    await lockEmail(tx, pending.requestedEmail);
    const [exists] = await tx.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, pending.requestedEmail));
    const blocked = await emailIsBlocked(tx, pending.requestedEmail);
    if (exists || blocked) { await tx.delete(schema.emailChanges).where(eq(schema.emailChanges.id, pending.id)); return null; }
    const now = new Date();
    const suppressed=await emailSuppression(pending.requestedEmail,tx);
    await tx.update(schema.users).set({ email: pending.requestedEmail, emailVerifiedAt: now, emailSuppressedAt:suppressed?.eventAt??null,emailDeliveryIssue:suppressed?.reason??null,updatedAt: now }).where(eq(schema.users.id, user.id));
    await tx.update(schema.sessions).set({ revokedAt: now }).where(and(eq(schema.sessions.userId, user.id), ne(schema.sessions.id, actor.sessionId), isNull(schema.sessions.revokedAt)));
    await tx.update(schema.authTokens).set({ usedAt: now }).where(and(eq(schema.authTokens.userId, user.id), isNull(schema.authTokens.usedAt)));
    await tx.delete(schema.pendingSignups).where(eq(schema.pendingSignups.email, pending.requestedEmail));
    await tx.delete(schema.emailChanges).where(eq(schema.emailChanges.id, pending.id));
    const mail = await tx.insert(schema.emailOutbox).values([
      { to: user.email, kind: "email_changed", subject: "Your PSF email address was changed", body: "Your Pakistan Strategic Forum account email has changed. Other signed-in devices and previous password-reset links have been signed out or invalidated. If you did not make this change, contact PSF immediately using the contact page on our website." },
      { to: pending.requestedEmail, kind: "email_changed", subject: "Your new PSF email is ready", body: "This is now the verified sign-in address for your Pakistan Strategic Forum account. Other devices have been signed out. Your profile, submissions and roles are unchanged." },
    ]).returning({ id: schema.emailOutbox.id });
    await appendAudit(req,{ actorId: user.id, actorEmail: user.email, action: "auth.email_changed", targetType: "user", targetId: user.id, ip: clientIp(req) },tx);
    return { email: pending.requestedEmail, mail };
  });
  if (!result) throw invalid();
  await Promise.all(result.mail.map(m => deliverQueuedEmail(m.id)));
  return { ok: true, email: result.email };
}

export async function cancelEmailChange(actor: AuthUser, challenge: string) {
  await db.delete(schema.emailChanges).where(and(eq(schema.emailChanges.userId, actor.id), eq(schema.emailChanges.sessionId, actor.sessionId), eq(schema.emailChanges.tokenHash, sha256(challenge))));
}
