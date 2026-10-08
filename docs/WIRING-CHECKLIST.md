# What works and what is still static: wiring checklist

This lists every feature of the website, Portal and API, and says whether it is **live** (real backend and database), **static** (bundled files, same for everyone) or **not connected** (the screen exists but nothing happens behind it).

Use it as the work list for connecting everything to the backend. Each open item names the data source today, what to build, and how to check it is done.

Audited against the code on 8 Oct 2026. Paths are relative to the repository root.

**Status key**
- ✅ **Live:** reads and writes the API and Postgres.
- 🟡 **Partly live:** the backend exists but the screen doesn't use it, or the other way round.
- 🔴 **Static:** data comes from `frontend/src/mock/*` or hard-coded files.
- ⚪ **Not connected:** a button or flow with no backend effect.

---

## A. Accounts, sign-in and email (do these first: everything else depends on them)

| # | Feature | Status | Where | What's missing | Done when |
|---|---|---|---|---|---|
| A1 | **Email delivery** (verification, password reset, review invites, decisions) | ⚪ | `backend/src/server/mail.ts` writes rows to `email_outbox`; nothing sends them | Choose a provider (Resend, Postmark, SES or SMTP). Add a sender worker (cron route or interval) that reads unsent outbox rows, sends them, marks them sent and retries with backoff. Add `MAIL_PROVIDER_KEY` and `MAIL_FROM`. Set up SPF, DKIM and DMARC on the domain | Signing up in production delivers a verification email; the link verifies; "Forgot password" delivers a working link; the outbox has no unsent rows older than 5 minutes |
| A2 | Sign-up | ✅ | Portal `/signup` → `POST /v1/auth/signup` | Neutral response (it currently says the email already exists), CAPTCHA (Turnstile) | Signing up with an existing email gives the same message as a new one |
| A3 | Email verification | 🟡 | `/verify` page + `POST /v1/auth/verify-email` work, but depend on A1 | A1. Optionally an admin "mark as verified" button on Admin → Users → user | A new user can verify without database access |
| A4 | Sign-in, 2FA, sessions, sign-out | ✅ | Portal `/login`, Account page | Mandatory 2FA for editor and above; lockout bypass with a valid 2FA code | — |
| A5 | Forgot or reset password | 🟡 | Works, but the email is never sent (A1) | A1 | Reset works end to end in production |
| A6 | **Account on the public website** | 🟡 | `/account` just redirects to the Portal. The header shows "My account" only when the cookie is shared (`COOKIE_DOMAIN`) | Decide whether readers manage their account on the site (profile, saved items, newsletter, follows) or in the Portal. Recommended: a light `/account` page on the site using the existing `/v1/auth/*` and `/v1/me/*` endpoints | A reader never has to visit the Portal |
| A7 | Sign-in and sign-up links on the site | ✅ | Header links to `NEXT_PUBLIC_PORTAL_URL/login` | Pass `?next=` back to the page the reader came from | After signing in, the reader returns to where they were |
| A8 | Profile (name, bio, public profile) | 🟡 | `GET`/`PATCH /v1/me/profile` and the Portal Account page work. Public scholar pages don't read it (see B3) | Connect B3 | Editing a bio changes the public profile page |
| A9 | Delete my account / download my data | ⚪ | Not built (admin delete exists) | `DELETE /v1/me` (with password plus 2FA) and `GET /v1/me/export` | GDPR-style self-service works |

## B. Content that is still static (`frontend/src/mock/*`)

These pages show bundled, **fictional preview content** to every visitor. It is not labelled as such. **All of B must be connected or removed before indexing is switched on.**

