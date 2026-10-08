# PSF platform — gap analysis

> **Historical snapshot (8 Oct 2026).** The live work list is [`docs/STATUS.md`](STATUS.md); many items below have since been done. Don't update this file. Update STATUS.md instead.

Based on the code as it stands and live checks of the running system on 8 Oct 2026. The checks covered page responses, security headers, search, which pages still read mock files, and repository state.

**Owner key** — **Me:** I can build it now. **You:** needs your decision, an account or money. **Both:** I build it once you decide or provide something.

---

## 🔴 Critical — fix before anyone outside the team sees it

| # | Gap | Evidence | Risk | Fix | Owner |
|---|---|---|---|---|---|
| 1 | **No version control** | The project folder is not a git repository | One bad command or a disk failure loses everything; nothing can be reviewed or rolled back | Put the project under git, push to a private GitHub repo, protect the main branch | Both (you pick the host) |
| 2 | **Invented preview content is mixed in with real archive articles, unlabelled** | Seed people, papers, 3 Portal articles and institutions; the "Demo" labels were removed as you asked | Credibility and legal risk if it goes public — readers can't tell real from fictional | Add a `preview` flag on seeded rows, hide them automatically in production, and keep a one-command purge | Me |
| 3 | **Research section isn't connected to the workflow** | `/research/*` pages read `mock/research.ts`. A published research submission becomes a *plain article*, not a paper | The flagship academic feature is static: no real papers, issues, calls, DOIs or PDFs | Add database tables for papers, issues, calls, files and citations. Publishing a peer-reviewed submission creates a paper. Scholars come from opt-in public profiles | Me |
| 4 | **Trackers, OSINT, knowledge base and editorial board are static** | 14 page files still import `@/mock/*` | A core masterplan goal is "timelines updated as news progresses", and editors can't do it | Add a tracker/timeline editor (entries, confidence levels, sources), an OSINT report editor and an entity editor in the Portal | Me |
| 5 | **No email delivery** | Messages pile up in the `email_outbox` table | In production, verification, password reset, review invitations and decisions silently go nowhere | Connect Resend, SES or SMTP; add a worker that sends with retries; set up SPF, DKIM and DMARC on the domain | Both |
| 6 | **Legal pages are placeholders** | `/privacy` says "Copy awaiting editorial approval". The sign-up form links to it | You are collecting emails and accounts with no privacy notice. Pakistan's PECA 2016 applies, plus GDPR and UK GDPR for European readers | Privacy policy, terms, cookie notice, editorial and corrections policy, AI-use policy | You (I can draft) |
| 7 | **No tests and no CI** | No test files and no CI pipeline | Every change risks breaking sign-in, permissions or the workflow without anyone noticing | Integration tests for auth, permissions and the full workflow; a CI pipeline that runs lint, typecheck, tests and the build | Me |
| 8 | **No production infrastructure** | Everything runs on your Mac; Postgres is in local Docker | Nothing is live; there are no backups, monitoring or alerts | Deploy on your Coolify server: runbook in `docs/DEPLOYMENT.md` (Dockerfiles in `deploy/`). Still needed: Postgres backups to S3, file storage, Sentry, uptime checks | Both |

## 🟠 Security hardening (must do before launch)

| Gap | Detail | Fix |
|---|---|---|
| **IP spoofing defeats IP rate limits** | `clientIp()` trusts `X-Forwarded-For` directly (`backend/src/server/http.ts:49`). Per-account limits and lockout still protect accounts. | **Partly done:** `CLIENT_IP_HEADER` and `TRUST_PROXY` settings added. Behind Coolify's Traefik (which overwrites the header) this is safe as long as the API is never reachable directly |
| **No Content-Security-Policy or HSTS** | The website sends only Referrer-Policy, X-Frame-Options and Permissions-Policy. The Portal sends only X-Frame-Options and Referrer-Policy | Strict CSP (nonce-based) and HSTS on all three apps |
| **Account enumeration** | Sign-up answers "An account with this email already exists" | Return the same response either way and email the existing owner instead |
| **Lockout can be abused** | Anyone can lock an editor out by typing wrong passwords on purpose | Add a CAPTCHA or proof-of-work after a few failures; email the owner; let a valid 2FA code bypass the lock |
| **2FA is optional for staff** | Admins and moderators can work without it | Require 2FA for editor and above; block staff pages until it's turned on |
| **No clean-up jobs** | Expired sessions, tokens and rate-limit rows grow forever | Nightly clean-up job; alerts on suspicious patterns |
| **Backend listens on all interfaces** | The dev server binds to `*:4000` | Production: private network only, with public traffic through the website's proxy |
| **No vulnerability scanning** | — | Dependabot or Renovate, `pnpm audit` in CI, secret scanning |
| **No self-service data rights** | — | "Download my data" and "Delete my account" for users |

## 🟠 High — product completeness

### Editor CMS (today editors can only edit a post's details and moderate it)
- No way to write a standalone news piece or explainer outside the submission workflow.
- **Plain-text paragraphs only.** No headings, links, lists, images, tables, footnotes or embeds. A proper editor is needed (Tiptap or Lexical) that stores structured, sanitised content.
- **No image upload,** so Portal articles have no featured image. Their cards look empty next to archive articles.
- No editing of a published article's body, no revision history, no public correction notices, no scheduled publishing, no control over URL slugs.
- Homepage curation is hard-coded in `backend/src/data/homepage.ts` and needs an editor screen.
- Topics and sections are hard-coded in `taxonomy.ts` and need an admin screen.

