# V2 detail audit —29 October2026

Working ledger for L19/L20/H34. Current accepted production source is41e7c2e; this work begins from completed receipt7b8070f on a separate feature branch. Findings and acceptance below require fresh screenshots and actual tests; older V2 acceptance is background only. No whole-platform launch claim.

The owner authorised fixing desktop/mobile inconsistencies, checking the entire codebase and publication-to-Global-Watch behaviour, then deploying through the existing guarded path. Keep indexing/preview/automatic deployment off and preserve all existing capabilities/data. No real articles or accounts are created for a test. The local database is psf_platform_v1 on127.0.0.1:5433 with an isolated mail catcher and no Resend key.

## Coverage ledger

| Step | Surface | Acceptance |
|---|---|---|
|01|Public shell/nav/search/footer/cookies/keyboard|Native desktop/mobile menus and responsive transitions checked; optimized follow-up103–105. Existing interaction routes retained.|
|02|Home|Cards, topics, research and coverage reviewed. Actual publication correction/withdrawal updated the visible preview without a refresh click.|
|03|Listings/search|Fresh native Search and Reports views; catalogue/public-browse/search/filter/pagination API suites pass.|
|04|Article/author readers|Native desktop/mobile long reader, table/body/share menu checked; wide duplicate sharing removed; reader/related/share/profile suites pass.|
|05|Reports/research|Landing/submission/listing responsive repairs retested; actual research/workflow/publication/PDF/retraction suites pass.|
|06|Global Watch|Native immediate filters, all-off types/layers, custom dates, Back/Forward, responsive frame/list/drawer checked. Fullscreen limitation below.|
|07|Institutional/newsroom/legal/video|Fresh native Contact/About/Join; public route and provider-consent/API checks pass. Provider and legal human acceptance stays separate.|
|08|Authentication/applications/errors|Normal disposable author/reviewer/Admin password+MFA logins; all identity/account/application/security suites pass. No credential or final legal handoff bypass.|
|09|Contributor|Native dashboard/editor phone+desktop, actual Save draft→version3 and saved timestamp; editor/coauthor/preview/receipts suites pass.|
|10|Reviewer|Native round2 anonymous paper/previous-round and mobile form; actual private draft save. All workflow/anonymity/score/revision suites pass.|
|11|Admin/editorial|Fresh overview/users/roles/article filters and human-readable stages; all management/current-authority/export/bulk suites pass.|
|12|CMS/media/taxonomy/legacy|Fresh page/media/home editor/featured views; all CMS/legal/taxonomy/media/legacy suites pass.|
|13|Coverage/cards/Inbox/ads/settings/notifications|Fresh phone/desktop family samples; Inbox word wrapping repaired and analytics hydration fixed. All corresponding API suites pass.|
|14|Publication→coverage|Actual independent author/desk/publisher lifecycle: draft and approval hidden, publication visible, private working copy hidden, reviewed geo correction reflected, withdrawal removed; optimized38 checks pass.|
|15|Builds/code/data|All81 distinct API suites pass in required modes; four builds/types,39 units,12 release controls,10 worker tests,104 parser/projection assertions pass. Ten baseline tables unchanged;421 original articles preserved.|
|16|Release|Completed 30 October on main e3e1e370: same-tree staging, all six source CI jobs, cold mobile gates, ordered four-app rollout, native live filters and original-data/configuration preservation. DETAIL-RELEASE-VERIFICATION-2026-10-30.json.|

## Repaired findings

