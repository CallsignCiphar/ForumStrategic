# Email: free, reliable, and out of the spam folder

> Tracked in [`docs/STATUS.md`](STATUS.md) as **A1, A3, A5, D3 and H7**. Update those rows when you complete a step. Read [`AGENTS.md`](../AGENTS.md) first.

PSF sends two kinds of email:

| Kind | Examples | Volume (early days) |
|---|---|---|
| **Service (transactional)** | Confirm your email, password reset, review invitations, editorial decisions, briefing confirmation | Tens per day |
| **Newsletter (bulk)** | The PSF briefing | Later, once there are subscribers |

It also needs to **receive** mail at `privacy@`, `legal@`, `editor@` and `corrections@forumstrategic.com`. Those addresses appear on the legal pages, which promise reply times, so they must reach a person.

**Already built and tested (8 Oct 2026):**
- Every email is stored in the database first, sent immediately, and retried automatically with backoff if the provider is down. Tested by stopping the mail server mid-send.
- Every message has a branded HTML version plus a plain-text version.
- Newsletter sign-up uses **double opt-in**. It sends at most one confirmation email per address per day, and the confirm/unsubscribe links are signed so they can't be forged.
- One-click unsubscribe headers (`List-Unsubscribe`, RFC 8058) are ready for the briefing. Gmail and Yahoo require them for bulk mail.
- No emails are sent until a provider key is set. In local development every email lands in Mailpit at http://localhost:8025.

---

## 1. Choose a provider (free tiers)

| Provider | Free tier* | Connects via | Best for |
|---|---|---|---|
| **Resend** ✅ recommended | ~3,000 emails/month, 100/day, 1 domain | API key (`RESEND_API_KEY`) | Service emails. Simple setup, strong deliverability, clear logs |
| Brevo | ~300 emails/day | SMTP (`SMTP_URL`) | Also usable for the newsletter later |
| Amazon SES | Not free, but ~$0.10 per 1,000 | SMTP (`SMTP_URL`) | Cheapest at scale; needs AWS account approval |

\*Free tiers change, so check the provider's pricing page.

