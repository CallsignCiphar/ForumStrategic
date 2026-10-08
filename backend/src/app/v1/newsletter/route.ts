import type { NewsletterRequest, NewsletterResponse } from "@psf/contracts";
import { db, schema } from "@/db/client";
import { error, json, preflight } from "@/lib/http";
import { clientIp, HttpError } from "@/server/http";
import { limit } from "@/server/rate-limit";

const METHODS = "POST, OPTIONS";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function OPTIONS(req: Request) {
  return preflight(req, METHODS);
}

export async function POST(req: Request) {
  try {
    await limit(`newsletter:ip:${clientIp(req)}`, 10, 3600);
  } catch (e) {
    if (e instanceof HttpError) return error(req, 429, "rate_limited", e.message, undefined, METHODS);
  }
  let body: Partial<NewsletterRequest>;
  try {
    body = await req.json();
  } catch {
    return error(req, 400, "invalid_json", "Request body must be JSON.", undefined, METHODS);
  }
  const email = String(body.email ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return error(req, 422, "invalid_email", "Enter a valid email address.", "email", METHODS);
  }
  if (body.consent !== true) {
    return error(req, 422, "consent_required", "Consent is required to subscribe.", "consent", METHODS);
  }

  // Keep our own list (consent recorded) regardless of the email provider.
  try {
    await db.insert(schema.newsletterSubscribers).values({ email }).onConflictDoNothing();
  } catch (e) {
    console.error("[newsletter] could not store subscriber:", (e as Error).message);
    return error(req, 503, "unavailable", "Sign-up is temporarily unavailable. Please try again later.", undefined, METHODS);
  }
  const endpoint = process.env.NEWSLETTER_ENDPOINT;
  if (!endpoint) {
    // No email provider connected yet: the address is saved; confirmation emails start once one is.
    const res: NewsletterResponse = { status: "pending_confirmation", message: "You’re on the list. We’ll email you to confirm before the first briefing is sent." };
    return json(req, res, { methods: METHODS, maxAge: 0 });
  }

  try {
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.NEWSLETTER_API_KEY ? { Authorization: `Bearer ${process.env.NEWSLETTER_API_KEY}` } : {}),
      },
      body: JSON.stringify({ email, source: body.source ?? "web" }),
      signal: AbortSignal.timeout(8000),
    });
    if (!upstream.ok) return error(req, 502, "provider_error", "The newsletter service didn’t accept the request. Please try again later.", undefined, METHODS);
    const res: NewsletterResponse = { status: "pending_confirmation", message: "Almost done — check your inbox to confirm your subscription." };
    return json(req, res, { methods: METHODS, maxAge: 0 });
  } catch {
    return error(req, 504, "provider_timeout", "The newsletter service didn’t respond. Please try again later.", undefined, METHODS);
  }
}
