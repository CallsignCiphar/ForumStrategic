# PSF build status: the master work list

**This is the single source of truth for what is built and what isn't.** Every feature, fix, deployment step and owner decision has a stable ID (A1, B5, F2…), a status, and a "Done when" test. Other documents refer to these IDs.

**How to use it (for people and AI agents):**
- Pick work from rows marked ❌ or 🟡 (🟡 rows say what remains). Rows marked 👤 are blocked on the owner; don't guess their decision.
- When you finish something, **update its row in the same commit**: status, the "Where" evidence, and the date in the change log at the bottom. Add new rows with the next free ID in the right section; never reuse or renumber IDs.
- If your change affects personal data or a public promise, also update `docs/LEGAL-COMPLIANCE.md`.
- Only mark ✅ once the "Done when" test has actually been run.

**Status legend:**
- ✅ **Implemented:** works end to end and has been verified.
- 🟡 **Partial:** some of it exists. The "Remaining" column says what's left.
- ❌ **Not implemented.**
- 👤 **Needs the owner:** a decision, an account, money or content only the owner can provide.

Last updated: **25 Oct 2026** (release-control preparation only; application/operations rows below retain their historical legacy checkpoints. The separate platform branch records the25October live email setup).

---

## A. Accounts, sign-in and email

| ID | Item | Status | Where / evidence | Remaining | Done when |
|---|---|---|---|---|---|
| A1 | Email delivery (verification, reset, review invites, decisions, briefing confirmation) | 🟡 | Outbox, immediate send, retries, Resend or SMTP, HTML + text: `backend/src/server/mail.ts`. Tested locally with Mailpit | 👤 Resend account, DNS records and `RESEND_API_KEY` in production (`docs/EMAIL-SETUP.md`) | A production sign-up lands in a Gmail inbox with SPF, DKIM and DMARC passing |
| A2 | Sign-up with age and terms acceptance recorded | ✅ | `portal/src/app/(auth)/signup`, `users.terms_accepted_at` / `terms_version` | — | — |
| A3 | Email verification | 🟡 | `/verify` + `POST /v1/auth/verify-email` | Depends on A1. Optional: admin "mark verified" button | A new production user verifies by email |
| A4 | Sign-in, 2FA, sessions, sign-out | ✅ | Portal `/login`, Account page | (2FA enforcement for staff is F5) | — |
| A5 | Forgot / reset password | 🟡 | Works locally (tested) | Depends on A1 | Reset works in production |
| A6 | Reader account page on the main site | 🟡 | `/account` redirects to the Portal; header shows "My account" with `COOKIE_DOMAIN` | Light `/account` on www using `/v1/auth/*` and `/v1/me/*` | A reader never needs the Portal |
| A7 | Return to the original page after sign-in | ✅ | Header passes the full destination; Portal safeReturnTo retains approved www/research/portal paths and query strings. tests/ui-workflows.test.ts; Safari login → Policy brief checked (E12) | — | Allowed destinations retained; external/unsafe redirects rejected |
| A8 | Profile and public profile toggle | 🟡 | `/v1/me/profile`, Portal → Account | Public scholar pages don't read it (B3) | Editing a bio changes the public page |
| A9 | Download my data | ✅ | `GET /v1/me/export`; Portal → Account → Download my data. Tested 8 Oct 2026 | — | — |
| A10 | Account deletion | 🟡 | Super admin: Portal → Admin → Users → Delete. Removes personal data (`DELETE /v1/admin/users/:id`) | Optional self-service "Delete my account" (password + 2FA) | A user can close their own account |

## B. Content still static (bundled preview content in `frontend/src/mock/*`)

These pages contain **fictional preview content**. Since 8 Oct 2026 they are **hidden in production** by `NEXT_PUBLIC_SHOW_PREVIEW=false` (`frontend/src/lib/site.ts`, `lib/preview.ts`): main-site preview pages return 404 and their links are removed from the menus and homepage; the research layout shows an "opening soon" page with working submission links, including on `/library` (HTTP 200). Each item below is still ❌ until it is connected to the database, and only then should it be shown in production.

