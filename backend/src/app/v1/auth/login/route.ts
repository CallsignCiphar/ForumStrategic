import {securityPolicy} from "@/server/platform-config";
import { appendAudit } from "@/server/audit";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { verifyMfa } from "@/server/mfa-recovery";
import { body, clientIp, HttpError, ok, unauthorized } from "@/server/http";
import { dummyHash, verifyPassword } from "@/server/password";
import type { Role } from "@/server/permissions";
import { limit } from "@/server/rate-limit";
import { checkLoginChallenge, recordLoginFailure } from "@/server/login-security";
import { deliverQueuedEmail } from "@/server/mail";
import { api } from "@/server/route";
import { recogniseBrowser } from "@/server/browser-notice";
import { queueSecurityNotice } from "@/server/security-notice";
import { createSession } from "@/server/session";
import { findTrustedDevice, issueTrustedDevice } from "@/server/trusted-devices";

const Input = z.object({ email: z.string().trim().toLowerCase().max(254), password: z.string().max(128), code: z.string().trim().max(30).optional(), remember: z.boolean().default(false), trustDevice: z.boolean().default(true), challengeToken: z.string().max(2048).optional() });
const FAIL = "Email or password is incorrect.", WINDOW = 15 * 60_000;
const lockedError = () => new HttpError(423, "locked", "Sign-in is temporarily locked. If you use two-factor authentication, enter your password and a current authenticator or unused recovery code. Otherwise wait for the lock to expire or reset your password.");

