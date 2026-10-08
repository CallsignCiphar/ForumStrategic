import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { totpValid } from "@/server/accounts";
import { audit } from "@/server/audit";
import { body, clientIp, HttpError, ok, unauthorized } from "@/server/http";
import { dummyHash, verifyPassword } from "@/server/password";
import type { Role } from "@/server/permissions";
import { limit } from "@/server/rate-limit";
import { api } from "@/server/route";
import { createSession } from "@/server/session";

const Input = z.object({
  email: z.string().trim().toLowerCase().max(254),
  password: z.string().max(128),
  code: z.string().trim().max(10).optional(),
});
const FAIL = "Email or password is incorrect.";

export const POST = api(async (req) => {
  const ip = clientIp(req);
  await limit(`login:ip:${ip}`, 30, 900);
  const { email, password, code } = await body(req, Input);
  await limit(`login:email:${email}`, 10, 900);

  const [u] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (!u) {
    await verifyPassword(await dummyHash(), password); // equalise timing
    throw unauthorized(FAIL);
  }
  if (u.lockedUntil && u.lockedUntil > new Date()) throw new HttpError(423, "locked", "Too many failed attempts. This account is temporarily locked — try again later or reset your password.");
  if (!(await verifyPassword(u.passwordHash, password))) {
    const n = u.failedLogins + 1;
    const lock = n >= 5 ? new Date(Date.now() + Math.min(24 * 3600, 900 * 2 ** (n - 5)) * 1000) : null;
    await db.update(schema.users).set({ failedLogins: n, lockedUntil: lock }).where(eq(schema.users.id, u.id));
    await audit(req, { id: u.id, email: u.email }, "auth.login_failed", { type: "user", id: u.id }, undefined, { attempts: n, locked: !!lock });
    throw unauthorized(FAIL);
  }
  if (u.status === "banned") throw new HttpError(403, "banned", "This account has been closed. Contact the editors if you think this is a mistake.");
  if (u.status === "suspended" && (!u.suspendedUntil || u.suspendedUntil > new Date())) {
    throw new HttpError(403, "suspended", `This account is suspended${u.suspendedUntil ? ` until ${u.suspendedUntil.toDateString()}` : ""}.`);
  }
  if (u.mfaEnabled) {
    if (!code) throw new HttpError(401, "mfa_required", "Enter the 6-digit code from your authenticator app.");
    await limit(`mfa:user:${u.id}`, 8, 900);
    if (!(await totpValid(u.mfaSecret!, code))) throw new HttpError(401, "mfa_invalid", "That code didn’t work. Check your authenticator app and try again.", "code");
  }
  await db.update(schema.users).set({ failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() }).where(eq(schema.users.id, u.id));
  const roles = (await db.select({ role: schema.userRoles.role }).from(schema.userRoles).where(eq(schema.userRoles.userId, u.id))).map((r) => r.role as Role);
  const s = await createSession(req, u.id, ["reader", ...roles], true);
  await audit(req, { id: u.id, email: u.email }, "auth.login", { type: "user", id: u.id }, undefined, { ip });
  return ok({ user: { id: u.id, email: u.email, name: u.name, roles: ["reader", ...roles] } }, { headers: { "Set-Cookie": s.cookie } });
});
