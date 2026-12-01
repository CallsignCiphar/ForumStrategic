# Platform v1 design QA

Current visual acceptance: see [H44 source UI parity](docs/platform-november-2026/SOURCE-UI-PARITY.md). **Staging acceptance is pending.** The checks below record earlier scoped work.

## Defence featured image · 1 December 2026

PR70 staging recorded 2,558, 2,569 and 2,692 ms for the Defence page’s largest contentful paint. All three traces identified the same featured photograph. Chrome started that request at high priority alongside the 51 KB serif font and 5 KB header emblem. The candidate gives the photograph priority and lets the browser request the emblem and font as the layout needs them. A local production render read platform configuration six times and resolved the same taxonomy path three times. Identical calls during a single server render now reuse their promise. The proxy still reads current launch settings independently on each new request. A separate experiment embedding the photograph in the page increased mobile traffic under staging’s normal gzip settings and was discarded.

On 2 December 2026, staging release `62d6c7f` passed all 12 official HTTPS Lighthouse runs. Median largest contentful paint was 1.202 s on Home, 1.160 s on the article, 2.248 s on Defence and 1.490 s on Global Watch. Accessibility scored 100 in all 12. The recovered Global Defence Agency file still needs an authenticated CMS publish. The original square CALLSIGN CIPHAR artwork is outstanding. [Staging QA receipt](output/playwright/pr71-acceptance/run-20261201T190636Z-6KBAlBIj/summary.json).

## Reading size, header icons and collaborator images · 1 December 2026

At 1363 px, staging showed 22 px filled header social icons. The supplied design uses 16 px outlines. The size selector changed its selected button while the public heading stayed at 24 px. The replacement writes the document sizing attribute used by the supplied typography and retains the saved local preference. At 375, 768, 1363 and 1600 px the measured heading is 22.5, 24 and 27 px at the three settings. Dropdown arrows retain space at the largest setting. Across 13 viewports from 320 to 1920 px, including phone landscape, the header fits at all three settings. At 320 px with large text, the entire 49.5 px menu button is reachable.

The two staging collaborator cards used the correct 3:1 display slot. The stored images had already been cropped. Global Defence Agency lost 157 source pixels on the right. The square CALLSIGN CIPHAR upload retained an 806 × 269 strip. The CMS now accepts arbitrary logo proportions, fits the image, and stores an optional size and position on each page revision. The card renderer and the CMS preview use the same framing. In a local production-built frontend, a scanned 480 × 480 PNG kept its dimensions, a reader received 403, and Chrome verified the keyboard controls, draft reload, publication and full-image reset. The desktop and 375 px editor screenshots are in the local QA output. This test used a disposable image and database.

## Homepage social cards and footer · 1 December 2026

At a 1363 px viewport, the team lead’s prototype shows four 292 × 143.5 px social cards in one row. Staging showed two 596 × 333 px directory cards per row. Its footer displayed the platform names as text.

Compared the corrected website with the supplied prototype at 1363, 768 and 375 px. Both render four columns at 1363 px and two at the smaller widths. The desktop and tablet gaps measure 16 px and the phone gap measures 12 px. The footer restores the circular links and Top button above the copyright. Chrome keyboard checks covered all four profile links, Top and Cookie settings in the Legal group. The linked accounts and handles come from the published CMS configuration.

The same comparisons passed against deployed staging revision `6afb05a4` in 293 checks. Staging screenshots, with the supplied prototype on the left and the deployed website on the right, are saved in `output/playwright/social-parity/deployed/comparison-{1363,768,375}.png`. Contact still shows the configured descriptions and follow links. A separate WebKit check covered the local desktop and phone layouts. H44 tracks the wider platform audit.

The adjacent writer and photographer invitations were compared with Research disabled on both pages. Both cards measured 322 px tall at 1363 px and 412 px at 768 px. At 375 px the writer and photographer cards measured 330 and 372 px respectively. The published collaborator list exercised the heading, with a separate fixture for the optional Research invitation and a custom Videos link. The Videos heading link uses the prototype’s 36 px pill and short phone label, with a 44 px clickable area. A custom 63-character CMS label remained visible at 320 px.

