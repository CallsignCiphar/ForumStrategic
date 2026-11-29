import {securityPolicy,sessionPolicyActive,networkPolicyAllows} from "./platform-config";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { randomToken, sha256 } from "./crypto";
import { clientIp, forbidden, unauthorized, HttpError } from "./http";
import { isStaff, type Permission, type Role } from "./permissions";
import { accessFor } from "./access";

const PROD = process.env.NODE_ENV === "production";
/**
 * Production default: __Host- prefix (Secure, no Domain, Path=/), so each app host keeps its own login.
 * COOKIE_DOMAIN (e.g. ".forumstrategic.com") shares one login between the site and the Portal subdomains;
 * the __Secure- prefix still forces HTTPS.
 */
const COOKIE_DOMAIN = process.env.COOKIE_DOMAIN?.trim() || "";
export const COOKIE = !PROD ? "psf_session" : COOKIE_DOMAIN ? "__Secure-psf_session" : "__Host-psf_session";
const DAY = 86_400_000;

export type AuthUser = {
  requestIp?:string; adminRequest?:boolean;
  id: string; email: string; name: string; status: string; emailVerified: boolean; emailDeliveryIssue?:string|null; mfaEnabled: boolean; mfaResetRequired: boolean; mfaRecoveryPending?: boolean;
  roles: Role[]; permissions: Set<Permission>; sessionId: string; mfaPassed: boolean;
  platformRoles: { id: string; key: string; name: string; rank: number; color?:string }[]; rank: number; mfaRequired: boolean;
};

function cookieHeader(value: string, maxAgeSec: number) {
  return [`${COOKIE}=${value}`, "Path=/", PROD && COOKIE_DOMAIN ? `Domain=${COOKIE_DOMAIN}` : "", "HttpOnly", "SameSite=Lax", PROD ? "Secure" : "", `Max-Age=${maxAgeSec}`].filter(Boolean).join("; ");
}
export const clearCookie = () => cookieHeader("", 0);

/** Staff sessions are short (8h, 1h idle); readers stay signed in for 30 days (7d idle). */
export async function createSession(req: Request, userId: string, roles: Role[], mfaPassed: boolean, remember = false, executor: Pick<typeof db, "select" | "insert"> = db, browserKeyHash?: string, trustedDeviceId?: string) {
  const token = randomToken();
  const access = await accessFor(userId, roles, executor);
  const staff = isStaff(roles) || access.staff;
  const policy=await securityPolicy(executor);
  const life=staff?policy.staffSessionHours*3_600_000:Math.min(remember?policy.readerSessionDays*DAY:DAY/2,policy.readerSessionDays*DAY);
  const idle=Math.min(life,staff?policy.staffIdleMinutes*60_000:policy.readerIdleDays*DAY);
  await executor.insert(schema.sessions).values({
    userId, tokenHash: sha256(token), mfaPassed, browserKeyHash, trustedDeviceId,
    expiresAt: new Date(Date.now() + life), idleExpiresAt: new Date(Date.now() + idle),
    ip: clientIp(req), userAgent: req.headers.get("user-agent")?.slice(0, 300) ?? null,
  });
  return { token, cookie: cookieHeader(token, Math.floor(life / 1000)) };
}

function tokenFrom(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) return auth.slice(7).trim();
  const parts=(req.headers.get("cookie")||"").split(";").map(v=>v.trim()).filter(v=>v.split("=")[0]===COOKIE);
  if(parts.length!==1)return null;
  try{return decodeURIComponent(parts[0].slice(COOKIE.length+1));}catch{return null;}
}

