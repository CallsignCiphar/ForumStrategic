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
