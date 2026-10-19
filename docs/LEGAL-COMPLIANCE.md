# Legal compliance register: every promise in our policies, and what makes it true

The public policies (`frontend/src/lib/policies.ts`, shown at `/privacy`, `/cookies`, `/terms`, `/disclaimer`, `/copyright`, `/contributor-agreement`, `/editorial-policy`, `/corrections`) make specific promises. **A promise we don't keep is a legal liability.** This register maps each one to the code or operating process that makes it true.

**Rules for anyone changing the platform** (also in `AGENTS.md`):
1. If you change what data we collect, store, share or delete — a new table column, cookie, `localStorage` key, log line with personal data, third-party service or retention period — update the matching policy text **and** this register in the same change.
2. If a promise here is ❌ or 🟡, either implement it or reword the policy until it is true. Never leave a false promise live.
3. When policy wording changes materially, bump `updated` in `policies.ts` and the versions in `backend/src/lib/legal.ts`, so acceptance records point at the right text.
4. When you finish an item, change its status here and in `docs/STATUS.md`.

**Status legend:**
- ✅ **Implemented:** true in code today. Evidence given.
- 🟡 **Partial:** true in code, but depends on a deployment setting or is incomplete.
- ❌ **Not implemented:** must be built or reworded.
- 👤 **Process:** an operating commitment that a person (the owner or editors) must carry out. Code can't make it true.

Last audited: **8 Oct 2026**, against commit history up to that date.

---

## Privacy Policy (`/privacy`)

| ID | Promise | Status | What makes it true / what's missing |
|---|---|---|---|
| P1 | No advertising, analytics trackers or third-party cookies; nothing sold. Fonts, images and scripts served from our own domains | ✅ | No third-party scripts anywhere. Fonts are self-hosted via `next/font`; images come from our own API. Check with `grep -rn "<script" frontend/src portal/src` before adding anything external |
| P2 | Passwords stored only as Argon2id hashes | ✅ | `backend/src/server/password.ts` |
| P3 | Age 16+ confirmation and acceptance of Terms/Privacy recorded with date and version | ✅ | Sign-up checkbox in `portal/src/app/(auth)/signup/page.tsx`; `users.terms_accepted_at` and `terms_version` set in `backend/src/app/v1/auth/signup/route.ts`; version in `backend/src/lib/legal.ts` |
| P4 | Profiles private unless the user makes them public | ✅ | `profiles.is_public` defaults to false; toggle on Portal → Account |
| P5 | Two-factor secrets stored encrypted | ✅ | AES-256-GCM, `backend/src/server/crypto.ts` |
| P6 | Sessions record time, IP and browser; users can review and end them | ✅ | `sessions` table; Portal → Account → Signed-in devices |
| P7 | Contributor declarations and Contributor Agreement acceptance recorded | ✅ | `submissions.declaration_accepted_at` and `declaration_version` (submit is refused without it, `backend/src/server/workflow.ts`); reviewers: `review_assignments.declaration_accepted_at` |
| P8 | Briefing sign-up needs consent plus email confirmation (double opt-in) | 🟡 | ✅ Code: `backend/src/app/v1/newsletter/*`. Reader-form refinement (9 Oct 2026) puts explicit consent before submission and associates validation with the correct control; consent requirements and transmitted fields are unchanged. Emails are only sent once `RESEND_API_KEY` or `SMTP_URL` is set in production (STATUS A1) |
| P9 | Problems can be reported without an account | ✅ | `POST /v1/reports` uses optional `getUser` |
| P10 | Research saved while signed out stays in the browser | ✅ | `localStorage` key `psf:saved-papers`, `frontend/src/components/research/useSaved.ts` |
| P11 | Staff audit trail with IP and browser, which the application cannot alter | ✅ | `audit_log`; `REVOKE UPDATE, DELETE, TRUNCATE` in `backend/src/db/migrations/0001_hardening.sql` |
| P12 | Data shared only with hosting, email delivery and backup providers | 🟡 | True in code (no other integrations). The email provider and backup storage are chosen at deployment (`docs/EMAIL-SETUP.md`, `docs/DEPLOYMENT.md` §5). **Adding any other service means updating the policy** |
| P13 | Retention: sessions deleted 30 days after expiry; tokens 7 days after expiry; rate-limit rows within a day; sent-email copies after 90 days; unconfirmed sign-ups after 30 days | ✅ | Daily job `backend/src/server/cleanup.ts`, scheduled in `backend/src/instrumentation.ts`. Logs `[retention] {...}` once a day |
| P13b | Staff “who is editing” presence records deleted within a day | ✅ | `post_presence`, purged by `runRetention()` in `backend/src/server/cleanup.ts` |
| P14 | Unsubscribed addresses kept only as a do-not-email record | ✅ | Status `unsubscribed` is kept; the retention job only deletes `pending` |
| P15 | Account deletion removes name, email and profile, plus saved items, applications, tokens, sessions and briefing subscription; editorial record and audit trail kept | ✅ | `DELETE /v1/admin/users/:id` (super admin; Portal → Admin → Users). The deletion's audit entry keeps the old email (disclosed in policy) |
| P16 | Logs size-limited and rotated; no email addresses written to logs | ✅ | Production logs omit addresses (`backend/src/server/mail.ts`). Verified 8 Oct 2026: Docker `daemon.json` and active containers use json-file max-size=10m, max-file=3; Traefik access logging off (STATUS H6) |
| P17 | Database backups kept up to 30 days, then overwritten | 🟡 | Verified 9 Oct 2026: daily local Coolify DB backups, 30-copy/30-day retention; post-import scratch restore and audit privileges passed. Weekly article/media backups have daily pruning at 29 complete days to stay within 30 days. Offsite bucket pending I4; evidence `docs/deployment-verification-2026-10-09.json`, STATUS H5 |
| P18 | Users can download their data themselves | ✅ | `GET /v1/me/export` (`backend/src/app/v1/me/export/route.ts`); Portal → Account → **Download my data**. Excludes other people's data and editor-only notes |
| P19 | Correction, deletion, objection and portability requests answered within 30 days | 👤 | `privacy@forumstrategic.com` must forward to a person (`docs/EMAIL-SETUP.md` §3). Deletion is done in Portal → Admin → Users → Delete (super admin). **Owner must check this mailbox** |
| P20 | HTTPS everywhere; HttpOnly session cookie; least-privilege DB role; staff sessions 12 h / 1 h idle; lockout after failed sign-ins | 🟡 | ✅ Code: `session.ts`, `deploy/postgres-roles.sql`, `rate-limit.ts`. HTTPS comes from Coolify/Traefik certificates at deployment. HSTS header not yet sent (STATUS F2) |
| P21 | Breach: notify affected users and authorities as the law requires | 👤 | No written incident procedure yet (STATUS F9) |
| P22 | International transfers use appropriate safeguards (e.g. standard contractual clauses) | 👤 | When signing up for the email and backup providers, accept their data processing agreement (DPA) |
| P23 | Material policy changes emailed to account holders in advance | 👤 | There is no in-app bulk email. Export account emails (super admin, SQL) and send through the email provider. A Portal tool would help (STATUS D3) |