### Submission and review workflow
- No file upload (Word or PDF) or figures; manuscripts are pasted text only.
- No background jobs, so no reminders for overdue reviews, no automatic escalation and no deadline tracking.
- No conflict-of-interest declaration, no reviewer matching by expertise, no limit on reviewer workload.
- **No in-app notifications or messages** between editor and author (the notification bell was removed when the Portal went live).
- The review form has no structured scoring (originality, method, clarity) and no editor-only rating of review quality.
- Missing stages: plagiarism or AI check, copy-edit and proof, author approval of the proof.
- Publishing doesn't yet create a DOI, a PDF or Google Scholar tags for the paper (see Critical #3).

### Readers
- **"Save" only stores in the browser.** The account endpoint `/v1/me/saved` exists but isn't wired up.
- Following trackers or flashpoints is decorative: no alerts are sent.
- Newsletter double opt-in isn't working (depends on email).
- Account management for readers happens in the "Portal workspace", which feels wrong for a reader. A light account page on the site itself would fit better.
- Comments and discussion: deliberately absent. Decide whether you want them; they'd need moderation.

### Atlas
- Editors can update a flashpoint but can't **add** one, link stories to it from a picker, or see its status history.
- The public page doesn't show when each flashpoint was last reviewed.
- The menu's flashpoint count comes from the bundled list, not the database.
- Globe performance on low-end Android phones is untested; it draws up to 600,000 dots when fully zoomed.

### Search
- Simple text matching over articles only. It should search papers, trackers and people too, using Postgres full-text search with ranking, date filters, typo tolerance, and Urdu once Urdu content exists.

## 🟡 Medium — growth, reach and quality

**SEO and AI discovery**
- Indexing is off by design. On launch:
  - a Google News sitemap
  - `Person` structured data for new contributors
  - share images for research, Atlas and tracker pages
  - add research and the Atlas to `llms.txt`
  - research papers indexed with full Google Scholar tags and PDF links
- **An Urdu edition** (with hreflang tags) is the biggest untapped audience.

**Performance**
- The site layout loads *every* article summary on every page to build the menu, which won't scale past a few thousand articles. Precompute the counts in the API instead.
- Lighthouse hasn't been re-run since the redesigns.

**Accessibility**
- The menu panels need proper focus handling.
- The globe needs keyboard alternatives. The panel list already provides one.
- **The film has no subtitles.** Add an SRT file and a captioned version for social media.

**Analytics**
- None today. Add privacy-friendly analytics (Plausible or Umami) and editorial dashboards: most-read, research downloads, newsletter growth.

**Scaling**
- The merged archive-plus-database view is cached per server process. Running several instances needs a shared cache (Redis) and invalidation messages between them.
- Rate limits live in Postgres; move them to Redis at scale.

**Archive data quality**
- The "Admin PSF" → "PSF Desk" byline mapping still awaits your approval.
- Image credits are missing ("original credit not recorded").
- Some articles are still listing-only and await the scraper.

**Housekeeping**
- About 1.5 GB of build caches in `*/.next`, on a Mac with about 3 GB free.

## 🔵 Platform and business (owner decisions)

- **Visual identity:** the main site theme is still undecided. Send 2–3 reference sites.
- **People:**
  - a real editorial board and reviewers (with consent for public profiles)
  - a named managing editor
  - an OSINT safety reviewer
- **Policies:** editorial standards, corrections, AI use, OSINT harm review, conflict of interest.
- **Research credibility:**
  - Crossref membership (DOIs)
  - ISSN for PSF Research
  - university partnerships for Emerging Scholars
- **Revenue:** memberships, donations, institutional research subscriptions, sponsored briefs. Decide early, because it shapes accounts and paywall design.
- **Distribution:** WhatsApp channel, X and LinkedIn automation, newsletter cadence. The film needs a professional voice-over and a 9:16 cut for Reels and Shorts.
- **Native mobile app:**
  - React Native or Expo on the same API, which already supports bearer tokens
  - push notifications (APNs and FCM) for followed flashpoints and trackers
  - offline saved papers
- **Legal entity, trademark** for the name and emblem, domain ownership.

---

## Recommended order

| Phase | What | Who | Effort |
|---|---|---|---|
| **0 — Safety net** | git and a private repo; security fixes (proxy trust, CSP/HSTS, enumeration, lockout, staff 2FA, clean-up jobs); preview-content flag; test suite and CI | Me | 1–2 days |
| **1 — Real CMS** | Rich editor with uploads; research papers, issues and calls in the database; tracker, OSINT and flashpoint editors; homepage and taxonomy screens | Me | 4–6 days |
| **2 — Go live (staging)** | Email provider, domain, hosting, managed Postgres, storage, Sentry, analytics, legal pages | Both | 1–2 days once accounts exist |
| **3 — Readers and alerts** | Synced library, follow-and-alert (email, then push), notifications in the Portal, background jobs, better search | Me | 3–4 days |
| **4 — Reach** | Urdu edition, Google News, Scholar and DOI, film voice-over and vertical cut, social automation | Both | ongoing |
| **5 — Native app** | Expo app on the same API with push notifications | Me | 1–2 weeks |
