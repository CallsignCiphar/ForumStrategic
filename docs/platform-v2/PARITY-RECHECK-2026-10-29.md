# V1 to V2 parity recheck —29October2026

No V1 capability removal was found in the reviewed inventory. This is local implementation and test evidence, not blanket production or every-state visual acceptance. Baseline: `276b07a2fa9c7a1f25bc1351e0b5d75e3a9c3b5c`. Branch: `Yaseen/v2-ui`. Production and staging are untouched; indexing/preview remain off.

## What was compared

All 439 existing four-app page/route files remain, including 110 primary website page templates. The 553 protected backend source/contract/schema files retain their behavior except the previously verified current-authority export correction. Changed UI components were compared for hrefs, API calls, event bindings, permission conditions, data fields and advanced editor actions. CSS visibility/position changes were checked separately. All 93 supplied requirement mappings have an explicit family and module receipt in `REQUIREMENTS-PARITY.json`; V1-only features remain listed in `V1-FEATURE-PARITY.json`.

| Capability family | Supplied requirement IDs | Fresh regression coverage |
|---|---|---|
| Visual identity | 1,2,11,86 | Source/native/document controls |
| Public navigation | 3,81,87 | legacy-boundaries, page-cms-expanded |
| Homepage and curation | 4,5,6,7,9,10,62 | home, featured, newsroom |
| Coverage globe and Global Watch | 8,13,84 | coverage, coverage-health, globe-management |
| Taxonomy and public listings | 12,75,77,78,80 | taxonomy, tags, public-browse, catalogue-listings, discovery |
| Reports | 14,49 | report-publication, public-browse |
| Research discovery | 15 | public-browse, publication |
| Signup and applications | 16,17,18,19,20,26,27,28,29,52 | identity, auth-links, role-applications, application-review, application-files, application-editing, application-sample |
| People and permission hierarchy | 21,22,23,24,25,30,31,32,33,34,53,54,55,56 | roles, user-administration, user-directory, user-management, account-ban |
| Contributor workspace | 35,36,37 | portal-overview, readership, contributor-design, submission-list-design |
| Editors, files and previews | 38,39,40,41,42,43,69,79 | rich-editor, manuscript-editing, editor-metadata, editorial-preview, documents, upload-ingress |
| Editorial queues and peer review | 44,45,46,47,48,57,58,59 | editorial, publication, lifecycle, submission-validation, workspace-restrictions |
| Featured scheduling | 60,61 | featured, scheduling |
| Analytics and exports | 50,51,63,73 | analytics-design, admin-overview, admin-overview-export, readership, most-read-scope |
| Newsroom | 64 | newsroom |
| Campaigns and reservations | 65,66,67,68 | advertising |
| Enquiries and corrections inbox | 70,71,89 | inbox |
| Append-only activity log | 72 | activity-log |
| Institutional and policy documents | 74,82,83 | page-cms-expanded, page-cms-legal |
| CMS, assets and version history | 76,91 | page-cms, page-cms-expanded, page-cms-legal, media-library |
| ID cards | 85 | id-cards |
| Videos and social consent | 88,90 | videos |
| Existing hosting architecture | 92 | health, operations |
| Specifications and flow documentation | 93 | Source/native/document controls |

Co-author consent/invitations, account export/deletion requests, MFA recovery/session revocation, notification preferences, saved views/bulk operations, private scanner-backed files, scheduling/concurrent edits, citations/social consent, corrections/retraction/restoration, retained previews and independent blind review also remain. The retained Portal and CMS compatibility apps are active dependencies and have not been removed as abandoned code.

## Regressions repaired