| ID | Observed issue and change | Fresh acceptance |
|---|---|---|
|D2-001|Held coverage stayed stale after publication. Added visible-only bounded refresh and opaque public-card revision; drawer results reload only when public content changes.|Lifecycle API38 + coverage116; native029–034 confirms actual correction/withdrawal freshness and paused camera retention.|
|D2-002|Mobile Research breadcrumb touched the edge.|375px015 confirms restored gutter.|
|D2-003|Filters required Apply. Removed it; checkboxes/selects apply directly, layers update directly, mobile stays open.|Native014/036/037/105; explicit types= and layers= persist; no Apply button.|
|D2-004|Research submission hero had zero bottom padding.|Before016/017; after018 and responsive CSS review.|
|D2-005|Search input touched the hero bottom edge.|Before023/024; after025; responsive gutter/padding retained.|
|D2-006|Wide readers duplicated inline and rail sharing.|Before019; rail only at1280+, inline at768–1279, mobile share menu020/021. Destinations retained.|
|D2-007|Compact globe needed clearance for44px controls; hidden list could replace its size with zero.|Container-based frame helper, six geometry cases, native098–100 and paused list→globe acceptance.|
|D2-008|Date input events and pending navigation could overwrite newer edits.|Native Chrome036 same-day filter returns one actual item; optimized106 confirms the valid range applies while the last field retains focus, including duplicate native events; incomplete/invalid dates do not navigate. Rapid selections and Back/Forward verified.|
|D2-009|Coverage cards and segmented controls retained V1 corners.|Existing V2 card/utility/pill tokens applied. Only three demonstrably unused old Home globe selectors removed.|
|D2-010|Workflow chips exposed raw comma-separated codes.|Before060/061; after062 shows Pending review; exact filtering/removal semantics retained.|
|D2-011|Inbox split short words midword even on desktop.|Before067/068; after073. Complete short labels use the existing contained scroll region; long subjects remain wrappable.|
|D2-012|Analytics hydration failed because server/browser ICU date-range spacing differed.|Deterministic date text + first server PKT day snapshot. Fresh080/081 reload has no new console error; date-boundary units and analytics API pass.|
|D2-013|Reset could leave a cleared date timer and stale draft available for an immediate following edit.|Timer reference cleared and defaults applied to draft synchronously; native reset→Reports off retains90days and correct types.|

Private exact screenshot evidence, capture metrics and rejected-frame notes are in reviews/v2-detail-audit-2026-10-29. Ninety-four saved images include before and diagnostic frames; they are not94 distinct screens or complete acceptance of every historical131/144 source state. Loading/wrong-state captures are rejected. Native implementation samples and all81 API suites are separate evidence.

## Preserved constraints and acceptance limits

No existing capability, data model, auth/MFA/CSRF/permission rule, archive layout or provider setting was removed. All421 archive rows,425 posts,45 original local users and ten baseline table fingerprints are unchanged after exact owned-fixture cleanup. Historical verification JSON files are byte-preserved; fresh attempts live privately and are summarized in DETAIL-VERIFICATION-2026-10-30.json.

Native IAB fullscreen captures are unreliable; Chrome automation correctly shows the existing unavailable message. Short-height frame geometry is unit-verified, without inventing successful native fullscreen acceptance. Human-only credential changes, final legal declarations, physical-device/assistive and genuine provider acceptance stay separate. H24 historical expired-mail warnings are preserved. Indexing, preview and automatic deployment remain off. Technical production release is accepted in step16 and the dated release receipt; the human/provider/device limits above remain separate.

Staging release follow-up30October: automatic desktop/phone filters and original421 article/885 media/441 page HTTPS checks pass on186c2da. The unchanged performance gate exposed late discovery of the Home CSS hero (mobile LCP median2708ms, target2500ms). D2-014 preloads the same existing decorative asset from the server-rendered Home; no visual, provider or data change. New source/build/CI/staging/performance acceptance is required; production remains41e7c2e.

Additional cold-visitor diagnostics: Topic has the same CSS-asset discovery delay; preloaded existing contours. Global Watch LCP is the consent banner arriving after its client policy request. Render its existing validated cookie/banner state on the server while keeping optional features and choice actions fail-closed until policy confirmation. Article reader independent profiles now load alongside recommendations, and React request-scoped cache deduplicates metadata/body article reads without cross-request caching. The staging robots audit also lacked normal Basic authentication in its protocol fetch; repair benchmark authentication, never the staging access gate or assertion. The prior H33 retained-session report is not cold-visitor proof.

D2-015 second staging pass on70d964d: twelve actual cold-visit audits meet performance/accessibility/timing/SEO targets; console gate catches the Topic ad selector explicitly omitting same-origin staging Basic credentials. Align only that public GET with existing same-origin impression transport. Selection remains contextual and measurement remains consent/authority/token gated. New source and console acceptance required; no assertion waived.

Final 30 October acceptance: all four production apps are healthy on e3e1e370, with the same tree as staging cd75d31. Twelve cold mobile audits pass unchanged timing, accessibility, console and technical SEO gates, using normal staging authentication and no preaccepted consent. Median performance is 98–99, accessibility 100 and maximum CLS 0. Aggregate SEO 69 remains expected with noindex. Both environments pass 421 original articles, 885 assets and 441 page reads. Live desktop and 375 px checkboxes change actual results 4→0→4 without Apply; mobile Done only closes. Home and globe phone layouts have no horizontal overflow. Screenshots 124–128 extend the private journal; sampled states do not establish full physical-device/assistive acceptance. Recovery, original data/configuration and scoped cleanup pass. The dated initial failures above remain historical evidence.
