import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";

const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (32+ chars)");
  return s;
};

/** 256-bit URL-safe random token. */
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

const key = () => Buffer.from(hkdfSync("sha256", secret(), "psf-salt", "psf-field-encryption", 32));

/** AES-256-GCM for sensitive columns (e.g. TOTP secrets). */
export function encrypt(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64url")).join(".");
}
export function decrypt(payload: string) {
  const [iv, tag, enc] = payload.split(".").map((p) => Buffer.from(p, "base64url"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}

const signKey = () => Buffer.from(hkdfSync("sha256", secret(), "psf-salt", "psf-link-signing", 32));
/** Stateless signature for emailed links (newsletter confirm / unsubscribe). */
export const signValue = (purpose: string, value: string) =>
  createHmac("sha256", signKey()).update(`${purpose}:${value}`).digest("base64url").slice(0, 32);

/** Dedicated key and public nonce permit audited invitation copying without storing a raw token. */
export function invitationToken(id: string, nonce: string) {
  const key = Buffer.from(hkdfSync("sha256", secret(), "psf-salt", "psf-invitation-token-v1", 32));
  return createHmac("sha256", key).update(`${id}:${nonce}`).digest("base64url");
}