| # | Feature | Status | Data source today | Build | Done when |
|---|---|---|---|---|---|
| B1 | **PSF Research** (`research.forumstrategic.com`): home, `/library`, `/papers/[slug]` (code: `frontend/src/app/research/*`) | 🔴 | `mock/research.ts` (8 papers, issues, series), via `lib/research.ts` and `lib/research-load.ts` | Tables `papers`, `paper_versions`, `issues`, `series`, `paper_files`. Publishing a *research-type* submission creates a paper (today it creates a plain article: `backend/src/server/workflow.ts` `publish`). Endpoints `GET /v1/papers`, `GET /v1/papers/:slug`, `GET /v1/issues`. Portal screens for issues and series | A paper accepted in the Portal appears in `/research/library` with its abstract, authors, citation and DOI field |
| B2 | Calls for papers: `/research/calls` | 🔴 | `CALLS` in `mock/research.ts` | `calls` table + `GET /v1/calls` + Portal editor; the submission form reads `?call=` and links the submission to the call | An editor opens a call in the Portal and it appears on the site; submissions show which call they answer |
| B3 | Scholars: `/research/scholars`, `/research/scholars/[slug]` | 🔴 | `mock/people.ts`. Real profiles return 404 | List public profiles (`profiles.isPublic`) with their published papers and articles: `GET /v1/people`, `GET /v1/people/:slug` | A contributor who makes their profile public appears there |
| B4 | PDF download on papers | ⚪ | The button is disabled (`frontend/src/app/research/papers/[slug]/page.tsx`) | Generate the PDF on publish (or accept an uploaded PDF) and store it in file storage (needs S3, R2 or a Coolify volume) | The button downloads the paper |
| B5 | **Trackers**: `/trackers`, `/trackers/[slug]` | 🔴 | `mock/trackers.ts` | Tables `trackers` and `tracker_entries` (date, text, confidence, sources). Endpoints. Portal timeline editor; publishing an entry revalidates the `trackers` tag | An editor adds a timeline entry and it appears on the tracker page |
| B6 | **OSINT reports**: `/osint`, `/osint/[slug]` | 🔴 | `mock/osint.ts` | Either an `osint` submission type in the existing workflow (preferred: it gets review) or its own table, plus a safety-review step | A reviewed OSINT report publishes from the Portal |
| B7 | **Knowledge base**: `/knowledge`, `/knowledge/[slug]` | 🔴 | `mock/knowledge.ts` | Table `entities` (org, person, system, place) + Portal editor | An editor creates an entry and it appears on the site |
| B8 | Editorial board: `/editorial-board` | 🔴 | `mock/people.ts` | Derive it from roles (editors and reviewers with public profiles), or add a `board_members` table managed by admins | The board lists real people who agreed to be shown |
| B9 | **Homepage** research and tracker blocks | 🔴 | `frontend/src/app/page.tsx` imports `mock/people`, `mock/research`, `mock/trackers` | Switch it to B1 and B5 endpoints | The homepage shows only database or archive content |
| B10 | Homepage lead stories and curation | 🟡 | `backend/src/data/homepage.ts` (hard-coded picks plus the latest articles) | `homepage_slots` table + a Portal "Homepage" screen for editors | An editor changes the lead story without a deploy |
| B11 | Menu counts and labels | 🔴 | `frontend/src/lib/nav.ts` imports mock flashpoints, research and trackers | Count from the API (`/v1/topics` already has article counts; add the others) | Counts match the database |
| B12 | Topics and sections | 🟡 | `backend/src/lib/taxonomy.ts` (code) | Admin screen + table, if editors need to change topics without a deploy | Optional |
| B13 | App preview: `/app-preview` | 🔴 | Mock data plus live articles | Marketing page only. Hide it in production (`noindex`, or remove the route) | Not public, or clearly a product page |
| B14 | Design concepts: `/concepts/*` | 🔴 | `app/concepts/data.ts` | **Delete before launch** (internal design explorations) | The route returns 404 |
| B15 | Info and legal pages: `/privacy`, `/terms`, `/editorial-policy`, `/corrections`, `/contact`, etc. | 🔴 | `frontend/src/lib/pages.ts`. `/privacy` says "Copy awaiting editorial approval" | Write the real copy (owner and legal). Optionally make them editable pages in the Portal | Real policy text; the sign-up form links to it |

## B+. Article archive (≈525 recovered PakStrategic articles)

| # | Feature | Status | Where | Build | Done when |
|---|---|---|---|---|---|
| B16 | Archive on the live server | 🟡 | Packaging, upload and import are ready and tested (`docs/ARCHIVE-IMPORT.md`); not yet run in production | Run it after the first deploy | `/v1/health` reports ~421 articles |
| B17 | **Lists, headings, galleries, embeds and tables in archive articles** | ⚪ | `backend/src/lib/content.ts` renders only paragraphs and single images; ~1,190 blocks are dropped | Extend the `Block` contract and the article renderer | Lists and headings appear on archive article pages |
| B18 | Page-chrome lines ("Admin PSF … 2 months ago") | ⚪ | 118 archive articles | Strip them in the loader | No stray byline/date paragraph at the top |
| B19 | Archive PDFs | ⚪ | Stored on the volume, not served | Serve `article.pdf` + "Download PDF" link | Each archive article offers its PDF |
| B20 | Archive bylines and topics | 🟡 | Missing or "Admin PSF" bylines show as **PSF Desk**; ~200 articles default to National affairs | Owner byline decision; review the category → topic map | Bylines approved; topics reviewed |