export async function getUser(req: Request): Promise<AuthUser | null> {
  const token = tokenFrom(req);
  if (!token || token.length > 100) return null;
  const now = new Date();
  const [row] = await db
    .select({ s: schema.sessions, u: schema.users })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.tokenHash, sha256(token)), isNull(schema.sessions.revokedAt), gt(schema.sessions.expiresAt, now), gt(schema.sessions.idleExpiresAt, now)))
    .limit(1);
  if (!row) return null;
  const { s, u } = row;
  if (u.status === "banned" || u.passwordHash === "!invited") return null;
  if (u.status === "suspended" && (!u.suspendedUntil || u.suspendedUntil > now)) return null;
  const roleRows = await db.select({ role: schema.userRoles.role }).from(schema.userRoles).where(eq(schema.userRoles.userId, u.id));
  const roles = (["reader", ...roleRows.map((r) => r.role)] as Role[]).filter((r, i, a) => a.indexOf(r) === i);
  const access = await accessFor(u.id, roles);
  const policy=await securityPolicy(),staff=isStaff(roles)||access.staff;
  const maxIdle=staff?policy.staffIdleMinutes*60_000:policy.readerIdleDays*DAY;
  if(!sessionPolicyActive(s,staff,policy,now.getTime()))return null;
  // Slide the idle window at most once a minute.
  if (now.getTime() - s.lastSeenAt.getTime() > 60_000) {
    const idle = maxIdle;
    await db.update(schema.sessions).set({ lastSeenAt: now, idleExpiresAt: new Date(Math.min(s.expiresAt.getTime(),now.getTime() + idle)) }).where(eq(schema.sessions.id, s.id));
  }
  return {
    requestIp:clientIp(req),adminRequest:/^\/v1\/(admin|cms)(\/|$)/.test(new URL(req.url).pathname),
    id: u.id, email: u.email, name: u.name, status: u.status, emailVerified: !!u.emailVerifiedAt,emailDeliveryIssue:u.emailDeliveryIssue, mfaEnabled: u.mfaEnabled, mfaResetRequired:u.mfaResetRequired, mfaRecoveryPending:!!u.mfaRecoveryReceiptHash,
    roles, permissions: access.permissions, platformRoles: access.platformRoles, rank: access.rank, mfaRequired: access.mfaRequired, sessionId: s.id, mfaPassed: s.mfaPassed,
  };
}

/** Require a signed-in user, optionally holding a permission. Staff with 2FA enabled must have passed it. */
export async function requireUser(req: Request, perm?: Permission): Promise<AuthUser> {
  const u = await getUser(req);
  if (!u) throw unauthorized();
  if(!networkPolicyAllows(u.requestIp||"unknown",!!u.adminRequest,await securityPolicy()))throw forbidden("This network is not permitted for this request.");
  if (u.mfaEnabled && !u.mfaPassed) throw unauthorized("Two-factor verification required.");
  if(u.mfaRecoveryPending&&!new Set(["/v1/auth/me","/v1/auth/mfa/recovery-codes","/v1/auth/mfa/recovery-codes/confirm","/v1/auth/sessions","/v1/auth/logout"]).has(new URL(req.url).pathname))throw new HttpError(403,"mfa_setup_required","Save and confirm your recovery codes in Account before continuing.");
  if(u.mfaResetRequired&&!u.mfaEnabled&&!new Set(["/v1/auth/mfa/setup","/v1/auth/mfa/enable","/v1/auth/sessions","/v1/auth/logout"]).has(new URL(req.url).pathname))throw new HttpError(403,"mfa_setup_required","Enrol a new authenticator in Account before continuing.");
  if (u.mfaRequired && !u.mfaEnabled && /^\/v1\/(admin|cms|submissions|reviews|staff|portal|files|me\/(?:media|files|notifications|exports?|deletion-requests|onboarding|coauthors))(\/|$)/.test(new URL(req.url).pathname)) throw new HttpError(403,"mfa_setup_required","Set up two-factor authentication in Account before opening this workspace.");
  if (perm && !u.permissions.has(perm)) throw forbidden();
  if (perm && !["account.self", "content.report", "library.save"].includes(perm) && u.mfaRequired && !u.mfaEnabled) throw new HttpError(403, "mfa_setup_required", "Set up two-factor authentication in Account before using staff or reviewer tools.");
  return u;
}

export async function revokeSession(id: string) {
  await db.update(schema.sessions).set({ revokedAt: new Date() }).where(eq(schema.sessions.id, id));
}
export async function revokeAllSessions(userId: string, exceptId?: string) {
  await db.update(schema.sessions).set({ revokedAt: new Date() })
    .where(and(eq(schema.sessions.userId, userId), isNull(schema.sessions.revokedAt), exceptId ? sql`${schema.sessions.id} <> ${exceptId}` : undefined));
}

export function publicUser(u: AuthUser) {
  return { id: u.id, email: u.email, name: u.name, emailVerified: u.emailVerified,emailDeliveryIssue:u.emailDeliveryIssue??null, mfaEnabled: u.mfaEnabled, mfaResetRequired:u.mfaResetRequired,mfaRecoveryPending:!!u.mfaRecoveryPending, mfaRequired: u.mfaRequired, platformRoles: u.platformRoles, roles: u.roles, permissions: [...u.permissions] };
}