| ID | Item | Status | Data source today | Remaining | Done when |
|---|---|---|---|---|---|
| B1 | PSF Research (`research.forumstrategic.com`): home, library, papers | ❌ | `mock/research.ts` via `lib/research.ts`, `lib/research-load.ts`. Host routing ✅ (`frontend/src/proxy.ts`) | Tables for papers, versions, issues, series and files (including a **licence** field, LEGAL A6). Publishing a research-type submission creates a paper (today it becomes a plain article: `workflow.ts` `publish`). Endpoints `/v1/papers`, `/v1/issues`. Portal issue screens | A paper accepted in the Portal appears in the library with abstract, authors, citation and licence |
| B2 | Calls for papers | ❌ | `CALLS` in `mock/research.ts` | `calls` table, `/v1/calls`, Portal editor. `?call=` already passes into submissions | An editor opens a call and it shows on research. |
| B3 | Scholars directory and pages | ❌ | `mock/people.ts` (real profiles 404) | `/v1/people` from `profiles.is_public` with published work | A contributor who goes public appears |
| B4 | PDF for research papers | ❌ | Button disabled (`research/papers/[slug]`) | Upload or generate a PDF; file storage (👤 I4) | The button downloads the paper |
| B5 | Trackers | ❌ | `mock/trackers.ts` | `trackers` and `tracker_entries` with **required confidence and sources** (LEGAL D3), Portal timeline editor | An editor adds an entry and it appears |
| B6 | OSINT reports | ❌ | `mock/osint.ts` | `OSINT report` submission type through review plus a safety-check step; confidence required | A reviewed OSINT report publishes |
| B7 | Knowledge base | ❌ | `mock/knowledge.ts` | `entities` table + editor | An editor creates an entry |
| B8 | Editorial board | ❌ | `mock/people.ts` | From roles + public profiles, or a `board_members` table | Lists real, consenting people |
| B9 | Homepage research and tracker blocks; menu counts | ❌ | `app/page.tsx`, `lib/nav.ts` import mocks | Switch to the B1 and B5 endpoints; counts from the API | No mock imports remain in `app/page.tsx` or `lib/nav.ts` |
| B10 | Homepage curation | 🟡 | `backend/src/data/homepage.ts` (hard-coded) | `homepage_slots` + Portal screen | An editor changes the lead without a deploy |
| B11 | Topics management | 🟡 | `backend/src/lib/taxonomy.ts` (code) | Admin screen, only if needed | — |
| B12 | `/app-preview` marketing page | ✅ hidden | 404 in production (`previewOnly()`) | — | — |
| B13 | `/concepts/*` design drafts | ✅ hidden | 404 in production; delete when no longer useful | — | — |
| B14 | Policy pages | ✅ | Eight policies in `frontend/src/lib/policies.ts`; claims mapped in `docs/LEGAL-COMPLIANCE.md` | 👤 counsel review (I3) | — |
| B15 | Contact, Collaborations, Advertising, Publish-with-us pages | ✅ | Practical public copy in frontend/src/lib/pages.ts and the info-page renderer; production HTTP checks and D7 | Email-provider activation remains A1/H7 | No placeholder text left (passed) |

## C. Article archive (≈525 recovered PakStrategic folders → 421 articles)

| ID | Item | Status | Where / evidence | Remaining | Done when |
|---|---|---|---|---|---|
| C1 | Packaging, upload and import tooling | ✅ | `deploy/archive/package-archive.sh`, `deploy/archive/refresh-archive.py`, `backend/src/db/import-archive.ts`; initial import and compatibility refresh tested with the running API loader | — | — |
| C2 | Archive imported on the live server | ✅ | 9 Oct 2026: 421 full articles, original dates, recovered images/PDFs and idempotent DB registration; docs/deployment-verification-2026-10-09.json, H8 | — | Live health/list totals 421, representative article/image/PDF passed |
| C3 | Headings, lists, galleries, tables, quotes and embeds rendered | ✅ | `backend/src/lib/content.ts`, article page | — | — |
| C4 | WordPress chrome lines removed | ✅ | Loader filter | — | — |
| C5 | Archival PDFs served and linked | ✅ | `/media/pdf/<folder>` | — | — |
| C6 | Bylines ("Admin PSF" or missing → "PSF Desk") | 👤 | `backend/src/lib/site.ts` `bylineDisplay` | Owner decides the byline policy | Approved |
| C7 | Topic mapping (~200 articles default to National affairs) | 🟡 | `LEGACY_CATEGORY_MAP` in `taxonomy.ts` | Improve the map; editors re-file in the Portal | Fewer than 50 uncategorised |
| C8 | Featured images | ✅ | 9 Oct 2026: live photo fallback gives 263 of 421 archive articles a card image; the remaining 158 use the designed emblem placeholder. Verified after release d2fc97f; docs/latest-release-verification-2026-10-09.json | — | — |

## D. Reader features

| ID | Item | Status | Where / evidence | Remaining | Done when |
|---|---|---|---|---|---|
| D1 | Save / reading list synced to account | 🟡 | `useSaved.ts` (localStorage only); API `/v1/me/saved` exists | Use the API when signed in; merge on first sign-in | Saves sync across devices |
| D2 | Follow trackers and flashpoints | ❌ | `FollowButton.tsx` is a local toggle | `follows` table, endpoints, email alerts (needs A1) | Following persists and triggers alerts |
| D3 | Newsletter | 🟡 | Double opt-in, signed links, one-click unsubscribe headers, `/newsletter` status page | Composing and sending issues (Portal screen or export to a provider). Also usable for policy-change notices (LEGAL P23) | An editor sends an issue to confirmed subscribers |
| D4 | Report a problem | ✅ | `ReportButton` → `/v1/reports` → Portal | — | — |
| D5 | Search | 🟡 | `/v1/search` (simple text match, articles only) | Postgres full-text search across all content types | Ranked results across types |
| D6 | Comments | 👤 | Deliberately absent | Owner decision | — |
| D7 | Public UI and discovery audit fixes | ✅ | 9 Oct 2026: responsive navigation/cards, search View all and keyboard behavior, format reset, numbered pages, original dates/PDF tools, professional info pages, neutral Atlas empty state; docs/UI-RELEASE-2026-10-09.md | — | Safari desktop/320/375/768 and 16 public HTTP checks passed |
| D8 | Reader interaction and accessibility detail pass | ✅ | 9 Oct 2026: SearchDialog, NewsletterForm, CopyLink, article page and globals.css; docs/READER-DETAIL-2026-10-09.md. Safari phone/desktop interaction checks, outage/retry recovery, consent focus and print preview passed; all app typechecks and website build passed. | Live release tracked by H16 | Mobile/desktop reading, search and form checks passed |
| D9 | Public template spacing, touch targets and globe behavior audit | ✅ | 9 Oct 2026: persistent globe orientation, cancellable Atlas flights, list reset specificity, Research facts/review steps, responsive section headings, contrast and standalone controls; docs/DETAIL-AUDIT-2026-10-09.md and detail-audit-verification-2026-10-09.json | Live release tracked by H17 | All four typechecks, production build, numeric projection test, 15 HTTP checks and Safari desktop/phone/narrow/tablet/landscape checks pass |