export const POST = api(async req => {
  const ip = clientIp(req), policy=await securityPolicy();
  await limit(`login:ip:${ip}`, 30, 900);
  await limit(`login:minute:${ip}`, 10, 60);
  const { email, password, code, remember, trustDevice, challengeToken } = await body(req, Input);
  const [candidate] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  const failures = candidate?.loginFailureWindowAt && Date.now() - candidate.loginFailureWindowAt.getTime() < WINDOW ? candidate.failedLogins : 0;
  await checkLoginChallenge(ip, failures, challengeToken);
  if (candidate?.lockedUntil && candidate.lockedUntil > new Date() && !code) throw lockedError();
  const passwordValid = await verifyPassword(candidate?.passwordHash ?? await dummyHash(), password);
  if (!candidate) { await recordLoginFailure(ip); await appendAudit(req,{action:"auth.login_failed",result:"failed"}); throw unauthorized(FAIL); }
  const result = await db.transaction(async tx => {
    const [user] = await tx.select().from(schema.users).where(eq(schema.users.id, candidate.id)).for("update");
    if (!user || user.passwordHash !== candidate.passwordHash || user.email !== candidate.email) return { failed: true } as const;
    const now = new Date(), locked = !!user.lockedUntil && user.lockedUntil > now;
    if (!passwordValid) {
      // Do not extend an active lock on every failed attempt.
      if (locked) throw lockedError();
      const withinWindow = !!user.loginFailureWindowAt && now.getTime() - user.loginFailureWindowAt.getTime() < WINDOW;
      const attempts = (withinWindow ? user.failedLogins : 0) + 1, justLocked = attempts >= policy.lockoutAttempts;
      await tx.update(schema.users).set({ failedLogins: attempts, loginFailureWindowAt: withinWindow ? user.loginFailureWindowAt : now, lockedUntil: justLocked ? new Date(now.getTime() + WINDOW) : null }).where(eq(schema.users.id, user.id));
      await appendAudit(req,{ actorId: null, actorType:"visitor", actorRoles:[], action: justLocked ? "auth.account_locked" : "auth.login_failed", targetType: "user", targetId: user.id, ip, after: { attempts, locked: justLocked } },tx);
      let mailId: string | undefined;
      if (justLocked) {
        const [mail] = await tx.insert(schema.emailOutbox).values({ to: user.email, kind: "account_locked", subject: "PSF sign-in temporarily locked", body: `${policy.lockoutAttempts} incorrect password attempts temporarily locked sign-in to your Pakistan Strategic Forum account for 15 minutes. Further incorrect attempts will not extend this lock. If you use two-factor authentication, your correct password and authenticator or unused recovery code can verify you during the lock. You can also reset your password. If these attempts were not yours, review your account security using the PSF website.` }).returning({ id: schema.emailOutbox.id }); mailId = mail.id;
      }
      return { failed: true, mailId } as const;
    }
    if(user.deletedAt)throw new HttpError(403,"account_removed","This account is not available. Contact PSF about its retained record.");
    if (user.status === "banned") throw new HttpError(403, "banned", "This account is not available. Contact PSF if you think this is a mistake.");
    if (user.status === "suspended" && (!user.suspendedUntil || user.suspendedUntil > now)) throw new HttpError(403, "suspended", "This account has been deactivated. Contact PSF if you think this is a mistake.");
    const currentPolicy = await securityPolicy(tx);
    // An account lock always requires a fresh code, even on a previously trusted device.
    const trusted = !locked && !code ? await findTrustedDevice(tx, req, user, currentPolicy) : null;
    let trustedDeviceId = trusted?.id, trustedCookie: string | undefined;
    if (user.mfaEnabled && !trusted) {
      if (!code) throw new HttpError(401, "mfa_required", "Enter your authenticator or unused recovery code to verify this sign-in.");
      await limit(`mfa:user:${user.id}`, 8, 900);
      if (!user.mfaSecret || !await verifyMfa(user.id, user.mfaSecret, code, tx)) { if (locked) throw lockedError(); throw new HttpError(401, "mfa_invalid", "That code didn’t work. Check your authenticator app and try again.", "code"); }
      if (trustDevice && /^\d{6}$/.test(code) && currentPolicy.trustedDeviceDays && !user.mfaResetRequired && !user.mfaRecoveryReceiptHash) {
        const issued = await issueTrustedDevice(tx, req, user, currentPolicy.trustedDeviceDays);
        trustedDeviceId = issued.id;
        trustedCookie = issued.cookie;
      }
    } else if (!user.mfaEnabled) {
      if (locked) throw lockedError();
      await limit(`login:email:${email}`, 10, 900);
    }
    await tx.update(schema.users).set({ failedLogins: 0, loginFailureWindowAt: null, lockedUntil: null, lastLoginAt: now }).where(eq(schema.users.id, user.id));
    const roles = (await tx.select({ role: schema.userRoles.role }).from(schema.userRoles).where(eq(schema.userRoles.userId, user.id))).map(r => r.role as Role);
    const browser = await recogniseBrowser(tx, req, user);
    const session = await createSession(req, user.id, ["reader", ...roles], true, remember, tx, browser.hash, trustedDeviceId);
    const securityMail = browser.isNew ? await queueSecurityNotice(tx, req, user, "new_device") : null;
    await appendAudit(req,{ actorId: user.id, actorEmail: user.email, action: "auth.login", targetType: "user", targetId: user.id, ip, after: { lockRecoveredWithMfa: locked && user.mfaEnabled, newBrowser: browser.isNew, trustedDevice: !!trustedDeviceId, freshMfa: !!code && user.mfaEnabled } },tx);
    return { failed: false, user: { id: user.id, email: user.email, name: user.name, roles: ["reader", ...roles] }, session, browser, securityMail, trustedCookie } as const;
  });
  if (result.failed) {
    if ("mailId" in result && result.mailId) await deliverQueuedEmail(result.mailId);
    await recordLoginFailure(ip);
    throw unauthorized(FAIL);
  }
  if (result.securityMail) await deliverQueuedEmail(result.securityMail);
  const response = ok({ user: result.user }, { headers: { "Set-Cookie": result.session.cookie } });
  response.headers.append("Set-Cookie", result.browser.cookie);
  if (result.trustedCookie) response.headers.append("Set-Cookie", result.trustedCookie);
  return response;
});
