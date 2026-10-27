import { and, eq, gt, isNull } from "drizzle-orm";
import { generateSecret, generateURI, verify } from "otplib";
import { db, schema } from "@/db/client";
import { slugify } from "@/lib/content";
import { decrypt, randomToken, sha256 } from "./crypto";
import { queueEmail } from "./mail";

/** TOTP check, tolerating one 30-second step of clock drift. */
export async function totpValid(encSecret: string, code: string) {
  if (!/^\d{6}$/.test(code)) return false;
  try { return (await verify({ secret: decrypt(encSecret), token: code, epochTolerance: 30 })).valid; } catch { return false; }
}
export const newTotpSecret = () => generateSecret();
export const totpUri = (email: string, secret: string) => generateURI({ issuer: "Pakistan Strategic Forum", label: email, secret });

export async function uniqueProfileSlug(name: string) {
  const base = slugify(name).slice(0, 40) || "member";
  for (let i = 0; i < 50; i++) {
    const slug = i ? `${base}-${i + 1}` : base;
    const [hit] = await db.select({ s: schema.profiles.slug }).from(schema.profiles).where(eq(schema.profiles.slug, slug)).limit(1);
    if (!hit) return slug;
  }
  return `${base}-${randomToken(4).toLowerCase()}`;
}

export async function issueToken(userId: string, kind: "verify_email" | "reset_password", ttlMs: number) {
  const token = randomToken();
  await db.insert(schema.authTokens).values({ userId, kind, tokenHash: sha256(token), expiresAt: new Date(Date.now() + ttlMs) });
  return token;
}

/** Consume a one-time token; returns the user id or null. */
export async function consumeToken(token: string, kind: "verify_email" | "reset_password") {
  const [row] = await db.update(schema.authTokens).set({ usedAt: new Date() })
    .where(and(eq(schema.authTokens.tokenHash, sha256(token)), eq(schema.authTokens.kind, kind), isNull(schema.authTokens.usedAt), gt(schema.authTokens.expiresAt, new Date())))
    .returning({ userId: schema.authTokens.userId });
  return row?.userId ?? null;
}

const PORTAL = () => (process.env.PORTAL_URL || "http://localhost:3002").replace(/\/$/, "");

export async function sendVerification(userId: string, email: string, name: string) {
  const token = await issueToken(userId, "verify_email", 48 * 3_600_000);
  await queueEmail(email, "verify_email", "Confirm your Pakistan Strategic Forum account",
    `Hello ${name},\n\nConfirm your email address to finish setting up your account:\n${PORTAL()}/verify?token=${token}\n\nThis link expires in 48 hours. If you didn’t create an account, ignore this email.`);
}
export async function sendReset(userId: string, email: string) {
  const token = await issueToken(userId, "reset_password", 3_600_000);
  await queueEmail(email, "reset_password", "Reset your Pakistan Strategic Forum password",
    `Someone asked to reset the password for this account.\n\nReset it here (valid for 1 hour):\n${(process.env.SITE_URL || "http://www.localhost:3001").replace(/\/$/, "")}/reset-password?token=${token}\n\nIf this wasn’t you, you can ignore this email — your password won’t change.`,undefined,{key:"password_reset",variables:{actionUrl:`${(process.env.SITE_URL || "http://www.localhost:3001").replace(/\/$/, "")}/reset-password?token=${token}`}});
}
