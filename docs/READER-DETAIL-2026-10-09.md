# Reader interaction refinement — 9 October 2026

## Changes

- Articles with multiple headings have a compact expandable contents list before the text on phone/tablet widths. Desktop keeps its sidebar; both use the same existing section anchors.
- Search clears previous results as the query changes, ignores aborted requests, scrolls keyboard selection into view and provides a retry action. On phones, Close and View all remain outside the scrolling results area; titles allow two lines.
- Newsletter consent appears before Subscribe. Email and consent errors identify/focus their respective controls and clear when corrected; larger input text avoids automatic phone zoom. No consent text, required consent or server payload changed. Production email-provider setup remains pending (H7).
- Article PDF/copy/report controls have at least 44 px touch height. Report inputs use 16 px text. Failed clipboard access offers a selected read-only link for manual copying; successful copy feedback cleans up its timer.
- Print styles hide navigation, footer, subscription and interactive article controls; retain the story and publication metadata with readable type and constrained images.

## Verification

All four application typechecks and the website production build passed with indexing/preview flags false. Safari production-preview checks covered desktop and 375 px phone widths, including 568 px short-screen search:

- Expand article contents and follow Future Projects: existing anchor resolves and heading is visible below the header.
- Arrow through six search results: last selection remains visible while Close/View all stay available.
- Replace a selected Pakistan result with Afghanistan and press Enter: opens `/search?q=Afghanistan`, not the earlier article.
- Stop only the local API, issue an uncached query, observe failure, restart the API and click Try again: same query recovers without retyping. Production API was unaffected.
- Newsletter empty-email validation focuses email; a valid example address with unchecked consent focuses consent. No newsletter registration was sent and no consent accepted.
- Copy link shows Link copied. Manual-copy fallback was code-reviewed and typechecked; browser clipboard denial was not forced.
- Desktop article contents and Safari print preview inspected; no print job sent. Screenshots remain private in the workspace review folder.

No backend, database, article archive, policy promises or permissions changed. Physical-phone keyboard/safe-area testing and a full print/PDF pagination audit remain outside this browser sample. Deployment evidence is tracked in STATUS H16 and DEPLOYMENT §16.
