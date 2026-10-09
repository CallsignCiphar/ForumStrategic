# UI and workflow release — 9 October 2026

This release addresses the actionable presentation and workflow defects from the UI audit while retaining PSF's navy, blue and gold identity. It does not implement every proposed future product feature.

## Changes

- Public navigation: fixed the Safari mobile menu's positioning, trapped keyboard focus while open, closed the menu when following links or resizing to desktop, and preserved the sign-in destination.
- Reading and discovery: more compact phone lead, visible original dates, newest-first latest module, consistent card-image fallback, numbered pagination, working All formats reset, a visible full-search action, and Enter opens all results unless a result was deliberately selected with arrow keys. Pointer position no longer changes the keyboard selection.
- Article presentation: Copy link and PDF actions near the byline, unique contents anchors that preserve existing first-heading URLs, and sensible heading levels. Removed migration/recovery banners; original text, publication dates, bylines, existing credits and substantive correction notes remain. Missing image credits are described neutrally and truthfully.
- Professional public copy: practical Contact, Publish with us, Collaborations and Advertising pages; removed unconfirmed About statements and archive restoration copy. Empty Atlas promotion describes available geographic coverage; globe rotation can be paused. Research format links retain their intended submission types.
- CMS: filtered totals, stable paging and accessible scroll regions for articles and media. Save failures stop publishing/preview, retain queued edits and offer recovery for conflicts. Inputs are disabled during publication, unsaved navigation prompts are present, and scheduling uses local wall-clock time. Revision/correction actions flush pending edits before loading a new record.
- Portal: safe return paths preserve query strings through login/signup; password visibility control; truthful verification/role guidance; visible API errors; editable comma-separated keywords; 250-word abstract validation in both client and API; unsaved navigation prompts. A failed submit retains the existing draft ID so a retry updates that draft. Draft saving remains explicit, not autosave.

## Verification

- All four application TypeScript checks and production builds pass. The backend retains its existing dynamic-filesystem tracing warnings for external article/media directories.
- Six targeted automated tests cover failed saves, concurrent queued edits, blocked 409 retries, local scheduling time, allowed return paths and hostile redirect rejection (`tests/ui-workflows.test.ts`).
- 43 local API assertions passed using disposable fixtures: anonymous and reader denial, hostile-origin rejection, filtered article/media paging and clamping, draft save, stale versions, publish/unpublish, abstract limit and draft preservation after failed submission. Fixtures were removed; existing data and append-only audit history were preserved (`tests/local-api-smoke.mts`).
- Sixteen local public HTTP checks passed for changed pages, original article date/PDF, format reset, robots and hidden preview routes.
- Safari inspection covers desktop, 320, 375 and 768 px layouts; mobile menu, search keyboard navigation, filter reset, article tools, submission deep link through login and staff layouts. Screenshots are stored privately in the workspace review folder and are not shared in the chat.
- Production deployment and post-deploy evidence: STATUS H14 and DEPLOYMENT §14.

To rerun the targeted checks from the repository root:

```sh
./backend/node_modules/.bin/tsx --test tests/ui-workflows.test.ts
# Requires the existing local development DB and running API; refuses a nonlocal DB.
./backend/node_modules/.bin/tsx --env-file=backend/.env.local tests/local-api-smoke.mts
pnpm typecheck
```

Build the backend, keep the local API running, then build the website, Portal and CMS. The website prerenders content from the API. Safari on local HTTP uses the API's development cookies; production HTTPS retains Secure cookies.

## Mobile refinement following owner review

The open menu now reserves a bottom action area for Subscribe and a labelled Close control. Navigation scrolls independently, with 48 px action buttons, 44 px secondary links and home-indicator safe-area padding. CSS and resize behavior share the 1200 px desktop breakpoint. Main-site links work from the Research host. H15 is verified and deployed from 5e7f345; DEPLOYMENT §15 and docs/mobile-menu-verification-2026-10-09.json record the browser/build/live checks.

## Remaining work

Email delivery/provider setup, approved editorial content, flashpoint publication, taxonomy review, offsite backups and owner launch decisions remain tracked in STATUS. Optional roadmap items such as synced reading lists, full-text search, rich contributor manuscripts, revision comparison and expanded Research publishing are separate work. Indexing and preview content remain disabled. Browser sampling and automated tests reduce regression risk; they do not prove absence of every possible defect.