## E. Portal and editorial

| ID | Item | Status | Where / evidence | Remaining | Done when |
|---|---|---|---|---|---|
| E1 | Applications → moderator decision | ✅ | Portal `/apply`, Moderation → Applications | — | — |
| E2 | Submission workflow (desk → peer review → revisions → approval → publish) | ✅ | `backend/src/server/workflow.ts` | — | — |
| E3 | Author declaration and Contributor Agreement recorded at submit | ✅ | `submissions.declaration_accepted_at`; tested 8 Oct 2026 | — | — |
| E4 | Reviewer declaration (confidentiality, no AI uploads, no conflicts) | ✅ | `review_assignments.declaration_accepted_at` | — | — |
| E5 | Publish → live on the site within seconds | ✅ | Revalidation (`REVALIDATE_SECRET`, `FRONTEND_INTERNAL_URL`) | — | — |
| E6 | Moderation: hide, restore, archive, delete; reports | ✅ | Portal → Moderation | — | — |
| E7 | Public correction notes | ✅ | Portal → Moderation → Posts → Correction; `/v1/admin/posts/:id/corrections`; article box. Tested 8 Oct 2026 | — | — |
| E8 | Admin: users, rank-guarded roles, suspend, ban, sessions, audit | ✅ | Portal → Admin | — | — |
| E9 | Atlas flashpoints | 🟡 | Public globe reads published `/v1/atlas/flashpoints` (no bundled fallback in production); Portal edits; `src/db/import-flashpoints.ts` loads 17 drafts for editors to verify | "New flashpoint" form and related-story picker (the API `POST` exists) | Editors add flashpoints without a developer |
| E10 | Rich text for **contributor submissions** (Portal) | ❌ | Submissions are still plain paragraphs (staff articles have rich text: J3) | Reuse the CMS editor and `lib/richtext.ts` in the Portal submission form | An author adds headings, links and images to a submission |
| E11 | Notifications, reminders, deadlines | ❌ | — | Job runner (`instrumentation.ts` pattern) + Portal bell | Overdue reviewers get reminders |
| E12 | Submission and sign-in usability safeguards | ✅ | 9 Oct 2026: safe return paths retain type/query, keywords editor, 250-word validation, draft retry reuses ID, explicit save guidance and leave warnings; tests/local-api-smoke.mts | — | Login → Policy brief verified in Safari; local API validation/recovery passed |

## F. Security hardening

| ID | Item | Status | Where / evidence | Remaining | Done when |
|---|---|---|---|---|---|
| F1 | Client IP handling behind a proxy | ✅ | `clientIp()` with `CLIENT_IP_HEADER` / `TRUST_PROXY`, `backend/src/server/http.ts` | — | — |
| F2 | Content-Security-Policy and HSTS headers | ❌ | Only basic headers in `next.config.ts` | Nonce-based CSP and HSTS on all three apps | securityheaders.com grade A |
| F3 | Neutral sign-up response (no account enumeration) | ❌ | Sign-up says the email exists | Same response either way; email the existing owner instead | Duplicate sign-up response is indistinguishable |
| F4 | Lockout abuse protection | ❌ | Lockout after failed attempts | Turnstile/CAPTCHA after N failures; a valid 2FA code bypasses the lock | Attacker can't lock out an editor |
| F5 | Mandatory 2FA for editor and above | ❌ | Optional today | Block staff pages until 2FA is on | A staff account without 2FA can't use staff tools |
| F6 | Daily retention / clean-up job | ✅ | `backend/src/server/cleanup.ts` via `instrumentation.ts` | — | — |
| F7 | Dependency and secret scanning | ❌ | — | Dependabot/Renovate, `pnpm audit` in CI | Alerts on vulnerable packages |
| F8 | Automated tests and CI | 🟡 | Six workflow tests and 43 local API assertions in tests/; run commands in docs/UI-RELEASE-2026-10-09.md | CI automation and broader workflow/export coverage remain | CI green on every push |
| F9 | Written incident response procedure | ❌ | — | `docs/INCIDENT-RESPONSE.md`: who, how to contain, when to notify users and authorities (LEGAL P21) | Document exists and the owner has read it |
| F10 | Notify authors when their post is hidden or removed | ❌ | Account actions email; post actions don't | Email the author (if any) with the moderation note (LEGAL T3) | Author receives the email |

## G. Legal and compliance

