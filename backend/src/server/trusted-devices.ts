import { and, eq, gt, isNull, lt, or } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { randomToken, sha256 } from "./crypto";
import { browserDescription } from "./security-notice";
import type { ConfigValue } from "./platform-config";
import type { AccountTransaction } from "./account-security";

const DAY = 86_400_000;
const production = process.env.NODE_ENV === "production";
// Always host-only, including installations with legacy shared session cookies.
export const TRUSTED_DEVICE_COOKIE = production ? "__Host-psf_trusted_device" : "psf_trusted_device";
type Identity = Pick<typeof schema.users.$inferSelect,
  "id" | "email" | "passwordHash" | "mfaEnabled" | "mfaSecret" | "mfaResetRequired" | "mfaRecoveryReceiptHash" | "statusVersion">;

/** A credential becomes unusable after an account, password, MFA or email security change. */
export function accountSecurityRevision(user: Identity) {
  return sha256(JSON.stringify([user.id, user.email, user.passwordHash, user.mfaEnabled,
    user.mfaSecret, user.mfaResetRequired, user.mfaRecoveryReceiptHash, user.statusVersion]));
}
export function trustedDeviceToken(req: Request) {
  const entries = (req.headers.get("cookie") || "").split(";").map(v => v.trim())
    .filter(v => v.slice(0, v.indexOf("=")) === TRUSTED_DEVICE_COOKIE);
  if (entries.length !== 1) return null;
  const value = entries[0].slice(TRUSTED_DEVICE_COOKIE.length + 1);
  return /^[A-Za-z0-9_-]{43}$/.test(value) ? value : null;
}
function deviceCookie(value: string, days: number) {
  return [`${TRUSTED_DEVICE_COOKIE}=${value}`, "Path=/", "HttpOnly", "SameSite=Lax",
    production ? "Secure" : "", `Max-Age=${days * 86400}`].filter(Boolean).join("; ");
}
export const clearTrustedDeviceCookie = () => deviceCookie("", 0);

/** Must be called after the password succeeds, under the account row lock. No sliding expiry. */
export async function findTrustedDevice(tx: AccountTransaction, req: Request, user: Identity, policy: ConfigValue<"security">) {
  const token = trustedDeviceToken(req);
  if (!policy.trustedDeviceDays || !token || !user.mfaEnabled || user.mfaResetRequired || user.mfaRecoveryReceiptHash) return null;
  const [device] = await tx.select().from(schema.trustedDevices).where(and(
    eq(schema.trustedDevices.userId, user.id), eq(schema.trustedDevices.tokenHash, sha256(token)),
    eq(schema.trustedDevices.securityRevision, accountSecurityRevision(user)),
    eq(schema.trustedDevices.browserFamilyHash, sha256(browserDescription(req.headers.get("user-agent")))),
    isNull(schema.trustedDevices.revokedAt), gt(schema.trustedDevices.expiresAt, new Date()),
    gt(schema.trustedDevices.createdAt, new Date(Date.now() - policy.trustedDeviceDays * DAY)),
  )).for("update").limit(1);
  if (!device) return null;
  await tx.update(schema.trustedDevices).set({ lastUsedAt: new Date() }).where(eq(schema.trustedDevices.id, device.id));
  return device;
}

/** Only fresh authenticator verification can call this; recovery codes never issue device trust. */
export async function issueTrustedDevice(tx: AccountTransaction, req: Request, user: Identity, days: 1 | 2) {
  const oldToken = trustedDeviceToken(req);
  if (oldToken) await tx.update(schema.trustedDevices).set({ revokedAt: new Date() }).where(and(
    eq(schema.trustedDevices.userId, user.id), eq(schema.trustedDevices.tokenHash, sha256(oldToken)), isNull(schema.trustedDevices.revokedAt)));
  const token = randomToken(), label = browserDescription(req.headers.get("user-agent"));
  const [device] = await tx.insert(schema.trustedDevices).values({
    userId: user.id, tokenHash: sha256(token), securityRevision: accountSecurityRevision(user),
    browserFamilyHash: sha256(label), label, expiresAt: new Date(Date.now() + days * DAY),
  }).returning({ id: schema.trustedDevices.id });
  return { id: device.id, cookie: deviceCookie(token, days) };
}

/** Also ends sessions that used this credential, so revoking a device is effective immediately. */
export async function revokeTrustedDevices(tx: AccountTransaction, userId: string, id?: string) {
  const devices = await tx.update(schema.trustedDevices).set({ revokedAt: new Date() }).where(and(
    eq(schema.trustedDevices.userId, userId), id ? eq(schema.trustedDevices.id, id) : undefined,
    isNull(schema.trustedDevices.revokedAt),
  )).returning({ id: schema.trustedDevices.id });
  for (const device of devices) await tx.update(schema.sessions).set({ revokedAt: new Date() }).where(and(
    eq(schema.sessions.userId, userId), eq(schema.sessions.trustedDeviceId, device.id), isNull(schema.sessions.revokedAt)));
  return devices.length;
}

export async function purgeDeviceCredentials() {
  // Never delete active trust; keep expired/revoked metadata for at most 30 days.
  const cutoff = new Date(Date.now() - 30 * DAY);
  const devices = await db.delete(schema.trustedDevices).where(or(
    lt(schema.trustedDevices.expiresAt, cutoff), lt(schema.trustedDevices.revokedAt, cutoff),
  )).returning({ id: schema.trustedDevices.id });
  const proofs = await db.delete(schema.reauthentications).where(lt(schema.reauthentications.expiresAt, cutoff))
    .returning({ id: schema.reauthentications.id });
  return { trustedDevices: devices.length, reauthenticationProofs: proofs.length };
}