| P24 | (Supporting P1) CMS uploads: images re-encoded with all EXIF/GPS metadata stripped; served from `api.`; no third-party embeds in articles | ✅ | `backend/src/server/media.ts`, `backend/src/lib/richtext.ts` allow-list (no iframe or embed nodes). Adding embeds needs click-to-load consent and a Cookie Policy update |

## Cookie Policy (`/cookies`)

| ID | Promise | Status | Evidence |
|---|---|---|---|
| K1 | Only one cookie, set only on sign-in: `__Secure-psf_session` (with `COOKIE_DOMAIN`) or `__Host-psf_session`; HttpOnly, Secure, SameSite=Lax; 30 days / 7 idle for readers, 12 h / 1 h for staff; removed on sign-out | ✅ | `backend/src/server/session.ts` |
| K2 | Browser storage only `psf:saved-papers` (localStorage) and `psf-portal-flash` / `psf-cms-flash` (sessionStorage) | ✅ | `grep -rn "localStorage\|sessionStorage" frontend/src portal/src`. **Any new key must be added to the policy** |
| K3 | No third-party cookies or pixels | ✅ | As P1 |

## Terms of Use (`/terms`)

| ID | Promise | Status | Evidence |
|---|---|---|---|
| T1 | Acceptance recorded at sign-up (date and version) | ✅ | As P3 |
| T2 | Moderation actions are logged | ✅ | `audit()` calls in `backend/src/app/v1/admin/**` |
| T3 | Where appropriate we tell users why action was taken | 🟡 | Account suspensions and bans email the user (`admin/users/[id]/status`). **Hiding a post does not notify its author yet** (STATUS F10) |
| T4 | Security reports to `legal@`; legal complaints acknowledged within 5 working days; 30-day informal resolution | 👤 | `legal@forumstrategic.com` forwarding (`docs/EMAIL-SETUP.md` §3) and the owner's process |
| T5 | Liability cap: greater of fees paid in 12 months or PKR 10,000 | 👤 | Legal wording. **Have Pakistani counsel confirm** the cap, governing law and venue (STATUS I3) |

## Disclaimer (`/disclaimer`)

| ID | Promise | Status | Evidence |
|---|---|---|---|
| D1 | PSF is independent and not affiliated with any government, armed force or ISPR | 👤 | **The owner must confirm this is factually true.** If any affiliation exists, the text must say so |
| D2 | Maps illustrative; Jammu & Kashmir status statement | ✅ | `/disclaimer#maps`, plus the note under the Atlas globe (`frontend/src/app/atlas/page.tsx`). Owner and counsel should confirm the wording (STATUS I3) |
| D3 | OSINT and trackers state confidence levels | 🟡 | The OSINT and tracker pages are still preview content (STATUS B5, B6). When they're built, confidence must be a required field |
| D4 | Original publication dates and attribution preserved; PDF offered where available; no links to old pakstrategic.com or web-archive addresses | ✅ | `backend/src/lib/content.ts` keeps the original text; `resolveLegacyLink` maps old links to new articles or drops them; article page shows its original date/byline and PDF link without migration or recovery banners. Editorial policy updated/versioned 2026-10-09; accepted Terms and Contributor Agreement are unchanged |