See `docs/LEGAL-COMPLIANCE.md` for every promise and its evidence. Open items from it are tracked here as F9, F10, D3, H5, H6, I3 and I5.

## J. CMS (`cms/`, plan in `docs/CMS-PLAN.md`)

| ID | Item | Status | Where / evidence | Remaining | Done when |
|---|---|---|---|---|---|
| J1 | CMS app, login, staff-only gate (`cms.access`) | ✅ | `cms/`, port 3003; permissions in `backend/src/server/permissions.ts` | — | — |
| J2 | Article list with status, source and search filters | ✅ | cms/src/app/(app)/articles, GET /v1/cms/posts; filtered totals and paging verified locally and live (J23) | — | Paging, filtering and stable counts passed |
| J3 | Rich editor (headings, marks, links, lists, quotes, dividers, tables, library images) | ✅ | `cms/src/components/editor/RichEditor.tsx`; server allow-list `backend/src/lib/richtext.ts` (tested: iframe and `javascript:` rejected) | — | — |
| J4 | Autosave with version check (no silent overwrites) | ✅ | `PATCH /v1/cms/posts/:id` → 409 on a stale version (tested) | — | — |
| J5 | Draft/live separation (autosave never changes the public page) | ✅ | `posts.live` snapshot; tested 8 Oct 2026 | — | — |
| J6 | Publish checks (headline, summary ≥ 40, section, body, alt text) | ✅ | `publishProblems()` in `backend/src/server/cms.ts` | — | — |
| J7 | Publish, schedule, unpublish | ✅ | `/publish`, `/unpublish`; one-minute scheduler in `instrumentation.ts` | — | — |
| J8 | Revisions and restore | ✅ | `post_revisions`; on publish, restore, and every 10 minutes | Visual diff between revisions | — |
| J9 | Media library (upload, metadata, alt/caption/credit, delete-if-unused, picker) | ✅ | `backend/src/server/media.ts` (EXIF/GPS stripped, SVG refused, tested); `cms/src/app/(app)/media` | Image focal point and crops | — |
| J10 | SEO title and description, featured image, web address | ✅ | Editor sidebar; site metadata uses the SEO fields | Social-card image override | — |
| J11 | Archive articles: metadata, image, SEO and corrections editable; body read-only (Editorial Policy) | ✅ | `bodyEditable` flag | — | — |
| J12 | Deployment (Dockerfile, env, DNS, media volume) | ✅ | 9 Oct 2026: cms.forumstrategic.com HTTPS and healthy container; Portal cookie, staff gate, private draft save and media upload/read/edit/delete verified (H4/H11) | — | Live CMS smoke checks passed |
| J13 | Research workspace (papers, issues, calls, scholars, PDFs, licence/DOI) | ❌ | — | CMS-PLAN phase 2 (replaces B1–B4) | Research site reads only the API |
| J14 | Trackers editor (timeline, confidence, sources) | ❌ | — | Phase 3 (replaces B5) | — |
| J15 | **PSF OSINT Bureau** (OSINT reports with methods, confidence and safety review) and knowledge base | ❌ | Owner wants a dedicated "PSF OSINT Bureau" section (8 Oct 2026) | Phase 3 (B6, B7): own landing page, report type with required methods, sources, confidence and safety sign-off | A reviewed OSINT report publishes under the Bureau |
| J16 | Atlas in the CMS (create flashpoints, link stories) | ❌ | Portal edits only (E9) | Phase 3 | — |
| J17 | Homepage curation | ❌ | — | Phase 4 (B10) | — |
| J18 | Topics and menu management | ❌ | — | Phase 4 (B9, B11) | — |
| J19 | Newsletter composer and sender | ❌ | — | Phase 5 (D3) | — |
| J20 | Editing presence and soft lock | ✅ | Heartbeat `POST /v1/cms/posts/:id/presence` every 15 s; later arrivals open read-only with a banner naming who's editing, plus "Edit anyway"; article list shows "✎ name" (tested with two editors 8 Oct 2026) | — | — |
| J22 | Comments on drafts, assignments, real-time co-editing | ❌ | — | Phase 6 | — |
| J21 | Edit the body of pipeline-published (Portal) articles in the CMS | ❌ | Body is read-only (`body_html`) | Convert `body_html` to an editor document on first edit | — |
| J23 | CMS paging and save-before-publish safeguards | ✅ | 9 Oct 2026: article/media totals and paging, queued saves reject on failure, retain conflicts, draft download, local-time scheduling and responsive staff layouts; tests/ui-workflows.test.ts | — | Six workflow tests and 43 API assertions passed; all app builds/typechecks pass |

## H. Deployment and operations (`docs/DEPLOYMENT.md`)