## Historical checkpoint

The [18 October 2026 QA report](docs/platform-v1/QA-2026-10-18.md) records the earlier rebuild, 21 suites with 2,111 assertions and the release gates at that time.

## References and method

Authoritative Figma: https://www.figma.com/design/AUi0jj4vAQonsR3jD7vA7a/Untitled?node-id=0-1&p=f
Prototype: https://psf-prototype.vercel.app/ . Five product originals and source hashes are in docs/platform-v1. Private screenshots are in /Users/yaseenayub/Documents/ChatGPT/Forumstrategic.com/reviews/platform-redesign-2026-10-17/. Screenshots are not included in chat.

AdminArticles source and local implementation were captured at a matched 1440×1000 CSS viewport; image output is 1425×990. A normalized side-by-side comparison was opened and inspected. Implementation mobile captures use 375×812; narrower editor states also checked at 320px.

## Corrections verified

- Mobile queue filters use a two-column grid with a full-width search field. Tabs retain their natural widths inside an independent scroller; they no longer overlap.
- Research abstract and publication-date section now have explicit 24px separation/padding; mobile and desktop inspected.
- Reviewer options align controls and text, and existing assignments cannot be selected again.
- Editorial decision feedback receives focus and confirms the saved action.
- Report citation menu retains reachable controls at 375px and produces report-specific BibTeX with both authors.

## Evidence and remaining gaps

- source/admin-articles-1440.png; implementation/admin-articles-comparison.png; implementation/admin-articles-refined-1440.png. The comparison predates final pending-first queue refinement. Source has selected rows/bulk controls that the implementation does not yet support; do not claim strict state fidelity.
- implementation/admin-articles-fixed-375.png: app shell width/scrollWidth both 360px within 375px viewport (15px scrollbar). The installed Silktide extension adds a fixed host at x=360, width375, beyond the viewport; root scrollWidth762 is contaminated by that extension. Recheck in a clean browser before release; do not add site-wide overflow hiding.
- implementation/research-record-fixed-375.png and research-1440.png: spacing and publication metadata checked.
- implementation/report-citation-375.png: citation state checked. Report layout still differs from prototype contents placement; not signed off.
- Browser file chooser blocked by the extension's local-file permission; API upload/scanner tests pass but browser selection/upload remains unverified.
- Complete all 93 requirement mappings, remaining Admin/Portal/public templates, keyboard/zoom/motion/error/empty/loading states, production builds and staging checks before release.

## Functional evidence

Local editorial 91, document100, publicationHTTP25 checks passed. All 421 archive rows preserved. No production changes or indexing changes. This is an implementation checkpoint, not final acceptance.

- Account email-change section at 375px: 286px fields, 46px input heights, 48px action, no application overflow; screenshot implementation/account-email-375.png inspected. Security success/denial tested through local APIs (65 assertions), not by changing a human account in the browser.

- Research application: incomplete draft saved and survived reload; success feedback receives focus. Mobile fields fit within286px content area and actions stack; optional ID guidance/file field inspected at375/1440. Private evidence application-id-375.png and application-id-1440.png. Native browser file selection remains blocked by extension permission;50 API/retention checks do not replace that gate.

17 October follow-up: profile five-choice limit/save/focus checked in browser; mobile action bar corrected to full-width action with12px separation. Super Admin read-only rank displays5. Additional-role entry checked at375×844 and1440×1000; captured profile-save-375.png, role-rank-375.png, role-application-375.png, role-application-1440.png privately. API paths tested separately with disposable local accounts (60 checks). These checks do not close the broader fidelity, clean-browser or full lifecycle gates.

User management follow-up: desktop directory inspected at1440px;375px inspection found overlapping view-tab labels, fixed with nonshrinking links. User/action columns remain visible during horizontal table scrolling. Three-dot action popover inspected; availability confirmation fits375×844, starts on Cancel and returns focus to its trigger on Escape. Captures users-1440.png and user-deactivation-375.png retained privately. No account restriction was applied through the browser; API mutation effects are separately verified with disposable fixtures. Full reference fidelity and remaining account actions stay open.

