# PSF email: setup, evidence and remaining acceptance

> Tracked as **A1, A3, A5, D3, H7 and H19** in [STATUS.md](STATUS.md). Read [AGENTS.md](../AGENTS.md). Platform v1 is technically deployed; the dated provider setup evidence and the remaining real-flow acceptance are tracked separately.

## Current checkpoint — 28 October 2026

The27–28October production cutover retains the verified Resend sending configuration on the deployed v1 API. Owner MFA/login is confirmed. H27 now connects signed feedback and verifies its real HTTPS signature boundary. Real signup/reset/invitation/form delivery, provider-linked feedback events and monitored role inboxes remain separate acceptance items. The local expired-mail review described in OPERATIONS.md records review without resending or changing original delivery rows; it is not yet deployed. No additional live test email was sent during launch hardening.

## Provider setup checkpoint — 25 October 2026

**Sending is connected to the existing live API.** The verified Resend domain is `forumstrategic.com`, with sending region Tokyo (`ap-northeast-1`) and Resend Forge. A domain-restricted **Sending access** key named **PSF production transactional** is saved encrypted in Coolify, API runtime only. No key is in Git, build arguments, browser storage, preview environments or this guide. Temporary handoff files were removed.

The owner-approved test ran through the actual production outbox once. Gmail placed it in **Inbox**, with **SPF, DKIM and DMARC PASS**. `editor@forumstrategic.com` receives in the **PSF Editorial** Resend inbox and can reply. Its first manual reply went to Gmail **Spam**, despite all three authentication checks passing. That result was retained; no inbox filter or “Not spam” action concealed it. Authentication and a successful sample do not guarantee future placement.

Evidence: [production-email-verification-2026-10-25.json](production-email-verification-2026-10-25.json). This was an email-only configuration reload of the existing API image `5fde382`; it did **not** deploy platform v1. All421 post rows and their full-row checksum, volumes and other configuration were preserved. Both indexing and preview remain off.

## 1. Exact live DNS records

These are the records generated for this Resend Forge domain and checked against Namecheap's authoritative DNS. Do not replace them with a generic SES example.

| Type | Host | Value |
|---|---|---|
| TXT | `resend._domainkey` | Public DKIM key copied exactly from the verified Resend domain page; compare there before changing |
| CNAME | `rsend` | `rsend-apne1.forge.rmta.net` |
| CNAME | `send` | `send.forge.rmta.net` |
| TXT | `_dmarc` | `v=DMARC1; p=none;` |

Namecheap appends `.forumstrategic.com` to hosts. Existing website A records, Namecheap root MX and its single root SPF (`v=spf1 include:spf.efwd.registrar-servers.com ~all`) were retained. **Do not change root MX or add a second root SPF.** No DMARC report destination is configured; create a monitored recipient and review reports before adding `rua` or tightening enforcement.

## 2. PSF Editorial inbox

