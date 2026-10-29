# PSF V2 local review

V2 is implemented on `Yaseen/v2-ui`, based on accepted staging `276b07a2fa9c7a1f25bc1351e0b5d75e3a9c3b5c`. Review it at http://www.localhost:3001/. Nothing from this branch has been merged or deployed. Production and staging configuration/data are untouched. `ALLOW_INDEXING=false` and `NEXT_PUBLIC_SHOW_PREVIEW=false` remain in effect.

## Compared with V1

The existing110 route templates and all existing capability families remain: archive/discovery/readers, public profiles, enquiries, signup/recovery/MFA, applications, contributor/report/research editors, co-authors, anonymous review, independent editorial decisions, version history, publication/scheduling/corrections/retraction/recovery, people/roles, analytics/exports, CMS/media/navigation/branding, taxonomy, newsroom, featured placements, advertising, Inbox, ID cards, coverage, notifications and operations. The retained Portal/CMS compatibility apps also build and use the V2 theme; they remain active code and have not been deleted prematurely.

The public website, authentication, contributor/reviewer workspace and Admin use one V2 palette, typography and control system. The homepage, policy reader, author profile and research status layouts are rebuilt around the reference. V1-only tools use the same theme. Permission-aware bottom shortcuts, safe-area spacing, compact phone table preferences, restored focus, readable status feedback and short-height navigation are included. Advanced editor tools, uploaded documents, private previews, saved views and recovery remain functional.

The421 original article rows retain the exact full-row checksum `21dcaaaa3dc99f3940f35f8deb3b2297`, matching the previous local preservation checkpoint. There is no schema migration, archive import, production write, password reset or outgoing real email. QA identities and public test content have been removed. The one backend correction rechecks export permission after a blocked SELECT and before a row-count-dependent error; its114-check regression passes.

## Verification

- All144 reference states captured at actual1280px and390px; individual mappings and evidence are in `COVERAGE.json`.
- All81 distinct existing API regression suites pass in their documented production/development modes, with real local PostgreSQL, Mailpit and ClamAV. No local Turnstile bypass is added to production mode.
- Native local evidence covers desktop/phone/tablet/wide/short-height layouts and the scoped interactive stories in `BROWSER-VERIFICATION.json`: navigation/focus, saved columns/views, draft/preview/revision restoration, reviewer draft/history/file isolation, requested revisions, application feedback/document viewer/access denial, cards/QR/scan locks/deactivation, campaign CSV export, publication delete/restore,404/410/503 and retry, and globe pause/resume/list access.
- All four apps build and typecheck.35 UI/SEO/hardening/reader units,12 release/merge-control Node tests,10 runner-control tests,12 request-parser assertions,30 public-profile projection checks and62 analytics calculations pass. The dependency audit reports no known vulnerabilities. The initial V2 observation recorded an offline runner. During the renewed29October audit runner21 was observed online; the containing new feature commit still requires its own executed CI. `CI-STATUS.json` preserves the historical observation separately. No VPS restart or configuration change was attempted.
- Compressed article scripts are162,927bytes against the170,000-byte budget; deferred globe geometry is125,919bytes against150,000. This is an HTTP payload check, not a new Lighthouse/field-performance claim.

Native screenshot capture is not the same as individual visual acceptance. Some source status variants share reviewed components/API state coverage without a separate native image. Human-only password entry, final legal acceptance/MFA enrolment, actual assistive/device checks and a fresh HTTPS staging Lighthouse run remain explicit. Historical V1/provider/performance timestamps have not been refreshed as V2 proof.

## Intentional prototype differences

The owner confirmed29October that public verification must exclude holder names and photos; the deployed page/API already do so. The prototype's expiry policy, private card-to-person association, public profile link and printed-number lookup are separate from that instruction and require an agreed card data/lifecycle/privacy scope. V2 preserves the working opaque QR verification, activation/deactivation, first-scan edit lock, scan statistics and staff permissions; it does not invent identity or expiry data. Prototype-only people, counters, office details, social accounts and fake state controls are replaced with actual configured data or genuine empty states.

## Next owner steps

Verify exact-source feature-branch CI on the existing isolated runner; keep paid usage and release automation unchanged. Review the local V2 appearance and the stated card differences. Native final new-password/account-agreement/MFA steps need the owner when requested. After approval, accept this exact source on isolated HTTPS staging, re-run the unchanged performance/provider/owner acceptance gates, and decide whether to promote. Production rollout and indexing activation are not authorised by this local work. No automated release setting has been enabled.

Final compatibility QA also corrected Portal/CMS sign-in landmarks and visible page headings, phone controls and remaining legacy interaction tints. Anonymous compatibility entry screens are captured separately.

## Renewed V1 parity audit

See [the29October recheck](PARITY-RECHECK-2026-10-29.md) and the93-row requirement matrix. It fixes the demonstrated CMS-copy/flag and mobile-action and duplicate-cover regressions instead of relying on route counts. All81 suites are freshly rerun, plus complete public/archive/media/redirect/SEO checks and the scoped native stories. Runner21 was observed online; the containing new source still needs its own CI. Earlier offline observations in this document are historical and do not describe the worker after this recheck. Owner/native/provider/device and rollout acceptance remain separate.

The renewed audit also reran the actual fresh-schema CI contract locally:66 migrations with unchanged repeat,76 API/privilege checks,22 public templates and541 complete-document assertions pass. Earlier remote CI failed the old body-only summary assertion; the explicit V2 header assertion now passes without relaxing document content or security checks. All439 app-root/nested page and route files are included in the source comparison.

## Executed CI checkpoint

Runtimea338ba6 passes both exact-head push40824528211 and PR40824536633: all six actual jobs each on the approved runner21, including all four deployable images and the fresh-schema/access checks. `CI-STATUS.json` records actual jobs and substantive steps. Earlier queued/failure observations remain historical. This containing documentation-only receipt does not inherit merge approval: verify its own latest CI before any future merge. No runtime, provider, infrastructure, production or indexing change is made by this receipt.