Permanent-ban follow-up:375×844 dialog fits326px wide with324px content width; details scroll independently and actions remain at the bottom. Cancel receives initial focus, Escape restores the trigger, incorrect confirmation email leaves the destructive button disabled, and email notification is unchecked by default. Desktop1440×1000 inspected. Private captures:user-ban-375.png,user-ban-confirmation-375.png,user-ban-1440.png. No human account was restricted in the browser;102 API checks use disposable local accounts. Removed-publication page inspected at375/1440; fixed duplicated document-title suffix. Captures:publication-unavailable-375.png and publication-unavailable-1440.png. The installed extension still overlays the page; clean-browser gate remains open. API and publicHTML410 assertions passed for article/report/research/legacyresearch paths.

Publication management follow-up (17 October): mobile filters reduced to search/type/topic with secondary filters in a disclosure. Active status tabs are centred horizontally without moving the page vertically. At375px the app main width and scrollWidth are375; the title ends at244px and the sticky action cell begins at254px, leaving10px clear. Expanded date/select fields are44px tall and stay within342px right edge. The confirmation dialog is343px wide, ends at828px in844px viewport, and keeps actions at its bottom; Cancel receives initial focus and Escape returns focus to Unpublish. A disposable local article was unpublished and republished through the browser; success received focus and the2020 date remained. Fixture removed afterward. Corrected false unpublished-change notices caused by JSONB key ordering, confirmed absent on reload. Desktop1440x1000 queue/detail/correction inspected. Evidence: publications-375.png, publications-1440.png, publication-detail-375.png, publication-detail-1440.png, publication-confirmation-375.png, publication-correction-1440.png, publication-save-1440.png, publication-filters-375.png. Destructive-button styling now comes from the shared base styles so portalled dialogs retain it.127 API checks passed, plus editorial91 and ban102 regressions. Remaining full-state/reference/clean-browser gates still apply; this is not release sign-off.


### Initial publication scheduling — 17 October 2026

- Tested a disposable approved manuscript through the browser: schedule18Oct2026,10:00PKT, retained editorial note, then cancel and return to editorial screening. Publish controls disappear until a new approval. The fixture and its post were removed after verification; audit retained.
- At375×844 the confirmation is343px wide,16px from each edge, bottom828px. Date input48px high; actions44px high with12px gap. At375×500 the dialog remains within16–484px and actions remain visible while the body scrolls. Escape returns focus to Schedule publication; save/cancel focuses the result notice. Main scroll width equals375px.
- At1440px the date picker, optional note and decision bar fit; publication preview uses the full approved abstract and human-readable history labels. Screenshots retained privately in the implementation review folder (schedule-375, schedule-1440, schedule-saved-1440, schedule-cancelled-375).
- API111 checks, editorial91, publication management127, account-ban102, all four app typechecks and API/website builds pass. All421 archive rows unchanged. This checkpoint does not complete the broader redesign or release gates.

### Featured placements and sign-in return — 17 October 2026

- Local browser save featured an existing2023 Karachi Shipyard article with its original date, byline and image; removal restored the default lead. The exact temporary placement was deleted after the removal check; the article was never edited.
- Phone375×844 wizard has343px width and16px gutters. At375×500 its bounds are16–484px; footer actions remain visible,44px high with12px spacing. The primary action spans309px at the bottom. Main width/scrollWidth both375; desktop both1440. Escape restored the timeline trigger and result feedback received focus.
- Desktop history/timeline and public homepage inspected; current item image matches the article. Private captures:featured-location-375,featured-review-short-375,featured-history-1440,featured-home-1440,featured-home-375.
- Existing article photos now appear in the picker. An unpublished title cannot leak through slot history to a featured manager without content access. Editing an active item preserves its exact original start timestamp.
- Signing out, opening `/admin/featured?slot=home_top_stories`, then password/MFA sign-in returned to the same filtered section. Six HTTP checks also verify query retention and rejection of a forged return header.
- Featured101, scheduling111, content127, editorial91 and ban102 checks passed; all four typechecks and API/website production builds passed. All421 archived rows unchanged. Most-read fallback/category slots and the broader reference/clean-browser/release gates remain open.

### Coverage explorer — 17October2026