| ID | Item | Status | Remaining | Done when |
|---|---|---|---|---|
| H1 | Git repository | ✅ | 9 Oct 2026: private yaseenayub97/ForumStrategic/main pulled successfully by Coolify using its dedicated PSF GitHub read-only deploy key. All four successful deployment IDs/source commits are in docs/deployment-verification-2026-10-09.json. | Coolify pulled the private repository (passed) |
| H2 | DNS at Namecheap (`@`, www, research, portal, api, cms) | ✅ | Verified 8 Oct 2026: all six A records resolve to `103.73.102.158` on both Namecheap authoritative nameservers, Cloudflare `1.1.1.1` and Google `8.8.8.8`. Evidence: `docs/dns-verification-2026-10-08.json`; deployment settings in `docs/DEPLOYMENT.md` §2 | All resolve to the VPS (passed) |
| H3 | Postgres in Coolify with roles | ✅ | 9 Oct 2026: PostgreSQL 17 resource gjdyw0mjswzgn2ddrx7rynw2 is healthy/private; external 5432 probe fails. psf_owner owns all 21 public tables; psf_app password authentication passed. Eight migrations applied, citext/pg_trgm installed, app schema CREATE and audit UPDATE/DELETE/TRUNCATE denied. | Production app connection, migration and privilege checks passed |
| H4 | API, Portal, CMS and website deployed in order (API volumes `psf-articles` and `psf-media`) | ✅ | 9 Oct 2026: initial Postgres→API→Portal/CMS→website deployment passed. Current API/Portal/CMS run 5fde382; website runs 5aadc24 (H17). All five resources healthy; Postgres private, named volumes preserved and API connects as psf_app. Initial CMS checks: deployment-verification-2026-10-09.json; current website receipt: globe-spacing-verification-2026-10-09.json. | All app health checks green |
| H5 | Database backups: daily, keep 30, restore tested | 🟡 | 9 Oct 2026: daily local Coolify DB backups at 02:00 UTC, 30 copies/30 days. Post-import snapshot kvc0mfy8ibihyswyikgtqzaf (159,217 bytes) restored into scratch: 421 archives/17 flashpoints/1 user/11 audit rows match; append-only audit and denied schema CREATE preserved; scratch removed. Weekly local article+media backup also verified, with daily pruning to enforce the 30-day bound. Offsite bucket pending owner I4. Restore procedure: deploy/postgres-restore-grants.sql, DEPLOYMENT §5. | Scratch restore passed; offsite storage still pending |
| H6 | Docker log rotation on the VPS | ✅ | 8 Oct 2026: existing /etc/docker/daemon.json has json-file logging, max-size=10m and max-file=3. Verified on running coolify-proxy; Traefik access logging is off. No global Docker restart required. | Required rotation configured and active |
| H7 | Email provider live | 👤 | Owner confirmed no email provider is configured. No Resend/SMTP key supplied; verification/reset/newsletter emails cannot be delivered. Follow docs/EMAIL-SETUP.md (A1). | mail-tester score ≥ 9 and production delivery verified |
| H8 | Archive imported | ✅ | 9 Oct 2026: checksum-verified 525-folder bundle imported as 421 unique full-text articles, preserving 2020-06-10–2024-05-30 dates. Rerun: 0 new / 421 existing. Health and article-list totals 421. Live page body/date, recovered image and PDF, search and refreshed homepage verified. Missing source assets/bylines remain C6–C8. Latest recovered JSON/images/PDFs refreshed with unchanged DB rows and 421 live URLs (H12). Evidence: docs/deployment-verification-2026-10-09.json. | 421 archive rows/full articles and representative page assets verified |
| H8b | Atlas flashpoints loaded and verified | 🟡 | 9 Oct 2026: import-flashpoints.ts loaded 17 unpublished drafts, rerun added 0. DB: 17 drafts/0 published; public Atlas returns 0. Editors must fact-check/review before publishing; no drafts automatically published. | Imported idempotently; editorial review/publication pending |
| H9 | Indexing switched on | ❌ | Intentionally OFF per owner. Verified build/runtime ALLOW_INDEXING=false and NEXT_PUBLIC_SHOW_PREVIEW=false, robots Disallow: / on both public hosts, noindex headers and hidden preview routes. Do not enable without owner authorization and launch prerequisites. | Owner approves indexing after launch prerequisites |
| H10 | Uptime monitoring | ❌ | App health checks enabled and VPS workloads healthy, but no owner alert destination/provider supplied or tested. Configure uptime alerts for API health and website per DEPLOYMENT §8; an alert must reach the owner. | Alerts reach the owner |
| H11 | Post-deploy checklist run | 🟡 | 9 Oct 2026: 48 public checks passed; Portal shared-cookie auth, CMS draft/media flow, CSRF and anonymous denial, TLS/redirects/search/assets, private DB and scratch restore verified. Safari homepage/article/search/Research inspected; all app typechecks and CMS build passed. Remaining: owner password change/2FA and full multi-editor submit→review→publish→hide/restore workflow; email/alerts/offsite are separately pending. Evidence: docs/deployment-verification-2026-10-09.json. | Technical smoke checks passed; owner and complete workflow checks pending |
| H12 | Refresh recovered archive images and PDFs without replacing editorial records | ✅ | 9 Oct 2026: checksum-verified compatibility bundle refreshed all 417 primary JSON/PDF records while retaining 108 capture folders for existing URLs. Live loader: 421/421 full articles; card images 175→186. 17 newly available image placements in 11 live URLs, 19 article responses (including every changed legacy slug), 3 PDF checks and 2 public pages passed. Import added 0 rows; complete posts-table checksum unchanged. All services healthy; indexing/preview remain false. File backup and posts.old/catalog.old retained. Evidence: docs/archive-refresh-verification-2026-10-09.json; deploy/archive/refresh-archive.py. | All existing slugs/dates/post rows preserved; recovered assets and website revalidation verified |
| H13 | Deploy latest pushed application release | ✅ | 9 Oct 2026: API→Portal→CMS→website rebuilt from pinned GitHub commit d2fc97f; all four image tags and five healthy resources verified. All 421 full articles, original dates, complete posts-table checksum and both named volumes preserved. 11 public HTTP, 20 recovered asset/PDF and 6 auth/security checks passed. Desktop/375 px layouts, aligned Topics headings, rotating globe and Research navigation/launch guard checked. Indexing/preview remain false; auto-deploy remains disabled. Evidence: docs/latest-release-verification-2026-10-09.json; DEPLOYMENT §13. | All four images run d2fc97f, services healthy, design changes and recovered assets verified |
| H14 | Deploy verified UI and workflow release | ✅ | 9 Oct 2026: API/Portal/CMS run 5fde382; website runs 04d37f4 (anchor compatibility only). Five healthy services; 421 published articles and full posts checksum unchanged; volumes preserved. All app builds/typechecks, six workflow tests, 43 local API assertions, 48 live public and 12 additional checks plus 20 asset hashes passed. Evidence: docs/ui-release-verification-2026-10-09.json; DEPLOYMENT §14. | All apps healthy with equivalent current source; original content and disabled launch flags verified |
| H15 | Deploy thumb-reachable mobile menu refinement | ✅ | 9 Oct 2026: website source 5e7f345, Coolify hfqvncqalikxqyjl0u5ixfto finished/healthy. Bottom 48 px Subscribe/Close, safe-area padding, separate scrolling, 44 px secondary links and matching tablet breakpoint. Safari phone/landscape/tablet/desktop checks, all app typechecks and website build passed. 48 live checks and 14 script/style requests passed. Five healthy services, all posts unchanged, launch flags false. Evidence: docs/mobile-menu-verification-2026-10-09.json; DEPLOYMENT §15. | Layout, actions, release health and content-preservation checks passed |
| H16 | Deploy reader interaction refinement | ✅ | 9 Oct 2026: website 8357b7d, Coolify junxixeguqs3larkhgv6zmhl finished/healthy. All app typechecks and website build pass. Safari local/live interaction checks, 48 live route/security checks and 14 static asset requests passed. Five healthy services, all 421 posts and named volumes unchanged, 13 other workloads unaffected. Evidence: docs/reader-detail-verification-2026-10-09.json; DEPLOYMENT §16. | Website healthy; original data and disabled indexing/preview flags verified |
| H17 | Deploy broader public design and globe detail fixes | ✅ | 9 Oct 2026: website 5aadc24, Coolify rive0spr22yaorlnpbmabzzv finished/healthy. All app typechecks, final production build, projection regression, 15 local and 54 live checks plus 14 static assets passed. Safari final 320 px homepage, mobile Research/Atlas/article and desktop verified. Five services healthy; all 421 posts, both volumes and 13 other workloads unchanged; launch flags false. Evidence: docs/globe-spacing-verification-2026-10-09.json; DEPLOYMENT §17. | Running image, responsive correction and preservation checks passed |
| H18 | Protected CI/release-controller bootstrap | 🟡 | 19 Oct2026: code checkpoint4ba7be3 passes both push39279852313 and PR39279858181, all six jobs including required checks and four Docker builds. Eight controller tests, four local builds/types, high audit and real captured SMTP compatibility also pass. Current mail security dependency and isolated compile fixture are covered. Draft PR2 targets main; neither automatic-release flag is enabled. 23October: Next16.4.1 in all four apps and the existing-platform targeted esbuild override remove all known registry advisories. Four local builds/types,6 workflow units and8 controller controls pass; current remote CI is pending. Evidence: docs/release-controller-bootstrap-verification.json, docs/release-controller-security-verification.json and RELEASE-CONTROLLER.md.  25Oct: patched Zod4.6.5→4.6.6 for GHSA-mrhx-c7xc-m3w5 without weakening the high-audit gate. Frozen install, zero-advisory audit, four app types,8 controller/6 workflow tests and source-boundary scan pass. Fresh remote CI remains required; `release-controller-zod-verification-2026-10-25.json`.  25Oct owner-approved solo GitHub policy now applies; H20 records verified settings. PR1/PR2 are ready, owner sign-off recorded, with no independent-review claim. | Owner-authorised bootstrap/staging merges, supported production approval, isolated staging/providers/operations and safe cutover remain |
| H20 | Owner-approved solo-maintainer GitHub review policy | ✅ | 25 Oct: owner authorised review count 1→0 and latest-push approval true→false on main/staging. Full before/after comparisons verify only these two fields changed; PR protection, strict CI, admin enforcement, resolved discussions and force-push/deletion blocks preserved. `solo-maintainer-verification-2026-10-25.json`. | Both live settings and unchanged protections verified. Staging/production acceptance remain separate; automatic releases and indexing stay off. |

