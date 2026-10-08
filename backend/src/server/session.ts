import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { randomToken, sha256 } from "./crypto";
import { clientIp, forbidden, unauthorized } from "./http";
import { isStaff, type Permission, permissionsFor, type Role } from "./permissions";

const PROD = process.env.NODE_ENV === "production";
/**
 * Production default: __Host- prefix (Secure, no Domain, Path=/), so each app host keeps its own login.
 * COOKIE_DOMAIN (e.g. ".forumstrategic.com") shares one login between the site and the Studio subdomains;
 * the __Secure- prefix still forces HTTPS.
 */
const COOKIE_DOMAIN = process.env.COOKIE_DOMAIN?.trim() || "";
export const COOKIE = !PROD ? "psf_session" : COOKIE_DOMAIN ? "__Secure-psf_session" : "__Host-psf_session";
const DAY = 86_400_000;

export type AuthUser = {
  id: string; email: string; name: string; status: string; emailVerified: boolean; mfaEnabled: boolean;
  roles: Role[]; permissions: Set<Permission>; sessionId: string; mfaPassed: boolean;
};

function cookieHeader(value: string, maxAgeSec: number) {
  return [`${COOKIE}=${value}`, "Path=/", PROD && COOKIE_DOMAIN ? `Domain=${COOKIE_DOMAIN}` : "", "HttpOnly", "SameSite=Lax", PROD ? "Secure" : "", `Max-Age=${maxAgeSec}`].filter(Boolean).join("; ");
}
export const clearCookie = () => cookieHeader("", 0);

/** Staff sessions are short (12h, 1h idle); readers stay signed in for 30 days (7d idle). */
export async function createSession(req: Request, userId: string, roles: Role[], mfaPassed: boolean) {
  const token = randomToken();
  const staff = isStaff(roles);
  const life = staff ? DAY / 2 : 30 * DAY;
  const idle = staff ? 3_600_000 : 7 * DAY;
  await db.insert(schema.sessions).values({
    userId, tokenHash: sha256(token), mfaPassed,
    expiresAt: new Date(Date.now() + life), idleExpiresAt: new Date(Date.now() + idle),
    ip: clientIp(req), userAgent: req.headers.get("user-agent")?.slice(0, 300) ?? null,
  });
  return { token, cookie: cookieHeader(token, Math.floor(life / 1000)) };
}

function tokenFrom(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) return auth.slice(7).trim();
  const raw = req.headers.get("cookie") ?? "";
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === COOKIE) return decodeURIComponent(v.join("="));
  }
  return null;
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
  if (u.status === "banned") return null;
  if (u.status === "suspended" && (!u.suspendedUntil || u.suspendedUntil > now)) return null;
  const roleRows = await db.select({ role: schema.userRoles.role }).from(schema.userRoles).where(eq(schema.userRoles.userId, u.id));
  const roles = (["reader", ...roleRows.map((r) => r.role)] as Role[]).filter((r, i, a) => a.indexOf(r) === i);
  // Slide the idle window at most once a minute.
  if (now.getTime() - s.lastSeenAt.getTime() > 60_000) {
    const idle = isStaff(roles) ? 3_600_000 : 7 * DAY;
    await db.update(schema.sessions).set({ lastSeenAt: now, idleExpiresAt: new Date(now.getTime() + idle) }).where(eq(schema.sessions.id, s.id));
  }
  return {
    id: u.id, email: u.email, name: u.name, status: u.status, emailVerified: !!u.emailVerifiedAt, mfaEnabled: u.mfaEnabled,
    roles, permissions: permissionsFor(roles), sessionId: s.id, mfaPassed: s.mfaPassed,
  };
}

/** Require a signed-in user, optionally holding a permission. Staff with 2FA enabled must have passed it. */
export async function requireUser(req: Request, perm?: Permission): Promise<AuthUser> {
  const u = await getUser(req);
  if (!u) throw unauthorized();
  if (u.mfaEnabled && !u.mfaPassed) throw unauthorized("Two-factor verification required.");
  if (perm && !u.permissions.has(perm)) throw forbidden();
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
  return { id: u.id, email: u.email, name: u.name, emailVerified: u.emailVerified, mfaEnabled: u.mfaEnabled, roles: u.roles, permissions: [...u.permissions] };
}