Open [PSF Editorial in Resend](https://resend.com/inboxes/editor@forumstrategic.com) using the owner's existing Resend login. Nickname: **PSF Editorial**. Reply display name: **Pakistan Strategic Forum**. No built-in inbox agent was activated.

Namecheap → Manage domain → **Domain → Redirect Email** has exactly one saved route:

| Address | Forward to |
|---|---|
| `editor@forumstrategic.com` | `7fff4e44@aianteilex.resend.app` — this inbox's provider-generated receiving destination |

A controlled incoming message and reply were observed. This uses the existing Namecheap forwarding service; receiving for the whole domain was not moved. Direct staff correspondence stays in Resend, separately from the website's Admin → Inbox records. Incoming mailbox replies do not automatically join an Admin thread.

`privacy@`, `legal@`, `corrections@`, contact and advertising identities still need routing and an assigned reader. They are **not** additional configured inboxes. The owner must decide shared versus separate staff access before private legal/privacy correspondence is grouped. Do not create a catch-all or forward to a personal inbox by assumption.

**Gmail integration:** no synchronization or automatic Gmail copy is configured. Read/reply in Resend for now. Receiving a test at Gmail is delivery verification, not mailbox synchronization. Direct mailbox retention has not been accepted as an operating policy; the website's90-day email-queue cleanup does not remove these provider threads.

## 3. API connection in Coolify

| Variable | Production value / handling |
|---|---|
| `RESEND_API_KEY` | Domain-restricted sending-only key; runtime, encrypted in Coolify; not buildtime or preview |
| `MAIL_FROM` | `Pakistan Strategic Forum <noreply@forumstrategic.com>` |
| `MAIL_REPLY_TO` | `editor@forumstrategic.com` |
| `SMTP_URL` | Unset; Resend API is used |

On the installed Coolify4.3.23, creating an environment variable normally clones it into preview; the setup deliberately saved production only and verified no preview secret. A nominal `restart_only` deployment for a Dockerfile app can fall back to building source. The25October reload therefore used the persisted app Compose file, with the existing pinned image and `--no-deps --no-build --pull never`, after bounded preflight checks. See [DEPLOYMENT.md §18](DEPLOYMENT.md#18-production-email-connection--25-october-2026). Do not use this maintenance procedure to bypass the v1 release controller.

The existing outbox sends immediately, retries with backoff for at most eight attempts and does not send messages older than24hours. Two expired pending records were observed before activation and remained unsent. The only new production row was the explicitly approved connection check. Do not flush stale verification/reset messages or send more tests without an approved recipient and purpose.

## 4. Capacity and operating choices

As checked25October2026, Resend's free offering includes **3 inboxes** and **3,000 sent/received emails per month**, shared with transactional mail; the free daily sending limit is **100**. No paid plan was bought. Recheck [official pricing](https://resend.com/pricing) and the [Inboxes product](https://resend.com/products/inboxes/) before relying on limits or adding volume. Inboxes launched22October2026: [announcement](https://resend.com/blog/announcing-inboxes).

Keep service mail and optional bulk mail governed by recipient preferences, double opt-in and unsubscribe controls. Never import an unsolicited list. Staff correspondence also consumes provider capacity. Watch real placement, bounces and complaints as traffic grows; do not promise zero Spam delivery.

## 5. Remaining acceptance before platform v1 launch

- Deploy the reviewed API through isolated HTTPS staging and protected same-tree promotion; do not put live Resend credentials in staging. Its catcher is private Mailpit.
- Verify real signup/OTP, reset/security notice, invitation, account export and source-specific public-form correspondence in their intended environment. Existing Mailpit tests and the generic production connection check do not accept all these stories.
- The v1 signed feedback connection is enabled and signature-checked under H27. Accept actual provider delivery/bounce/complaint/suppression-removal events linked to authorised outgoing messages; the ignored canary does not prove those flows.
- Configure and staff each required role mailbox, and set the four `MAIL_FORM_*_FROM` identities from real receiving addresses. Only `editor@` currently works.
- Investigate the first editorial reply's Spam placement, and test Outlook and a specifically authorised mail-tester recipient; no score is claimed yet. Do not generate synthetic password-reset accounts at an unrelated test address.
- Owner to review provider DPA, international-processing/storage details, staff access, mailbox retention and any required material-policy notice. No agreement was accepted on the owner's behalf.
- Keep open/click tracking and optional inbox agents unconfigured unless separately approved and disclosed.

## 6. Historical local implementation evidence

The dated sections below describe implementation and isolated local tests. Their statements that a provider was pending are historical; the25October checkpoint above supersedes them **only for the existing production email connection**, not the unreleased replacement's acceptance.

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

## Platform v1 delivery feedback (Q05; connection verified28October)
Configure one HTTPS Resend endpoint at `https://api.forumstrategic.com/v1/webhooks/resend`. Set its signing secret as `RESEND_WEBHOOK_SECRET` only in the API runtime. Subscribe to `email.sent`, `email.delivered`, `email.delivery_delayed`, `email.failed`, `email.bounced`, `email.complained`, `email.suppressed`, `suppression.added`, and `suppression.removed`. Leave opens/click tracking disabled. Apply additive0064 before the new API starts. Feedback remains available during public maintenance and authenticates by signature, independently of browser cookies/CSRF.

The Admin Settings → Email templates delivery panel shows accepted versus delivered outcomes without showing message bodies. Use a dedicated PSF sender/provider scope; callbacks only affect matching queue recipients or known suppression addresses. Hard bounces/complaints pause future mail, including security notices. After verifying the correct address and the recipient’s request, resolve the provider suppression; a newer signed `suppression.removed` event clears the current flag. Old/duplicate events cannot override newer state, and suppressions do not affect sign-in. A verified new address has its own status. Do not mass-retry old verification/reset messages.

Local tests use Mailpit and signed synthetic provider events. The verified sender/domain and one authenticated Gmail sample are already recorded. Remaining acceptance covers monitored role mailboxes, actual provider delivery/bounce/complaint/removal and signup/reset/invitation/public-form delivery. After explicit owner approval on28October, the nine-event webhook was created and enabled. Its signing key is encrypted in the production API runtime only, with no build, preview or shared copy. API reloadniaw5lava9mlzsj2vlyyewad finished on existing sourcefa499a86, preserving all421 full archive rows and4 accounts. The real HTTPS endpoint accepted a signed ignored connection-check envelope and rejected missing/wrong/tampered/stale/future signatures, invalid media and oversized bodies. No email was sent, and the canary was ignored before event storage. This does not accept an actual provider delivery or suppression event. Temporary handoffs were removed. See [production-email-feedback-verification-2026-10-28.json](production-email-feedback-verification-2026-10-28.json). A successful API send means accepted, not delivered. Sources: [Resend signature verification](https://resend.com/docs/webhooks/verify-webhooks-requests), [events](https://resend.com/docs/webhooks/event-types), [bounce payload](https://resend.com/docs/webhooks/emails/bounced).


## November pack — common Inbox reply identity (not deployed)

`MAIL_INBOX_REPLY_FROM` is now the explicit verified staff-reply identity. The pack requests `editors@forumstrategic.com`, distinct from the currently configured singular `editor@` inbox. Do not assume the plural receiving address exists. Configure it only after routing and assigned readers are confirmed; leaving it empty keeps staff reply actions unavailable. New staff replies use this configured address as both From and Reply-To. Per-form acknowledgement senders remain `MAIL_FORM_*_FROM`; existing delivery records are not rewritten. In local QA only, fake forumstrategic.com identities deliver into isolated Mailpit with no external SMTP.265 enquiry/SMTP regressions pass there; this does not establish production mailbox routing or inbox placement. No new external test mail is authorised by these local tests.

4November2026 unreleased monthly reads: the existing transactional outbox now supports an optional/default-off contributor monthly summary. No newsletter or analytics collection is enabled. Its registered local worker uses first-Monday08:00PKT/previous-calendar-month scheduling, bounded100-account batches, existing notification dedupe and delivery-time access/preference/visibility reconstruction. Tests deliver only to the isolated SMTP mail catcher.93 current API/worker/delivery regressions and13 qualified native checks pass; all recipients/messages are cleaned. Required additional account-policy wording/version, full-source/provider/current-source CI/staging acceptance remain open. No DNS/key/provider or production setting was changed.

4November2026 unreleased authenticator replacement: a confirmed replacement queues the mandatory mfa_replaced notice in the same transaction as key/recovery rotation, using the existing security_notice template and outbox retry/suppression. It contains no keys, codes, tokens or reset links.532 isolated optimized security regressions include one actual targeted SMTP notice, no duplicate concurrent send and exact captured-mail cleanup. Native preparation/cancellation sends no replacement notice. Exact account-policy/version approval, full native/provider/current-source CI/staging remain separate; no DNS, provider, sender or production setting changes.

4November2026 staff recovery hardening retains the existing mandatory mfa_reset message and security frame. It queues once with the fresh acting-admin proof/target reset transaction.265 real isolated API cases verify accepted local SMTP and exact cleanup; native failed-proof/cancel queues no reset message. UI copy says queued for delivery and does not promise inbox delivery. No provider/DNS/key or production change.