## I. Owner decisions and inputs

| ID | Item | Status | Unblocks |
|---|---|---|---|
| I1 | Main visual theme (2–3 reference sites) | 👤 | Redesign |
| I2 | Archive byline policy | 👤 | C6 |
| I3 | Counsel review of the eight policies (liability cap, law and venue, Jammu & Kashmir wording) | 👤 | Launch, H9 |
| I4 | File storage bucket (R2 / Backblaze / S3) | 👤 | B4, E10, backups |
| I5 | Confirm the independence statement is true; set up the mailboxes (privacy, legal, corrections, editor) | 👤 | LEGAL D1, P19, T4, C1, E6 |
| I6 | Real editorial board and reviewers with consent | 👤 | B3, B8 |
| I7 | Revenue model (memberships, donations, sponsorship) | 👤 | Accounts and paywall design |

---

## Change log

- **25 October2026 — H20:** applied the explicitly authorised solo-maintainer GitHub review policy to main/staging. Exactly two fields changed per branch; PRs, strict CI, administrator enforcement, resolved conversations and force-push/deletion blocks remain. Recorded owner sign-off is not an independent approving review. Release guides reconciled; no merge, automation activation, VPS/data or indexing change is claimed by this checkpoint.

- **25October2026 — H18:** targeted Zod4.6.6 patch resolves the newly observed resource-exhaustion audit failure. Four app types, frozen install,14 existing regression tests and zero-advisory audit pass. No redesign source, deployment credential, automatic-release flag, merge or VPS change; required remote CI and independent review remain.

