import { and, asc, eq, gt, isNull, lt, lte, sql } from "drizzle-orm";
import type { Transporter } from "nodemailer";
import { db, schema } from "@/db/client";

/**
 * Outbound email. Every message is written to email_outbox first (an audit trail that survives
 * provider outages), then delivered right away and retried with backoff if that fails.
 *
 * Provider, chosen by environment:
 *   RESEND_API_KEY  Resend HTTP API (free tier: 3,000/month, 100/day)
 *   SMTP_URL        any SMTP relay, e.g. smtps://user:pass@smtp-relay.brevo.com:465 (Brevo free: 300/day)
 *   neither         nothing is sent; in development the message is printed to the server log.
 */
const MAX_ATTEMPTS = 8;
/** Links in verification/reset mail expire; never deliver something this stale. */
const MAX_AGE_MS = 24 * 3_600_000;

const from = () => process.env.MAIL_FROM || "Pakistan Strategic Forum <noreply@forumstrategic.com>";
const replyTo = () => process.env.MAIL_REPLY_TO || undefined;
export const mailConfigured = () => !!(process.env.RESEND_API_KEY || process.env.SMTP_URL);

export async function queueEmail(to: string, kind: string, subject: string, body: string, headers?: Record<string, string>) {
  const [row] = await db.insert(schema.emailOutbox).values({ to, kind, subject, body, headers: headers ?? null }).returning({ id: schema.emailOutbox.id });
  if (!mailConfigured()) {
    if (process.env.NODE_ENV !== "production") console.info(`\n[email:${kind}] to=${to}\n${subject}\n${body}\n`);
    return;
  }
  // Deliver now so verification links arrive in seconds; a failure is retried by flushOutbox().
  // Logs carry the outbox id, never the address (Privacy Policy → logs).
  await sendOne(row.id).catch((e) => console.warn(`[mail] ${kind} ${row.id} deferred: ${(e as Error).message}`));
}

/** Retry anything due. Called every minute by instrumentation.ts and by `tsx src/db/flush-email.ts`. */
export async function flushOutbox(limit = 25) {
  if (!mailConfigured()) return { sent: 0, failed: 0 };
  await db.update(schema.emailOutbox)
    .set({ attempts: MAX_ATTEMPTS, lastError: "expired before delivery" })
    .where(and(isNull(schema.emailOutbox.sentAt), lt(schema.emailOutbox.attempts, MAX_ATTEMPTS), lt(schema.emailOutbox.createdAt, new Date(Date.now() - MAX_AGE_MS))));
  const due = await db.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox)
    .where(and(isNull(schema.emailOutbox.sentAt), lt(schema.emailOutbox.attempts, MAX_ATTEMPTS), lte(schema.emailOutbox.nextAttemptAt, new Date())))
    .orderBy(asc(schema.emailOutbox.createdAt)).limit(limit);
  let sent = 0, failed = 0;
  for (const { id } of due) {
    try { if (await sendOne(id)) sent++; } catch { failed++; }
  }
  return { sent, failed };
}

/** Claim the row with a 5-minute lease (so two workers never double-send), deliver, record the outcome. */
async function sendOne(id: string): Promise<boolean> {
  const [m] = await db.update(schema.emailOutbox)
    .set({ nextAttemptAt: sql`now() + interval '5 minutes'` })
    .where(and(eq(schema.emailOutbox.id, id), isNull(schema.emailOutbox.sentAt), lte(schema.emailOutbox.nextAttemptAt, new Date()), gt(schema.emailOutbox.createdAt, new Date(Date.now() - MAX_AGE_MS))))
    .returning();
  if (!m) return false;
  try {
    const providerId = await deliver({ id: m.id, to: m.to, subject: m.subject, text: m.body, html: renderHtml(m.subject, m.body), headers: m.headers ?? undefined });
    await db.update(schema.emailOutbox).set({ sentAt: new Date(), providerId, lastError: null }).where(eq(schema.emailOutbox.id, id));
    return true;
  } catch (e) {
    const attempts = m.attempts + 1;
    await db.update(schema.emailOutbox)
      .set({ attempts, lastError: (e as Error).message.slice(0, 500), nextAttemptAt: new Date(Date.now() + 60_000 * 2 ** attempts) })
      .where(eq(schema.emailOutbox.id, id));
    throw e;
  }
}

type Outgoing = { id: string; to: string; subject: string; text: string; html: string; headers?: Record<string, string> };

let smtp: Transporter | null = null;
async function deliver(m: Outgoing): Promise<string> {
  if (process.env.RESEND_API_KEY) {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": m.id },
      body: JSON.stringify({ from: from(), to: [m.to], subject: m.subject, text: m.text, html: m.html, reply_to: replyTo(), headers: m.headers }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 300)}`);
    return ((await r.json()) as { id: string }).id;
  }
  if (!smtp) {
    const nodemailer = await import("nodemailer");
    smtp = nodemailer.createTransport(process.env.SMTP_URL!);
  }
  const info = await smtp.sendMail({ from: from(), to: m.to, subject: m.subject, text: m.text, html: m.html, replyTo: replyTo(), headers: m.headers, messageId: `<${m.id}@forumstrategic.com>` });
  return info.messageId;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Plain, branded HTML twin of the text body. Simple markup and a text part both help deliverability. */
export function renderHtml(subject: string, text: string) {
  const paras = text.trim().split(/\n{2,}/).map((p) =>
    `<p style="margin:0 0 16px">${esc(p).replace(/\n/g, "<br>").replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#1c2c59;word-break:break-all">$1</a>')}</p>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(subject)}</title></head>
<body style="margin:0;background:#f4f2ec;font-family:Arial,Helvetica,sans-serif;color:#1f2430">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ec;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:8px;overflow:hidden">
<tr><td style="background:#1c2c59;padding:18px 28px;color:#ffffff;font-size:15px;font-weight:bold;letter-spacing:.3px">Pakistan Strategic Forum</td></tr>
<tr><td style="padding:28px;font-size:15px;line-height:1.6">${paras}</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #e8e4da;font-size:12px;color:#6b6f7a">You received this because of an action on forumstrategic.com. If that wasn’t you, you can ignore this message.</td></tr>
</table></td></tr></table></body></html>`;
}