## C. Reader features that only half work

| # | Feature | Status | Where | Build | Done when |
|---|---|---|---|---|---|
| C1 | **Save / reading list** | 🟡 | `frontend/src/components/research/useSaved.ts` stores items in **localStorage** (this browser only). The API `GET/POST/DELETE /v1/me/saved` (kinds `paper`, `article`) already exists | When signed in, `useSaved` uses `/api/v1/me/saved` and merges local items on first sign-in; signed-out readers keep localStorage | Saving on a laptop shows up on a phone after signing in |
| C2 | **Follow** (trackers, flashpoints) | ⚪ | `frontend/src/components/FollowButton.tsx`: a local toggle only, forgotten on reload | `follows` table + `POST/DELETE /v1/me/follows` + alert delivery (email digest first, push later). Needs A1 | Following persists, and an update triggers an email |
| C3 | Newsletter sign-up | 🟡 | `NewsletterForm` → `POST /v1/newsletter` stores the email in `newsletter_subscribers` | Double opt-in confirmation email (A1); unsubscribe link; sync to the provider if one is used | A subscriber gets a confirmation and can unsubscribe |
| C4 | Report a problem (on articles) | ✅ | `ReportButton` → `POST /v1/reports` → Portal Moderation → Reports | — | — |
| C5 | Search | ✅ (basic) | `/v1/search`, text matching over articles | Postgres full-text search over articles, papers, trackers and people | — |
| C6 | Comments | — | Deliberately not built | Owner decision | — |

## D. Portal and editorial: live

| Feature | Status | Notes |
|---|---|---|
| Apply to contribute or review → moderator decides | ✅ | Portal `/apply`, Moderation → Applications |
| Submissions (draft → submit → desk review → peer review → revisions → approval → publish) | ✅ | State machine in `backend/src/server/workflow.ts` |
| Reviewer assignment, anonymous reviews, two-review rule, approver ≠ handling editor | ✅ | |
| Publish → article on the site within seconds | ✅ | Needs `REVALIDATE_SECRET` and `FRONTEND_INTERNAL_URL` set (DEPLOYMENT.md) |
| Moderation: hide or restore posts, handle reports | ✅ | |
| Admin: users, roles (rank-guarded), suspend, ban, revoke sessions, audit log | ✅ | |
| Atlas flashpoints | 🟡 | Public globe reads `/v1/atlas/flashpoints` (falls back to `mock/flashpoints.ts` only if the API is down). The Portal can **edit** a flashpoint. The API also supports **creating** one (`POST /v1/admin/flashpoints`), but the Portal has no "New flashpoint" form or related-story picker yet |
| Rich text, images and file uploads in submissions | ⚪ | Plain paragraphs only; no file storage yet |
| In-app notifications, reminders, deadlines | ⚪ | Needs a background job runner |

## E. Production prerequisites that belong to the owner

| Item | Why it matters |
|---|---|
| Git repository (private) | Coolify deploys from git (DEPLOYMENT.md §1) |
| Email provider account + DNS (SPF, DKIM, DMARC) | A1, A5, C2, C3 |
| File storage (S3, R2 or a Coolify volume) | B4, images in submissions |
| Cloudflare Turnstile keys (optional) | A2 CAPTCHA |
| Legal copy | B15 |
| Real people's consent to public profiles | B3, B8 |

---

## Suggested order

1. **Email (A1)** → unlocks verification, reset, newsletter and alerts.
2. **Remove or hide** `/concepts`, `/app-preview` and the fictional research, trackers, OSINT, knowledge and editorial-board data (B13, B14, then B1–B9 as they get connected).
3. **Research in the database (B1–B4)**: the flagship feature.
4. **Trackers (B5)**, then OSINT and knowledge (B6, B7).
5. **Synced saves and follows (C1, C2)**, then the reader account page on the site (A6).
6. Homepage curation (B10), menu counts (B11), legal pages (B15).
