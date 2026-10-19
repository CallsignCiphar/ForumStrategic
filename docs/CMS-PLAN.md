# PSF CMS: plan and architecture

> Tracked in [`docs/STATUS.md`](STATUS.md) section **J** (J1–J20). Read [`AGENTS.md`](../AGENTS.md) first.

## Decision: a separate staff app

| App | Address | Who | What |
|---|---|---|---|
| **CMS** (`cms/`) | `cms.forumstrategic.com` | Editors, moderators, admins (`cms.access`) | Write, edit and publish articles; research papers and issues; trackers; Atlas; homepage; media library; newsletter |
| **Portal** (`portal/`) | `portal.forumstrategic.com` | Everyone with an account | Sign-up and sign-in, submissions, peer review, applications, account; plus the editorial pipeline, moderation and admin (people management) |
| **Website** (`frontend/`) | `www.` and `research.` | Readers | Displays published content only |

**All three use the same API, database and login.** With `COOKIE_DOMAIN=.forumstrategic.com`, signing in once works everywhere.

**Why a separate CMS?**
- It is a focused, fast tool for staff, and contributors never see it.
- It can be locked down harder than the Portal: staff-only access, stricter security headers, and IP allow-listing in Coolify if wanted.
- It keeps the heavy editor bundle (Tiptap) out of the Portal.

**Research:** it has its own public site (`research.`) and will have its own **Research workspace** in the CMS (papers, issues, calls, scholars). It shares the editor and media library with articles.

## Content model

- **Rich text** is stored as **Tiptap/ProseMirror JSON** in `posts.doc`. The API validates it against an allow-list of node and mark types (`backend/src/lib/richtext.ts`) and converts it to the public `Block[]` contract. The website never receives raw editor JSON or unsanitised HTML.
  - Allowed nodes: paragraph, heading (H2–H4), bullet and ordered lists, blockquote, horizontal rule, image (from the media library), table, hard break.
  - Allowed marks: bold, italic, underline, strike, code, superscript, subscript, link (http/https/mailto/relative only).
  - **No third-party embeds** (YouTube and similar set third-party cookies, which the Cookie Policy says we don't use). Add them only with a click-to-load consent pattern and a policy update.
- **Media** lives in the `media` table, with files on a persistent volume (`MEDIA_DIR`, production `/app/media`).
  - Uploads are re-encoded with sharp: auto-rotated, **all metadata stripped (EXIF/GPS)**, and capped at 2560 px.
  - Formats: JPEG, PNG, WebP and GIF only. **No SVG** (script risk).
  - Alt text is required before an image can be used in a published article.
- **Revisions:** `post_revisions` stores a snapshot on publish, on restore, and at most every 10 minutes while editing. Any revision can be restored.
- **Concurrency:** every save sends the `version` it started from. A stale save is rejected (409), so two editors can't silently overwrite each other.
- **Scheduling:** status `scheduled` plus `scheduled_at`. A one-minute job in `backend/src/instrumentation.ts` publishes due posts.
- **Archive articles:** editors can change metadata, the featured image and SEO fields, and add correction notes. **The body stays read-only**, because the Editorial Policy promises the original text is kept unchanged.

## Phases

| Phase | Scope | Status |
|---|---|---|
| **1. Foundation** | CMS app, login, access gate; article list; rich editor with autosave, toolbar and tables; media library (upload, metadata, picker); publish, schedule, unpublish; revisions and restore; SEO fields; featured image; slug; corrections; deployment files | Building (J1–J12) |
| 2. Research workspace | Papers (from accepted submissions or written directly), issues and volumes, series, calls for papers, scholars from public profiles, PDF upload, licence and DOI fields; the research site reads the API | ❌ (J13) |
| 3. Living content | Trackers with timeline entries (confidence and sources required); **PSF OSINT Bureau** (its own section and landing page: reports with methods, sources, confidence and a safety sign-off); knowledge base entities; Atlas create and story linking | ❌ (J14–J16) |
| 4. Curation | Homepage slots, topic management, menu counts from the API | ❌ (J17–J18) |
| 5. Distribution | Newsletter composer and sender (one-click unsubscribe headers already exist), social cards | ❌ (J19) |
| 6. Workflow polish | ✅ Presence and soft lock (J20). Still to do: comments on drafts, assignments, notifications, real-time co-editing (J22) | 🟡 |

## 9 October 2026 reliability follow-up

Article and media lists now expose filtered totals and page controls. The editor drains one versioned save queue before publish/preview/restore/correction actions; failed patches remain queued, 409 conflicts block retries until reload, and a client-side draft download supports recovery. Scheduling uses local wall-clock input. See STATUS J23 and `tests/ui-workflows.test.ts`.

## Platform v1 editorial extensions —19October2026

The shared `packages/editor` supersedes the original basic toolbar described above. E01 adds stable source-linked footnotes, safe URL/internal-content links, pull quotes, info/note callouts, 2–8 image galleries, full-width infographics with optional downloads, canonical YouTube/X embeds, table header controls and Word/Docs paste cleanup. All new nodes are validated and canonically stored by `backend/src/lib/richtext.ts`; public HTML is allow-list sanitized. Gallery image versions and per-image credits are retained. Body drops use the existing scanned/metadata-stripped upload pipeline. The compatibility CMS accepts only publicly accessible exact media versions; the contributor editor retains owner/private-manuscript access. Provider frames never load in the editor. Public embeds use existing optional cookie categories, explicit video opening and sandboxed players. Local test/build/browser evidence is tracked under E01/E03 in `platform-v1/IMPLEMENTATION-PROGRESS.json`; implementation is not yet a release claim.
