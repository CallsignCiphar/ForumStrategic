import { and, asc, eq, gt, isNull, lt, lte, sql } from "drizzle-orm";
import type { Transporter } from "nodemailer";
import { db, schema } from "@/db/client";
import {templateFields,templateForMailKind,renderEmailTemplate,type EmailTemplateContext} from './email-templates';
import {emailSuppression} from './mail-feedback';
import {resolveInboxEmail,recordInboxDelivery,reconcileInboxDelivery} from "./inbox-mail";

/**
 * Outbound email. Every message is written to email_outbox first (an audit trail that survives
 * provider outages), then delivered right away and retried with backoff if that fails.
 *
 * Provider, chosen by environment:
 *   RESEND_API_KEY  Resend HTTP API (free tier: 3,000/month, 100/day)
 *   SMTP_URL        any SMTP relay, e.g. smtps://user:pass@smtp-relay.brevo.com:465 (Brevo free: 300/day)
 *   neither         the message is held in the private outbox until a provider is configured.
 */
const MAX_ATTEMPTS = 8;
/** Links in verification/reset mail expire; never deliver something this stale. */
const MAX_AGE_MS = 24 * 3_600_000;

const from = () => process.env.MAIL_FROM || "Pakistan Strategic Forum <noreply@forumstrategic.com>";
const replyTo = () => process.env.MAIL_REPLY_TO || undefined;
export const mailConfigured = () => !!(process.env.RESEND_API_KEY || process.env.SMTP_URL);

export async function queueEmail(to: string, kind: string, subject: string, body: string, headers?: Record<string, string>,template?:EmailTemplateContext) {
  const [row] = await db.insert(schema.emailOutbox).values({ to, kind, subject, body, headers: headers ?? null,...template?templateFields(template):{} }).returning({ id: schema.emailOutbox.id });
  await deliverQueuedEmail(row.id);
}

/** Deliver an outbox row created in a committed transaction; retry safely after outages. */
export async function deliverQueuedEmail(id: string) {
  if (!mailConfigured()) return;
  await sendOne(id).catch(() => console.warn(`[mail] ${id} deferred; delivery will retry`));
}

/** Retry anything due. Called every minute by instrumentation.ts and by `tsx src/db/flush-email.ts`. */
export async function flushOutbox(limit = 25) {
  await reconcileInboxDelivery(limit);
  if (!mailConfigured()) return { sent: 0, failed: 0 };
  const expired=await db.update(schema.emailOutbox)
    .set({ attempts: MAX_ATTEMPTS, deliveryState:"failed", lastError: "expired before delivery" })
    .where(and(isNull(schema.emailOutbox.sentAt), lt(schema.emailOutbox.attempts, MAX_ATTEMPTS), lt(schema.emailOutbox.createdAt, new Date(Date.now() - MAX_AGE_MS)))).returning({id:schema.emailOutbox.id,kind:schema.emailOutbox.kind});
  for(const row of expired)if(row.kind.startsWith("inbox_"))await recordInboxDelivery(row.id,"failed");
  const due = await db.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox)
    .where(and(isNull(schema.emailOutbox.sentAt), lt(schema.emailOutbox.attempts, MAX_ATTEMPTS), lte(schema.emailOutbox.nextAttemptAt, sql`now()`)))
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
    .where(and(eq(schema.emailOutbox.id, id), isNull(schema.emailOutbox.sentAt), lt(schema.emailOutbox.attempts, MAX_ATTEMPTS), lte(schema.emailOutbox.nextAttemptAt, sql`now()`), gt(schema.emailOutbox.createdAt, sql`now() - interval '24 hours'`)))
    .returning();
  if (!m) return false;
  try {
    const testRecipient=m.kind==="template_test"?await (await import("./email-template-settings")).resolveTemplateTestRecipient(m.recipientId):undefined;
    const current=testRecipient===null?null:m.kind==='account_data_export'?await (await import('./account-exports')).resolveExportEmail(m):m.kind==="user_admin_message"?await (await import("./user-bulk")).resolveUserMessage(m):m.recipientId&&m.notificationIds?.length?await (await import("./notifications")).resolveNotificationEmail(m.recipientId,m.notificationIds):m.kind==="inbox_reply"||m.kind==="inbox_acknowledgement"?await resolveInboxEmail(m):{to:testRecipient||m.to,subject:m.subject,body:m.body};
    const suppressed=current?await emailSuppression(current.to):null;
    if(suppressed&&current)await db.update(schema.users).set({emailSuppressedAt:suppressed.eventAt,emailDeliveryIssue:suppressed.reason}).where(eq(schema.users.email,current.to));
    if(!current||suppressed){await db.update(schema.emailOutbox).set({sentAt:new Date(),providerId:"suppressed",deliveryState:"suppressed",lastError:suppressed?"Mailbox delivery is suppressed after provider feedback.":"Current notification preferences or access prevent delivery"}).where(eq(schema.emailOutbox.id,id));if(m.kind.startsWith("inbox_"))await recordInboxDelivery(m.id,"suppressed").catch(()=>console.warn("[mail] inbox delivery state will reconcile"));return false;}
    const templateKey=m.templateKey||templateForMailKind(m.kind);
    const variables=templateKey==="security_notice"?{event:current.subject,dateTime:m.createdAt.toLocaleString("en-GB",{timeZone:"Asia/Karachi"})+" PKT",device:"Not recorded for this event",location:"Not recorded for this event",...m.templateVariables}:m.templateVariables;
    const rendered=m.notificationIds?.length?current:await renderEmailTemplate(templateKey,current.subject,current.body,variables);
    await db.update(schema.emailOutbox).set({provider:process.env.RESEND_API_KEY?"resend":"smtp"}).where(eq(schema.emailOutbox.id,id));
    const providerId = await deliver({ id: m.id, to: current.to, subject: rendered.subject, text: rendered.body, html: renderHtml(rendered.subject, rendered.body), headers: m.headers ?? undefined, fromAddress:m.fromAddress||undefined, replyToAddress:m.replyToAddress||undefined });
    await db.update(schema.emailOutbox).set({ sentAt: new Date(), providerId, deliveryState:sql`case when delivery_state='queued' then 'accepted' else delivery_state end`, lastError:sql`case when delivery_state='queued' then null else last_error end` }).where(eq(schema.emailOutbox.id, id));
    if(m.kind.startsWith("inbox_"))await recordInboxDelivery(m.id,"sent").catch(()=>console.warn("[mail] inbox delivery state will reconcile"));
    return true;
  } catch (e) {
    const attempts = m.attempts + 1;
    await db.update(schema.emailOutbox)
      .set({ attempts, deliveryState:attempts>=MAX_ATTEMPTS?"failed":"queued", lastError: deliveryFailure(e), nextAttemptAt: new Date(Date.now() + 60_000 * 2 ** attempts) })
      .where(eq(schema.emailOutbox.id, id));
    if(attempts>=MAX_ATTEMPTS&&m.kind.startsWith("inbox_"))await recordInboxDelivery(m.id,"failed");
    throw e;
  }
}