| Date | Change |
|---|---|
| 2026-10-09 | Polish after first deploy: Topics menu columns align (single-line headings); logo always returns to www (also from research.); menu/footer links absolute on the research host (no cross-host prefetch errors); larger rotating canvas globe on the homepage, zero-safe Atlas copy; richer research launch page (formats, review steps, areas, live PSF analysis); photo fallback + designed placeholders; aligned Defence cards; smooth scrolling |
| 2026-10-08 | CMS editing presence and soft lock (J20) |
| 2026-10-08 | Launch prep: launch-mode switch hides preview sections; archive loader strips old pakstrategic.com and web-archive URLs (0 left in 425 articles) and WordPress boilerplate; UI fixes (search fields, paper Copy link, newsletter buttons); auth, verification, reset and role-escalation flows re-tested |
| 2026-10-08 | CMS phase 1 built (J1–J11): separate `cms/` app, rich editor, media library, draft/live snapshots, scheduling, revisions, SEO |
| 2026-10-08 | Tracker created from the wiring checklist. Done: email system (code), policies rewritten (8 pages), terms, declaration and reviewer records, data export, correction notes, account-deletion clean-up, archive rendering and PDFs, research host, retention job |
| 2026-10-08 | DNS preparation completed (H2): Namecheap parking disabled; all six A records at `103.73.102.158` verified on both authoritative nameservers and Cloudflare/Google public DNS. Evidence: `docs/dns-verification-2026-10-08.json`. No email provider is configured; its verification records remain pending. |
| 2026-10-08 | PSF deployment started: private GitHub source prepared (H1); existing Docker log rotation and disabled Traefik access logs verified (H6). Indexing and preview remain disabled. |
| 2026-10-08 | H3 verified: isolated private Postgres 17 is healthy, production roles/extensions created, and psf_app password authentication succeeds. API configuration started (H4). |
| 2026-10-08 | H1 passed: Coolify pulled the private PSF repository using its dedicated read-only deploy key. First API build queued with both required named volumes (H4). |
| 2026-10-09 | Deployment correction: Coolify 4.3.23 overrides Dockerfile HTTP health checks with curl/wget. Keep checks enabled and use Node fetch commands instead; API build and production migrations had already passed. |
| 2026-10-09 | Added shared Node health-check script to all production images because Coolify's HTTP check requires curl/wget and its command validator rejects inline JavaScript. Deployment stays sequential, with indexing and preview disabled. |
| 2026-10-09 | Corrected API release is live with valid HTTPS and a passing Node health check. Daily local database backup schedule enabled with 30-day/30-copy retention; offsite bucket remains pending. |
| 2026-10-09 | Deployment packaging fix: anchored the runtime-upload ignore rule to /media/ so existing CMS media pages/components and API upload routes ship in Git. Local CMS production build passed. Portal login, shared cookie attributes, logout and API security checks passed. |
| 2026-10-09 | CMS is live with valid HTTPS and noindex headers after the media packaging fix. Website deployment follows, with indexing and preview both disabled. First local database backup succeeded. |
| 2026-10-09 | H4 completed: all apps healthy in the requested deployment order; CMS shared sign-in, draft saving and persistent image upload verified with temporary data removed. Both production flags remain false. Archive and draft-flashpoint imports started next. |
| 2026-10-09 | H8 completed: 421 unique full-text archive articles imported with original publication dates and recovered assets; rerun was a no-op and public health confirms 421/421. H8b: 17 draft flashpoints imported idempotently; none published. |
| 2026-10-09 | Final deployment verification recorded: H1–H4/H6/H8 and C2/J12 passed; 421 archive articles and 17 draft flashpoints imported idempotently. H5 local backups and scratch restore passed, with explicit restore grants because Coolify omits ACL/owner data; offsite pending. H9 indexing/preview remain false. H7/H10 and owner/full-workflow H11 steps remain visible. All four app typechecks, CMS build and 48 public checks passed; no credentials in the verification receipt. |
| 2026-10-09 | Versioned the combined-volume backup script and added daily pruning: weekly-only pruning could exceed the 30-day retention policy. Prune at 29 complete days daily, and retain only PSF script-owned backup filenames. New capture and expired-file removal verified. |
| 2026-10-09 | H12 completed: refreshed the live recovery archive with reviewed JSON/images/PDFs, keeping all 421 article URLs/dates and existing editorial rows. Added a compatibility packager because source deduplication removes 108 capture folders and nine old slugs from the primary tree. Live card images increased from 175 to 186; 17 new placements in 11 URLs verified. Three legacy variant images with failed recorded checksums were excluded. Import added zero rows; full posts checksum unchanged; backup/rollback files retained and indexing remains off. |
| 2026-10-09 | H13 completed: deployed pushed application release d2fc97f to API, Portal, CMS and website in order. Docker builds and health checks passed; 421 article rows/content/dates and persistent volumes preserved, with 263 live card images. Recovered image/PDF hashes, auth denial, desktop/phone layouts, menu alignment, rotating globe and Research links/launch guard verified. All 13 other pre-existing workloads remained running and healthy where previously healthy. Indexing/preview and auto-deploy remain off; no imports or seeds were rerun. Current verification receipt and DEPLOYMENT §13 recorded. |
| 2026-10-09 | UI audit fixes: professional public copy without recovery notices, responsive navigation and reading layouts, corrected search/filter/pagination behavior, CMS paging and save safeguards, and Portal submission/return-path fixes. Original publication metadata preserved. Verification and remaining roadmap scope recorded in docs/UI-RELEASE-2026-10-09.md; H14 preflight complete with indexing/preview off. |
| 2026-10-09 | H14 compatibility follow-up before website deployment: preserve existing article heading anchors, adding suffixes only for duplicate headings. Website build/typecheck rerun; API/Portal/CMS source is unchanged from 5fde382. |
| 2026-10-09 | H14 completed: all PSF services healthy, production public/staff/asset checks passed and all 421 posts unchanged; release receipt added. H15 follows the owner’s mobile-menu feedback with bottom actions and independent navigation scrolling. |
| 2026-10-09 | H15 completed: website-only mobile menu refinement deployed from 5e7f345; Safari live Subscribe/Close layout verified. Indexing and previews stay disabled, 421 posts and both volumes unchanged, and 13 other VPS workloads unaffected. Reconciled A7/B15/F8/J2 with the already verified release; CI remains pending. |
| 2026-10-09 | D8 verified locally: mobile article contents before the story, search query/keyboard/retry improvements, bottom search actions, correct newsletter consent validation/order, copy recovery and print styles. Existing consent payload and editorial content preserved. H16 deployment pending. |
| 2026-10-09 | H16 completed: reader refinements deployed from 8357b7d; live phone search/keyboard scrolling/bottom Close and newsletter validation verified. Original articles, storage, other VPS workloads and disabled launch flags preserved. |
| 2026-10-09 | D9 completed: wider public-template audit fixes globe pause/reset and cancelled flights, section/divider padding, Research circles, touch targets, contrast, narrow-screen heading overflow, reduced-motion handling and unnecessary globe work. All app typechecks, website build, projection test and local/browser checks passed; H17 release pending. |
| 2026-10-09 | H17 live verification caught a production-content-only 320 px Defence grid overflow after the first healthy release. Corrected implicit/minimum tracks and long-title wrapping before final sign-off; no articles or server settings changed. |
| 2026-10-09 | H17 completed: wider design/globe release is live from 5aadc24. Server font-resolver failure recovered on retry; production-content grid follow-up deployed and final 320 px overflow is zero. Original posts, named volumes, other workloads and disabled indexing/preview preserved. Private browser evidence and credential-free release receipt recorded. |
| 2026-10-19 | H18 preparation: release controls and CI isolated from unfinished platform replacement. Eight local release-control tests and script syntax pass; no application/schema/archive/env/VPS change. Both automation flags remain off. Actual PR CI and independent review are pending. |
| 2026-10-19 | H18/F7 actual CI found four high Nodemailer advisories and a legacy static build requiring an API. Pinning the already-used replacement version10.1.7 and providing empty loopback-only public build data, without production access. The audit/build failures are not waived; renewed validation is pending. |
| 2026-10-19 | H18/F7 follow-up local acceptance: all four legacy builds/typechecks, eight controller checks, high-severity audit and real legacy-queue SMTP delivery pass. Only disposable local data used and removed;421 archive checksum unchanged. Initial remote failure remains in history; a corrected CI run is required before review. |

19 October2026 — H18 bootstrap acceptance: corrected code4ba7be3 passes both complete six-job GitHub CI runs including four Docker builds. During the GitHub Actions incident, the required-check job was inspected separately before recording success. Private local log hashes refreshed. This documentation receipt does not approve deployment or the separate unfinished platform branch; independent review and staging/production gates remain.

23October2026 — H18 security follow-up: patched all four Next apps to16.4.1 and retired-loader esbuild to the already verified0.25.12 path. Frozen install, zero-advisory audit, four builds/types and14 existing tests pass locally. Draft PR2 needs fresh CI and independent review; main, production and automatic-release flags remain unchanged.
