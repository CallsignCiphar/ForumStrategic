# Public website detail audit — 9 October 2026

The owner reported globe position resets and cramped section/divider spacing, and requested a broader review before another release. This pass covers shared public templates, navigation, reading, Atlas interaction, Research and animation work. The professional navy/blue/gold identity and original article publication metadata are retained.

## Findings and changes

1. **Homepage and section transitions — fixed.** Latest coverage had no bottom padding before Atlas; Defence had the same problem before the investigation band. Sections now have responsive padding above and below. The existing History-to-newsletter separation is preserved without doubling the gap. At 320 px, long section headings forced See all past the viewport (37 px overflow); mobile headings now wrap within a two-column grid.
2. **Homepage globe — fixed.** Pause previously reran the canvas effect and reset longitude. Orientation now persists in a ref; Pause cancels the pending frame immediately. Resume, resize, leaving the viewport and returning to a tab retain that position. Paused captures taken separately have identical globe pixels. The canvas no longer suggests a click action through a pointer cursor or hover zoom.
3. **Research hero and review steps — fixed.** A global list reset overrode the facts list's 26 px top padding below the divider. The reset now has zero specificity, allowing component spacing to apply throughout the site, including the mobile lead-story rail. Mobile review numbers remain 32 px circles instead of shrinking into ovals. Hero actions occupy the available mobile width; card submission links have 44 px targets.
4. **Atlas interaction — fixed.** Region/layer/zoom/back/coverage controls have 44 px targets; mobile zoom and rotation controls sit above the legend. Fly-to now completes on its final animation frame rather than using a timeout that could move the camera after cancellation. Rapid region changes and pausing on the Americas were exercised; the paused dot-field stayed identical across captures.
5. **Shared controls and contrast — fixed.** Header brand/navigation/sign-in, listing filter chips, See all, policy contents and footer resource links have at least 44 px standalone targets. The Atlas gold action uses navy text; policy contact copy uses the dark-background text token. Article contents were opened and Future Projects reached below the sticky header. The mobile menu opens with bottom actions and Escape dismisses it.
6. **Animation and rendering — fixed.** Both globes stop scheduling frames when hidden/off-screen or paused. The homepage projects precomputed unit vectors directly, removing per-dot trigonometry and temporary arrays. A numeric regression test compares projected coordinates and horizon visibility with D3 across 40 camera orientations and 13,000 points. Reduced-motion preference changes are listened for; CSS ensures revealed content remains readable. Back-to-top initializes for restored scroll positions and cancels its queued frame on unmount.
7. **Launch guard — fixed.** Latest's route metadata could omit inherited robots metadata. It now explicitly applies the disabled-indexing setting. The website also emits a noindex/nofollow response header whenever ALLOW_INDEXING is not true. Indexing and previews remain false.

## Verification

All four application typechecks and the website production build pass. The projection regression test passes. Fifteen local HTTP route checks cover homepage, latest formats/paging, topics, Atlas, the complete article, search/results/empty state, About, Contact, Privacy, newsletter and 404; all return the expected status and noindex header.

Safari inspection included the homepage, Latest, Defence, Atlas, Research, a complete KS&EW article, search, About, Contact and Privacy. Desktop templates were checked at 1325 CSS px. Phone mode was configured to 375 px, with an additional 320 px homepage check; landscape topic and 768 px tablet homepage checks passed. The final measured templates have zero document overflow, one h1, no broken loaded images and no sampled standalone targets below 44 px. The standalone-target sample excludes inline prose links and dense geographic markers; this is not an assertion that every link on every page measures 44 px.

Private screenshots and detailed browser measurements are retained in the workspace under reviews/globe-spacing-2026-10-09. Early captures that still showed the previous navigation or cached styling were excluded from the accepted measurements. Safari's responsive scaling reports 374–380 CSS px for its configured 375 px viewport during Web Inspector measurements.

The projection-only microbenchmark measured a median 10.517 ms before and 0.135 ms after for 18,000 points over 35 samples. This excludes canvas painting, layout, network and device differences; it is not a whole-page speed claim or a Core Web Vitals result.

Machine-readable local evidence: [detail-audit-verification-2026-10-09.json](detail-audit-verification-2026-10-09.json). Live deployment is tracked by H17, with a separate release receipt after the running image, services, original posts and launch flags are verified.

## Boundaries

No production import, seed, editorial write, account change or mail signup is part of this release. Local seeded records and 17 local published flashpoints differ from production's 421 articles and unpublished flashpoint drafts. The complete local archive article was used for reading checks; metadata-only local articles were not counted as complete-body verification. A physical phone, other browser engines, full multi-editor workflow and assistive-technology certification were not exercised in this pass. Existing launch requirements remain in STATUS.md.