type Outgoing = { fromAddress?:string;replyToAddress?:string;id: string; to: string; subject: string; text: string; html: string; headers?: Record<string, string> };

let smtp: Transporter | null = null;
async function deliver(m: Outgoing): Promise<string> {
  if (process.env.RESEND_API_KEY) {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": m.id },
      body: JSON.stringify({ from: m.fromAddress||from(), to: [m.to], subject: m.subject, text: m.text, html: m.html, reply_to: m.replyToAddress||replyTo(), headers: m.headers, tags:[{name:"psf_outbox_id",value:m.id}] }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) { await r.body?.cancel(); throw Object.assign(new Error("Provider rejected delivery."),{code:"RESEND_"+r.status}); }
    return ((await r.json()) as { id: string }).id;
  }
  if (!smtp) {
    const nodemailer = await import("nodemailer");
    const url=new URL(process.env.SMTP_URL!);
    for(const [key,value] of Object.entries({connectionTimeout:10000,greetingTimeout:10000,socketTimeout:30000}))url.searchParams.set(key,String(value));
    smtp = nodemailer.createTransport(url.toString());
  }
  const info = await smtp.sendMail({ from: m.fromAddress||from(), to: m.to, subject: m.subject, text: m.text, html: m.html, replyTo: m.replyToAddress||replyTo(), headers: m.headers, messageId: `<${m.id}@forumstrategic.com>` });
  return info.messageId;
}

/** Provider exceptions can contain addresses, credentials or message text; store only a safe code. */
function deliveryFailure(error:unknown){const code=(error as {code?:unknown})?.code;return 'Mail delivery failed'+(typeof code==='string'&&/^[A-Z0-9_]{2,40}$/.test(code)?' ('+code+')':'')+'.';}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Plain, branded HTML twin of the text body. Simple markup and a text part both help deliverability. */
export function renderHtml(subject: string, text: string) {
  const paras = text.trim().split(/\n{2,}/).map((p) =>
    `<p style="margin:0 0 16px">${esc(p).replace(/\n/g, "<br>").replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#04411F;word-break:break-all">$1</a>')}</p>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(subject)}</title></head>
<body style="margin:0;background:#FBF9F4;font-family:Arial,Helvetica,sans-serif;color:#14171A">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FBF9F4;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:4px;overflow:hidden">
<tr><td style="background:#04411F;padding:18px 28px;color:#ffffff;font-size:15px;font-weight:bold;letter-spacing:.3px">Pakistan Strategic Forum</td></tr>
<tr><td style="padding:28px;font-size:15px;line-height:1.6">${paras}</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #E4E2DC;font-size:12px;color:#5A6169">This message was sent by Pakistan Strategic Forum. For help, use the contact page on our website.</td></tr>
</table></td></tr></table></body></html>`;
}
