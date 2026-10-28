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
- All four apps build and typecheck.26 UI/SEO/security units,12 release/merge-control Node tests,10 runner-control tests,12 request-parser assertions,30 public-profile projection checks and62 analytics calculations pass. The dependency audit reports no known vulnerabilities. Current-branch CI is blocked before execution: runner21 is offline and bounded SSH/website/API connection probes time out from here. `CI-STATUS.json` records the observation; no VPS restart or configuration change was attempted.
- Compressed article scripts are162,927bytes against the170,000-byte budget; deferred globe geometry is125,919bytes against150,000. This is an HTTP payload check, not a new Lighthouse/field-performance claim.

Native screenshot capture is not the same as individual visual acceptance. Some source status variants share reviewed components/API state coverage without a separate native image. Human-only password entry, final legal acceptance/MFA enrolment, actual assistive/device checks and a fresh HTTPS staging Lighthouse run remain explicit. Historical V1/provider/performance timestamps have not been refreshed as V2 proof.

## Intentional prototype differences

The prototype's card holder/name/photo association, expiry policy, public profile-to-card link and lookup by a printed card number are not existing V1 features. They require an agreed card data/lifecycle/privacy scope. V2 preserves the working opaque QR verification, activation/deactivation, first-scan edit lock, scan statistics and staff permissions; it does not invent identity or expiry data. Prototype-only people, counters, office details, social accounts and fake state controls are replaced with actual configured data or genuine empty states.

## Next owner steps

Restore VPS/provider connectivity and the existing isolated runner so exact-source CI can execute; keep paid usage and release automation unchanged. Review the local V2 appearance and the stated card differences. Native final new-password/account-agreement/MFA steps need the owner when requested. After approval, accept this exact source on isolated HTTPS staging, re-run the unchanged performance/provider/owner acceptance gates, and decide whether to promote. Production rollout and indexing activation are not authorised by this local work. No automated release setting has been enabled.

Final compatibility QA also corrected Portal/CMS sign-in landmarks and visible page headings, phone controls and remaining legacy interaction tints. Anonymous compatibility entry screens are captured separately.