**Recommendation:**
- Start with **Resend**. It's free at our volume, takes about 15 minutes to set up, and needs no code changes.
- When the briefing goes out to thousands of readers, move bulk sending to a newsletter service (Brevo, Buttondown or Resend's paid plan). Keep service mail separate, so a newsletter complaint never affects password-reset delivery.

---

## 2. Set up Resend (sending)

1. Create an account at resend.com using the owner's email. Turn on 2FA.
2. **Domains → Add domain** → `forumstrategic.com`, region of your choice. Resend shows 3–4 DNS records. Copy their values **exactly** from Resend; the ones below only show the shape.
3. **Add them at Namecheap:** Domain List → Manage → **Advanced DNS** → *Host Records* → Add New Record.

   | Type | Host | Value (copy from Resend) | Purpose |
   |---|---|---|---|
   | TXT | `resend._domainkey` | `p=MIGfMA0GCSq…` (long key) | **DKIM**: proves the mail really came from us |
   | MX | `send` | `feedback-smtp.<region>.amazonses.com`, priority `10` | Bounce handling for the return path |
   | TXT | `send` | `v=spf1 include:amazonses.com ~all` | **SPF** for the return path |

   Namecheap appends `.forumstrategic.com` to the host itself, so type only `resend._domainkey` and `send`. Put MX records under *Mail Settings → Custom MX* if Namecheap asks.
4. **Add DMARC.** This is required by Gmail and Yahoo, and the single biggest anti-spam signal after DKIM:

   | Type | Host | Value |
   |---|---|---|
   | TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:dmarc@forumstrategic.com; adkim=s; aspf=r` |

   Start with `p=none` (monitor only). After 2–4 weeks of clean reports, change it to `p=quarantine`, and later to `p=reject`.
5. Click **Verify** in Resend. DNS can take up to an hour; usually it's minutes. All records should turn green.
6. **API Keys → Create API key**, with **Sending access** for that domain only. Copy it once.

---

## 3. Set up receiving (free): Namecheap Email Forwarding

Namecheap → Domain List → Manage → **Advanced DNS → Mail Settings → Email Forwarding**, then **Domain → Redirect Email**. Add these forwards:

| Alias | Forward to |
|---|---|
| `privacy@forumstrategic.com` | owner's personal inbox |
| `legal@forumstrategic.com` | owner's inbox (copyright notices, legal complaints, security reports) |
| `editor@forumstrategic.com` | owner's / editor's inbox |
| `corrections@forumstrategic.com` | editor's inbox |
| `dmarc@forumstrategic.com` | owner's inbox (DMARC reports; a filter keeps them tidy) |

- **Records Namecheap adds:** turning on forwarding adds its own MX records at `@` and an SPF TXT at `@` (`v=spf1 include:spf.efwd.registrar-servers.com ~all`). **Keep exactly one SPF record at `@`.** Resend's SPF lives on `send`, so they don't conflict.
- **Proper mailboxes later:** to send *from* these addresses (not just receive), use Zoho Mail's free plan or Google Workspace. Forwarding is enough to start.

---

## 4. Connect it to PSF (Coolify)

API resource → Environment Variables (runtime), then **Restart**:

| Variable | Value |
|---|---|
| `RESEND_API_KEY` | the key from step 2.6 |
| `MAIL_FROM` | `Pakistan Strategic Forum <noreply@forumstrategic.com>` |
| `MAIL_REPLY_TO` | `editor@forumstrategic.com` |

To use Brevo or SES instead, set `SMTP_URL`, e.g. `smtps://USER:PASSWORD@smtp-relay.brevo.com:465`, and leave `RESEND_API_KEY` empty.

**How sending works once configured:**
- Each email is sent the moment it's created.
- Failures are retried every minute with growing gaps, up to 8 attempts.
- Anything older than 24 hours is not sent, because its links would have expired.

To push the queue manually, run this in the API terminal:
```bash
cd /app/backend && ./node_modules/.bin/tsx src/db/flush-email.ts
```

---

## 5. Test deliverability before launch

1. In the Portal, sign up with a **Gmail** address and an **Outlook/Hotmail** address. Both emails should arrive in the **inbox** within a minute.
2. In Gmail open the message → ⋮ → **Show original**. It must say `SPF: PASS`, `DKIM: PASS` and `DMARC: PASS`.
3. Go to https://www.mail-tester.com, copy its address, and trigger a password reset to it. Aim for **9/10 or better**.
4. Register `forumstrategic.com` in **Google Postmaster Tools** to watch spam rate and reputation.

## 6. Rules that keep us out of spam

- **Authentication:** all three of SPF, DKIM and DMARC, aligned on `forumstrategic.com`. Steps 2 and 4 cover this.
- **One stable sender:** always `noreply@forumstrategic.com` with the same display name, plus a real reply-to address.
- **Opt-in only:** the briefing uses double opt-in, never buys or imports lists, and includes one-click unsubscribe in every issue.
- **Clean content:** plain wording, no URL shorteners, no all-caps subjects, every email has a text version. The templates already do this.
- **Warm up slowly:** the first newsletter sends should go in batches of a few hundred, growing over 2–3 weeks.
- **Watch complaints:** keep spam complaints below 0.1% (Postmaster Tools), and remove addresses that hard-bounce.

## 7. What's still to build for the newsletter

Subscribers, double opt-in and unsubscribes are done. **Composing and sending a briefing issue is not built yet.**

- **Option A:** an editor screen in the Portal that sends through the same provider in throttled batches, with the unsubscribe headers already prepared in `backend/src/lib/newsletter.ts`.
- **Option B:** export confirmed subscribers to Brevo or Buttondown and send from there.

Option A keeps everything in one place. Option B is quicker to start.

## Workspace notifications (local replacement platform, 18 October2026)

Migration0030 adds per-user bell notifications and versioned optional email preferences. Account/security mail stays mandatory. Review invitations, author workflow/publication changes and editorial queues use the transactional outbox. Optional queued messages recheck account status, permissions, assignment access and preferences immediately before delivery. The five-minute worker queues digests at the08:00PKT boundary and daily feature/globe attention notices; the existing review worker handles7-day/2-day/due/overdue reminders and expired invitations. A five-day expired invitation never retains manuscript access. Notifications and outbox copies expire after90days. Local Mailpit acceptance does not prove external deliverability; production provider/DNS approval remains pending. Co-author and inbox receipt/assignment triggers are implemented and tested locally. Campaign and update-request triggers follow those modules.

### Unified public-form correspondence (local implementation, 18 October 2026)

Set each verified bare mailbox address in `MAIL_FORM_CONTACT_FROM`, `MAIL_FORM_CORRECTIONS_FROM`, `MAIL_FORM_ADVERTISE_FROM` and `MAIL_FORM_COPYRIGHT_FROM`. These are the per-source From and Reply-To identities; they must have working receiving mailboxes/forwarding. Do not assume the FRD's proposed editor/ads addresses exist. Without a source sender, the original form is retained but no acknowledgement is queued; the protected thread shows configuration required. Staff replies also require a configured provider. Public acknowledgements contain only a generic receipt and reference, never the submitted text or attachment.

Replies are recorded before delivery. Queued/failed/suppressed/sent states remain in the thread after normal90-day outbox cleanup; queued mail is never displayed as sent. Delivery rechecks the sender's account, MFA and Inbox permissions, and suppresses correspondence for messages subsequently marked as spam. A successful delivery changes an unchanged Open/New thread to Replied; intervening staff decisions remain intact. Provider confirmation followed by a process failure is reconciled by the mail worker. Internal notes are never emailed. Incoming replies to the configured mailbox require its normal mail handling; there is no inbound-provider webhook in the supplied inbox scope.

Local acceptance uses only synthetic `example.invalid` identities and Mailpit. Production Turnstile, provider, source mailboxes and external deliverability remain release gates. N28/N29 and assignment notifications are implemented; campaign/update/export notifications remain with their modules.

18October2026 verification:252 inbox checks,86 notification checks and117 production security-cookie checks pass locally. The delivery claim rejects messages after eight failed attempts and uses the database clock for due times. Real provider/domain/Turnstile acceptance remains a deployment gate.

## Platform v1 template controls (local implementation)

`/admin/settings?tab=email` requires Super Admin, current `settings.manage` and MFA. All25 Appendix B templates expose subject/body, a declared variable list, preview and own-account test delivery. Keep `{{message}}` exactly once: it contains the current decision, secure links, expiry and preferences. Body content is plain text and escaped in HTML. Missing optional variables render blank. No arbitrary template code or recipient is accepted. Changes use a version check, required reason and append-only audit. Tests use fixed sample data and only the acting administrator’s current verified email, with a5/hour limit and a delivery-time permission recheck.

Existing OTP, invite, reset/security, application, submission/publication, coauthor, review, account, form acknowledgement and digest paths consume overrides. Queued optional notifications still recheck current preferences, permissions, anonymity and review assignment before rendering. Inbox replies remain the staff-authored correspondence. The asynchronous `data_export` trigger is tracked in I06. The editor never activates a live provider or verifies DNS; production mail remains O5/Q05.

### Invitation delivery —18 October2026 local implementation
Account creation and its private invitation outbox row now commit together. A repeated request ID returns the existing account without sending a duplicate. Resending rotates the72hour single-use link and suppresses queued older invitations; revocation suppresses pending delivery and removes pending role grants. Authorised staff can copy the active link through an audited action. Recipient renewal requests create scoped bell notices for current staff who can view and manage the account; they do not automatically renew access. SMTP Mailpit QA does not prove external delivery; A1/O5 remain required.

### Account-directory correspondence —19 October2026 local implementation
Authorised staff with users.view and users.edit can review up to100 active, verified accounts ranked below them and send an individual account-related message using Workspace notice or Profile reminder. The editable subject/body is validated; sender identity and recipients are fixed by the server. A reviewed selection revision and request ID prevent stale actions or duplicate queues. The admin_message system wrapper preserves the full message; its template is additional to the25 Appendix B templates. Delivery rechecks sender rank, active status, MFA completion and current permissions, plus the recipient’s current verified address. Revoked authority or changed addresses suppress delivery. Deactivation notices use the existing account_status template. Browser/API QA uses disposable example.invalid recipients and local Mailpit; production provider activation remains O5/Q05.

- 19 October2026 — I06 account-data exports use the existing data_export template. Links carry a fragment token and also require owner sign-in. Delayed delivery checks current verified email, access and24-hour expiry. Account deletion-request updates use mandatory account notices; staff initial notice remains private bell-only. Local Mailpit acceptance pending; no production provider configured.

Platform v1 E08 (local): publication-update responses use existing optional submissions notices/outbox with current recipient preferences. New requests create a generic permission-scoped staff bell notice. No author request text or attachment is copied into staff mail. Provider activation remains a separate release gate.

## Platform v1 delivery feedback (Q05; local branch)
Configure one HTTPS Resend endpoint at `https://api.forumstrategic.com/v1/webhooks/resend`. Set its signing secret as `RESEND_WEBHOOK_SECRET` only in the API runtime. Subscribe to `email.sent`, `email.delivered`, `email.delivery_delayed`, `email.failed`, `email.bounced`, `email.complained`, `email.suppressed`, `suppression.added`, and `suppression.removed`. Leave opens/click tracking disabled. Apply additive0064 before the new API starts. Feedback remains available during public maintenance and authenticates by signature, independently of browser cookies/CSRF.

The Admin Settings → Email templates delivery panel shows accepted versus delivered outcomes without showing message bodies. Use a dedicated PSF sender/provider scope; callbacks only affect matching queue recipients or known suppression addresses. Hard bounces/complaints pause future mail, including security notices. After verifying the correct address and the recipient’s request, resolve the provider suppression; a newer signed `suppression.removed` event clears the current flag. Old/duplicate events cannot override newer state, and suppressions do not affect sign-in. A verified new address has its own status. Do not mass-retry old verification/reset messages.

Local tests use Mailpit and signed synthetic provider events. Launch still requires a real verified sender/domain, monitored reply mailboxes, registered webhook, provider test bounce/complaint/removal and a Gmail delivery with SPF/DKIM/DMARC results. A successful API send means accepted, not delivered. Sources: [Resend signature verification](https://resend.com/docs/webhooks/verify-webhooks-requests), [events](https://resend.com/docs/webhooks/event-types), [bounce payload](https://resend.com/docs/webhooks/emails/bounced).
