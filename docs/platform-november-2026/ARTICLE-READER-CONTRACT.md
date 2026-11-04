# Article reader source adaptation

Scope: local November PM integration; production Coming soon, all articles/cards/accounts and indexing-off remain intact. Source is the pinned PM `app/(public)/articles/[slug]/page.tsx` at b7aae12a.

## Observed discrepancy and implementation plan

The actual optimized 1440px screenshot and DOM show the article header/hero inside the old850px editorial column, offset from the container; an empty222px right rail is reserved beside the heading. At375px the heading is36px rather than the source32px. Related sections are also trapped in that same column. The source separates its full-container header and hero from the three-column reading area and full-container related sections.

Extract existing server-rendered header, hero, body, related sections and rails into reusable fragments. Articles use one full-container header/hero, a separate responsive reading grid, then full-container related sections. Reports/research keep their existing editorial/facts layout. Consolidate the article-specific grid/sharing rules in their owning stylesheet; no new client component or provider. Preserve intrinsic lead-image proportions and real captions instead of cropping archive information.

No fake readership, mock takeaways/references, archive/restoration warning or fictional author facts are imported. Real most-read results, when available, stay visible. The optional wide sidebar ad retains its existing permission/consent/viewport lifecycle and does not imply a booked campaign.

## Acceptance checklist

- [x] Current optimized archive HTML/API baseline preserves real article title, text order, original dates, images, PDF, author, taxonomy and related links.
- [x] Actual320/375/768/1024/1440 screenshots are privately inspected, including start, body, lower sections, large text and narrow landscape. No horizontal page overflow; sharing, PDF/correction/author/related controls remain reachable.
- [x] Header/hero/related align to the container on desktop; readable body columns have no overlapping rail.
- [ ] Existing server/client boundaries, research/report/preview/retraction/correction distinctions, duplicate-cover handling, ads and indexing remain intact.
- [x] Typecheck, optimized build binding, relevant existing reader tests and unchanged payload budgets pass.

This is a scoped local implementation/QA task. It does not establish all-source, all-role/device/assistive, retained V1 source-hash, current-source CI or staging release acceptance. The screenshots remain private per the owner's instruction.

## Native fragment-focus follow-up

The768px Key Specifications anchor correctly changes URL/active contents and scrolls below the header, but the actual active element remains BODY: its H2 is not focusable. The shared block renderer now adds tabindex=-1 to native/legacy headings so fragment navigation can transfer focus without adding tab stops. Contents offset and print hiding use the existing data-public-header marker instead of the retired .hdr. Native regenerated proof remains pending. One attempted browser PDF download notification timed out; the UI reports no error and the original API/website-proxy PDF bodies match727291bytes/SHA256, but native download success is not claimed.

## Shared-header landscape finding

667x375 native inspection exposes1.14px action overflow (653px page vs652px client). The brand link forces non-shrink at640px while the action row needs310.89px. Remove that forced brand non-shrink so its existing min-width:0/text wrapping can fit; preserve Search, Sign in, Write and44px Menu rather than clipping/hiding them. Final breakpoint/source regression pending.

## Lower-section source adaptation

Article-only corrections use the source prompt/panel and Request a correction label, retaining the real separate copyright route. Related/author headings reuse the existing supplied SectionHeader with stable h2 IDs, descriptive link names and44px action minimum. Author work uses compact ArticleRow with h3 and original date;1/2/3 columns at tablet/1024/1280 preserve a readable text column beside actual thumbnails. Generic SectionHeader consumers receive the same44px minimum/descriptive names; other ArticleRow/ReportButton consumers preserve their defaults. Source breadcrumb spacing and balanced titles are applied only to articles. Intentional UI prompt/compact-row text changes must be distinguished from frozen original article content in the HTTP receipt. Rebuilt acceptance pending.

## Footer/print selector follow-up

The real public footer has data-public-footer and no .site-footer class. At1440px, the footer is on screen while the floating Back to top stays active; its old observer never finds the footer. Use the existing footer marker, and replace retired print selectors with current header/footer/utility markers. Native current-footer hiding/normal-scroll recovery and print preview remain pending. No legal or data change.

## Scoped acceptance checkpoint —5November2026

587 frozen-baseline HTTP checks retain all421 complete archive responses and nine real article HTML samples, with exact intentional UI projection only.37 qualified private native frames cover the source adaptation, sharing, fragment focus, correction route, real compact author links, text scaling and final lower-section/header/footer regressions; older defect/rejected/rapid-resize frames are explicitly distinguished. Actual final article footer gaps are96px desktop/64px phone and author spacing56px. Eight existing duplicate-cover reader tests pass within the72-test suite;71 suite tests pass and the retained V1 source-evidence binding test still fails. All four actual type checks and optimized build-source bindings match. The unchanged initial article budget passes169897/170000 bytes and globe147378/150000 bytes.

The unchecked shared-family/preview/retraction criterion remains open for populated current native acceptance. Source review retains those branches, and251 current research API/scanner/transition checks pass, but neither substitutes for their native public-reader states. Native print preview and saved PDF remain unverified; matching real API/proxy PDF bytes are separately proven. No production/staging/indexing change.