- Shared data feeds Home and Global Watch. Tested Globe/List, country selection retaining List, custom3August2023 dates, explicit no-types empty state,12-item page navigation and Recent coverage staying at the latest10. Keyboard point selection from Home opens the correct location URL. Hover shows flag, per-family counts, headline and PKT date.
- Pause checked over North America: longitude−102.0860, latitude18.0000 and zoom1.0000 are identical immediately before/after clicking and on a later observation. A country+location deep link landed at73.0433,33.7215,zoom3, matching the standard Islamabad coordinates.
- Phone375×844 article drawer351px wide with12px gutters; original Karachi photo loads and date remains3August2023. At375×500 bounds12–488px, body214px, footer133px with both44px actions visible. Load more moves10→15 items and focuses the first newly added link. Type tab restricts to the research URL. Country action focuses Coverage by region. Deep-link Escape restores a reachable view control.
- Desktop1440px drawer now698px high with422px reading area in List view. Main clientWidth/scrollWidth both1440; clean in-app browser375/375. Existing Chrome extension overlay is absent in the later in-app checks. Private screenshots:coverage-desktop-1440,coverage-paused-us-1440,coverage-filters-375,coverage-archive-drawer-375,coverage-drawer-short-375,coverage-map-375,coverage-drawer-list-1440.
- The unpublished old phone preview and superseded AtlasMap/AtlasPreview/SpinningGlobe wrappers were removed. The retained canvas globe follows the owner's instruction to preserve the existing globe; this deliberately differs from the FRD's light globe mockup. Geography uses the ten regions specified in16.4.
- Coverage API/HTTP95 checks, scheduling111 and ban102 regressions pass. Disposable coverage examples and the single temporary archive-location link were removed. All421 archived post rows are unchanged. Current checks do not establish reduced-motion runtime emulation, all fullscreen/browser combinations, real-device60fps, large-data150KB budget, status/settings/coverage-health admin or overall release readiness.

## Coverage review checkpoint — 17 October 2026

Staff coverage health supports original archive review, contextual suggestions, standard country/city selection, primary location and explicit confirmation. Archive posts were compared byte-for-byte in database JSON checks before/after tagging; all421 remained unchanged.127 API assertions pass, including access/MFA/CSRF, all four families, future/private/restricted exclusions, duplicates/maxfive, inactive geography, concurrent conflicts, public inclusion/removal and audit. Conservative suggestions omit common-word collisions; manual search still offers all standard places. Local suggestion request measured24ms (one archive sample, not a performance guarantee).

Browser:1440px and375px root widths equal viewport.375×500 modal is351px wide with12px side/bottom spacing; independent reading area291px and48px footer actions. Native dialog focus scrolling had clipped the header; overflow containment now keeps the header fixed. Adding a suggestion focuses its selector, Cancel/Escape restores the trigger, and save focuses the result. A real local browser confirmation placed the2023 Karachi article in its correct map drawer with original photo/date/byline; a simulated second-editor confirmation produced409, retained choices and required explicit reload. The temporary tag was then removed via the same screen. Private captures in the original task review directory; no screenshots shared and no production changes.

## Status layer and globe settings — 17 October2026

108 isolated API assertions pass. Browser checks cover country selection, original2023 linked article, adding a publication without losing focus, save feedback, keyboard Escape, grouped country/regional marker, related-entry focus, end confirmation/history and settings save/restore. No fictional assessment is retained in the local data.375×500 editor bounds12–488px,351px wide,48px buttons,318px scrolling body. Public mobile status panel also retains its bottom action. Desktop details now sit beside the globe so they cannot cover controls; tablet1024 stacks the panel. This is a deliberate detail refinement from the overlay mockup. Country-wide status uses a polygon; regional status explicitly uses an approximate country reference point because regional geometry was not supplied. Exact-angle pause and layer change retain−104.5455/30/2.2. Private images include globe-status-editor-1440/375/short-375,globe-status-public-short-375,globe-status-side-by-side-1440,globe-status-tablet-1024,globe-settings-1440/375. All four app typechecks pass. Real-device motion/performance/fullscreen and other platform modules remain open; no release claim.