## Copyright & Takedown (`/copyright`)

| ID | Promise | Status | Evidence |
|---|---|---|---|
| C1 | Complete notices acknowledged within 5 working days | 👤 | `legal@` mailbox |
| C2 | Credible notices: material can be hidden immediately | ✅ | Portal → Moderation → Posts → Hide (`posts.moderate`) |
| C3 | Removals and restorations recorded; both parties told | 🟡 | ✅ Recorded (`audit_log`). 👤 Telling both parties is done manually by email |
| C4 | Repeat infringers suspended | 👤 | Capability ✅ (Admin → Users → Suspend/Ban); the decision is human |

## Contributor Agreement (`/contributor-agreement`)

| ID | Promise | Status | Evidence |
|---|---|---|---|
| A1 | Acceptance recorded at each submission (date and version) | ✅ | As P7 |
| A2 | Withdrawal possible until sent for final approval | ✅ | `withdraw` allowed from draft, submitted, desk_review, in_review and revisions_requested (`workflow.ts`) |
| A3 | Double-blind review; reviewers anonymous to authors | ✅ | Reviewer identities stripped from author views (`workflow.ts` views) |
| A4 | Reviewers confirm confidentiality, no AI uploads, no conflicts | ✅ | Required checkbox; `review_assignments.declaration_accepted_at` (`backend/src/app/v1/reviews/[id]/route.ts`) |
| A5 | Substantive edits agreed with the author before publication | 👤 | Editorial process. (Editors can't currently edit a manuscript body in the Portal, so changes go back through revisions) |
| A6 | Open licence for research shown on the paper | ❌ | Research papers aren't in the database yet (STATUS B1). Add a licence field when building it |

## Editorial Policy and Corrections (`/editorial-policy`, `/corrections`)

| ID | Promise | Status | Evidence |
|---|---|---|---|
| E1 | Research needs at least 2 completed reviews; final approver differs from the handling editor | ✅ | `PEER_REVIEWED` and the approver check in `workflow.ts` |
| E2 | Each piece labelled by format | ✅ | `format` field on posts and submissions |
| E3 | Archival PDF offered where one exists | ✅ | `pdfUrl`, `/media/pdf/<folder>` |
| E4 | Corrections shown as dated notes that can't be edited or removed | ✅ | `POST /v1/admin/posts/:id/corrections` (append-only; no edit or delete route); article page "Corrections and updates" box; Portal → Moderation → Posts → Correction |
| E5 | Report button on every article → moderation queue, no account needed | ✅ | `frontend/src/components/ReportButton.tsx`, `POST /v1/reports` |
| E6 | Reports acknowledged within 2 working days; decided within 7; checked by a different editor | 👤 | Editorial process. `corrections@` mailbox |
| E7 | Removals recorded with reasons; explanation published where safe | 🟡 | ✅ Recorded in audit; 👤 explanation via a correction note, decided by editors |
| E8 | Anonymous sources, verification, OSINT safety review, AI rules | 👤 | Editorial practice. Make sure editors have read the policy |

---

## Owner and counsel sign-off (before public launch)

- [ ] Pakistani counsel reviews all eight policies, especially the liability cap, governing law and venue, PECA 2016 and Official Secrets Act references, and the Jammu & Kashmir map wording.
- [ ] Owner confirms the independence statement (D1) is factually true.
- [ ] The `privacy@`, `legal@`, `corrections@` and `editor@` mailboxes forward to someone who reads them.
- [ ] Email provider and backup storage DPAs accepted (P22).
- [ ] Deployment items P16 and P17 done (log rotation, 30-day backups).

19 October2026 — Release-controller bootstrap only: CI uses the existing private GitHub repository for source/build/test logs, with no application database, account exports, production env files or live credentials. Future staging Lighthouse reports are private artifacts retained14days, with no public report-storage upload. No browser tracker, application data collection, operational provider credential or deployment is enabled here; policy versions and application code remain unchanged. Production activation still requires supported approvals and the separate platform/staging gates.

19 October2026 — Bootstrap audit follow-up: Nodemailer10.1.7 replaces the vulnerable legacy7.x dependency. SMTP transport, recipients, content, provider configuration, retention and policy versions are unchanged. CI static builds use only empty loopback public data, not the VPS. Local legacy queue delivery through real Mailpit passes with the disposable capture/outbox removed and421 archive rows unchanged. No external recipient received mail; real CI remains under verification.
