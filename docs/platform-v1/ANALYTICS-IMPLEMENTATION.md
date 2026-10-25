# Analytics implementation and acceptance

FRD12.3/17 governs this work. Existing data, publication availability and permissions remain authoritative. Historic counts are never invented; public raw totals remain hidden (O6/O20). Work is local and in progress.

## Boundaries

- Every optional measurement requires current Analytics consent. No account email, raw user agent, full referrer URL or arbitrary query string enters reader events. Analytics never runs on authentication, Portal, Admin, verification, previews, assets, errors or redirects.
- Actual published records are resolved on the server; a browser cannot assert an item ID, topic, author or publication status. Own-author and staff visits, bots and prefetches are excluded.
- A page-view receipt binds a random navigation ID to the requesting browser and path. Initial document and SPA reporting must share it so one navigation is counted once. Read/event tokens expire and cannot be replayed from another browser or against another item.
- Reads require ten seconds of visible engagement or25% scroll; a database-atomic receipt permits one read per IP/item per rolling24hours. A daily unique is a salted IP/user-agent hash; it is not a distinct-person count across a date range.
- The optional psf_vid cookie is signed, host-scoped and expires after12months; withdrawing Analytics removes it. Sessions expire after30minutes of inactivity. Country/city lookups use local licensed databases only, with unknown states when absent.
- Raw IPs are masked after90days; raw events expire after13months, after successful rollup. Aggregates remain. Read counters are stored separately so historical article rows remain untouched.
- analytics.view gates all reporting and direct URLs; analytics.export separately gates exports. Visitors log additionally requires users.view_ip. Contributor reporting uses current ownership and reveals aggregate results only. Recheck authorization before returning long-running exports.

## Acceptance work

1. Additive schema and ingestion: duplicate/concurrent reads, consent, token, item visibility, staff/own-author, expiry and data-minimisation tests.
2. Server document + SPA instrumentation, foreground time, scroll, returning/session expiry and withdrawal browser tests.
3. Nightly idempotent aggregates, retention and recovery; truthful Most read ranking and private read counts.
4. Six Admin tabs, filters/comparisons, chart/table exports, IP log and contributor charts with permission/role-revocation tests.
5. Responsive/default/empty/invalid/error/retry states, Figma frame comparison, cross-browser and production builds.

Live Figma browser attachment was unavailable during the latest continuation; retained signed-in frame inventory/shared measurements and supplied prototype remain available. This is not a visual sign-off.

18October checkpoint: additive0040–0041 applied locally, ingestion/reporting180 assertions pass (before the final session-start/Most-read/contributor integration). Six tabs, distinct IP/export permissions, protected counters, share/search/form/globe/PDF hooks and public ranking are connected. Country chart uses the existing Natural Earth110m source and institutional palette. Full browser acceptance and final regression/build receipts remain pending.

Continuation:251 local API assertions pass, including exact168-hour first-week rollups (0042), contributor/coauthor isolation and removal, real Most read visibility, session starts across PKT midnight, signed returning cookies, PKT visitor CSV and active-view receipt retention. Browser evidence is in readership-browser-verification.json. The older180-check checkpoint is superseded; final production acceptance is still running.


Production-mode checkpoint:255 readership,262 advertising,155 newsroom,180 consent,86 notifications and198 public-freshness assertions pass. All four typechecks and both builds pass. Browser PDF/globe/direct URL/MFA and zero-result/SPA search events verified; a child-effect timing race was corrected using a bounded memory-only, consent-and-navigation-scoped queue (11 regression checks). Fixture cleanup verified421 original archive rows unchanged. I05/M08 and Q01–Q03 acceptance remain open.
