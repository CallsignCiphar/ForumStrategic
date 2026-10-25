/** Optional features fail closed until a current, unexpired choice exists. No visitor identifier is stored here. */
import {COOKIE_POLICY_VERSION} from "../../../shared/consent-policy";
export const CONSENT_VERSION = COOKIE_POLICY_VERSION;
export const CONSENT_COOKIE = "psf_consent";
export const CONSENT_CATEGORIES = ["analytics", "social", "video"] as const;
export type ConsentCategory = typeof CONSENT_CATEGORIES[number];
export type ConsentChoices = Record<ConsentCategory, boolean>;
export type ConsentRecord = ConsentChoices & { version: string; chosenAt: number; expiresAt: number };
export const REJECT_OPTIONAL: ConsentChoices = { analytics: false, social: false, video: false };
export const ACCEPT_OPTIONAL: ConsentChoices = { analytics: true, social: true, video: true };
const MAX_LIFE = 366 * 86400000;

export function makeConsent(choices: ConsentChoices, version = CONSENT_VERSION, now = Date.now()): ConsentRecord {
  const expiry = new Date(now), day = expiry.getUTCDate();
  expiry.setUTCDate(1); expiry.setUTCFullYear(expiry.getUTCFullYear() + 1);
  const last = new Date(Date.UTC(expiry.getUTCFullYear(), expiry.getUTCMonth() + 1, 0)).getUTCDate();
  expiry.setUTCDate(Math.min(day, last));
  return { version, chosenAt: now, expiresAt: expiry.getTime(), analytics: choices.analytics === true, social: choices.social === true, video: choices.video === true };
}

export function parseConsent(raw: string | null | undefined, version = CONSENT_VERSION, now = Date.now()): ConsentRecord | null {
  if (!raw || raw.length > 1024) return null;
  try {
    const value: unknown = JSON.parse(decodeURIComponent(raw));
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const v = value as Record<string, unknown>;
    if (Object.keys(v).sort().join(",") !== "analytics,chosenAt,expiresAt,social,version,video" || v.version !== version) return null;
    if (typeof v.chosenAt !== "number" || !Number.isSafeInteger(v.chosenAt) || v.chosenAt <= 0 || v.chosenAt > now + 300000) return null;
    if (typeof v.expiresAt !== "number" || !Number.isSafeInteger(v.expiresAt) || v.expiresAt <= now || v.expiresAt <= v.chosenAt || v.expiresAt - v.chosenAt > MAX_LIFE) return null;
    if (CONSENT_CATEGORIES.some(k => typeof v[k] !== "boolean")) return null;
    return v as ConsentRecord;
  } catch { return null; }
}

export function consentFromCookies(cookies: string, version = CONSENT_VERSION, now = Date.now()): ConsentRecord | null {
  const matches = cookies.split(";").map(s => s.trim()).filter(s => s.startsWith(CONSENT_COOKIE + "="));
  return matches.length === 1 ? parseConsent(matches[0].slice(CONSENT_COOKIE.length + 1), version, now) : null;
}
export function serializeConsent(record: ConsentRecord, secure: boolean, now = Date.now()): string {
  return `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify(record))}; Path=/; Max-Age=${Math.max(0, Math.floor((record.expiresAt - now) / 1000))}; SameSite=Lax${secure ? "; Secure" : ""}`;
}

// Set only after the current policy has been received from PSF. A missing policy denies optional work.
let browserVersion:string|null=null;
export function setBrowserConsentVersion(version:string|null){browserVersion=version;}
export function browserConsent(){if(typeof document==='undefined'||!browserVersion)return null;try{return consentFromCookies(document.cookie,browserVersion);}catch{return null;}}