1. Homepage Research and research-process switches work independently again, including title/action visibility, correct heading levels and consistent title spacing/typography at either level. The failing case was reproduced before repair;61 checks now pass.
2. CMS Save/Publish were physically covered by the new phone navigation. CMS, settings, campaign, publication, application and review bars now clear its measured inset. Review links also align with the tablet sidebar. Actual hit tests and native saves confirm the fix at320/375px, with768px review checks.
3. The real Chrome session hid required campaign fields under the generic `.ad-two` class although app CSS specified a grid. Renaming only the internal campaign field layout restores Brand/number/contact and schedule/creative controls without disabling browser protections. A real disposable draft save and available-window/cancel story pass. The browser/filter origin is an inference; the hidden fields and the repair were directly observed.
4. Published document metadata hid editable eyebrow text. Both now render; the owned CMS publication regression passes.
5. About's editable accent was omitted and clearing its optional eyebrow displayed fallback text. Both controls are restored while its V2 mission headline and editable title breadcrumb remain. Public assertions now use this explicit heading mapping and check the rendered policy summary in its V2 header.

6. A recovered reader repeated its identical cover as the first body figure. Presentation now omits only a proven exact leading duplicate for recovered articles. It keeps differing captions/credits, infographics/downloads, wide/full and later images. Stored blocks/indexes, headings, ad placement and original files are unchanged. Eight preservation cases and native375/1280px checks pass; search→article→Share/Escape also passes.

The small additional-role grammar error and superseded contributor-layout selectors were also corrected.

## Verification and preservation

All 81 existing functional/API suites passed in the modes appropriate to their contracts. Initial failures caused by the old card DOM assertion, incorrect login server mode and a missing retraction prerequisite remain documented in private logs. The updated card test allows exactly the two intended first-party support links while preserving noindex/noarchive, no publication chrome, no private data and scan/access assertions. No product permission, MFA, CSRF or anti-bot rule was relaxed.

The fresh whole-route check exercises269 private method exports with478 anonymous/reader requests.400/404 validation-first results are not treated as proof of valid-resource authorization; the module suites cover actual ownership, ranks, MFA and current-authority cases.

The final public crawl covers473 pages, all421 original article URLs, all885 exposed image/PDF assets and421 recovered redirects. SEO performs9456 checks over487 pages with indexing off. Public document checks compare all policy/process text, contents targets, summary, metadata and real404/guarded boundaries. All 35 focused local units and typechecks for all four apps plus shared contracts pass; the final frontend production build passes. The actual fresh-schema CI contract also passes locally:66 migrations, unchanged repeat,76 checks and22 public template/541 complete-document assertions. Local unit/types/build receipts remain distinct from Lighthouse or field performance.

The 421 original article rows retain checksum `21dcaaaa3dc99f3940f35f8deb3b2297`. Original dates and article data are unchanged. Only guarded local fixtures were created; their accounts, drafts, private test files and never-activated campaign were removed. The audit log remains append-only. No schema, production database, archive rewrite, real outgoing email or browser security-setting change occurred.

## Remaining acceptance

No known V1 feature is intentionally missing from V2. Final human credential/legal/MFA, real provider and physical device/assistive checks are still separate. Some 144 reference variants have shared-template/API coverage rather than a distinct accepted native image; owner visual review remains explicit. V2-D01's prototype-only card identity/expiry/printed-number lookup is an additional product/privacy decision, not lost V1 functionality.

GitHub runner21 was observed online/idle during this recheck. Earlier V2 CI built all four images but failed the old body-only policy-summary assertion; the corrected renderer test checks the explicit V2 header location while retaining full document checks. The containing feature commit must receive its own six executed CI jobs before any future merge. No deployment or merge is performed here. Review V2 locally before authorising isolated HTTPS staging and later production acceptance.

CI checkpoint: runtime`a338ba6` passed both [push40824528211](https://github.com/yaseenayub97/ForumStrategic/actions/runs/40824528211) and [PR40824536633](https://github.com/yaseenayub97/ForumStrategic/actions/runs/40824536633), all six actual jobs/required steps each on runner21. The containing documentation-only receipt has no runtime change and must receive its own CI before any future merge. This does not grant owner/staging/production acceptance.
