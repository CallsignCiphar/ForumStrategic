# PSF launch readiness — 19 October 2026

The replacement is implemented locally but **not launch ready**. Original database/articles remain intact. `ALLOW_INDEXING=false`, `NEXT_PUBLIC_SHOW_PREVIEW=false`; no v1 VPS rollout or merge to main/staging is claimed.

## Verified at this checkpoint

- All52 work packages and93 supplied requirement mappings remain tracked. The44 functional packages are implemented locally; Q01–Q08 remain acceptance/release gates.
- Human password reset succeeded: token consumed, zero active disposable-account sessions, return-to-sign-in navigation verified without reading the new password. Exact local fixture/mail cleaned.
- Graduated/professional application variants, private samples and all six card states have scoped browser/API evidence. Original421 archive rows/checksum remain unchanged after fixture cleanup.
- Feature checkpoint1ca1860 passes both GitHub CI runs39290015624/39290022332, all six jobs each. The deterministic isolated database startup regression passes20 checks and66 migrations locally/remotely. Bootstrap5d8364a independently passes both six-job runs.
- Recovery action placement passes a fresh website production build/four app typechecks, desktop/real375/320px Firefox keyboard/browser checks and Safari rendering. Codebc57705 passes push39291792416 and PR39291802333, all six CI jobs each. Any receipt-only follow-up also requires its own CI before merge.

- Admin overview source corrections and guarded CSV/PNG downloads pass195 overview +179 export assertions, actual browser downloads, failure/retry and320/375px permission/layout checks. Fresh76-check/66-migration smoke and final four types/API/website builds pass; exact frame acceptance remains tracked separately. Owned fixtures/downloads cleaned;421 originals unchanged. Evidence: [overview verification](admin-overview-export-verification.json).
- Receipt checkpoint182feaa passes push39292646625 and PR39292654384; overview code2d2764c also passes push39304067424 and PR39304367082, six jobs each ([exact receipt](admin-overview-ci-verification.json)). Later receipt-only heads remain subject to required CI and independent review.

## External launch blockers

| Gate | Current evidence | Needed to close it |
|---|---|---|
| Production email | Owner confirmed no provider; local Mailpit is not inbox delivery | Select/configure sender/provider, verified DNS, bounce/webhook and monitored receiving addresses; real Gmail delivery/SPF/DKIM/DMARC acceptance |
| Turnstile and public HTTPS | No configured widget/secret; actual production-mode recovery displays a focused verification-unavailable error | Domain-bound keys, HTTPS/proxy verification and actual human challenge acceptance; do not bypass checks |
| Protected release | Draft PR1/PR2 unmerged; strict independent latest-push review; private-plan production environment reviewer rule rejected422; both auto flags off | Independent authorized review plus a plan-supported protected production approval path; land only reviewed controller bootstrap first |
| Isolated staging | No accepted isolated VPS staging/TLS/provider environment or rollout | Separate PostgreSQL cluster/roles, volumes/secrets/scanner/private mail catcher and hostname outside production cookie suffix; authenticated preflight and exact-tree rollout |
| Operations | Restore/runbook controls prepared; external offsite/PITR/alert acceptance not complete | Encrypted offsite/WAL recovery rehearsal to a timestamp, scanner/worker/drain checks, monitored alerts and named operator |
| Owner/legal/editorial inputs | Unresolved owner decisions remain in OWNER-DECISIONS.md; no invented launch facts/providers | Confirm required licence/About facts/report categories/advertising and retention decisions; review policies and actual content/media rights |

## Acceptance work still required

Individual visual acceptance is deliberately separate from module implementation. Current131-frame ledger: {"Open": 114, "Accepted locally with documented typography/accessibility exceptions": 1, "Accepted locally with documented content/accessibility exceptions": 14, "Accepted locally with documented content exceptions": 1, "Intentional override": 1}. All105 prototype boards remain inventoried. The reset success handler is functionally accepted; its changed cosmetic completion still needs exact visual acceptance. Configured signup/OTP/terms, actual OS upload selection, broader physical-device/assistive-technology and all remaining source states must be checked. No blanket Figma-complete claim is made.

Performance still needs three mobile samples per page on real HTTPS staging, enforced payload/LCP/FCP/TBT/CLS/accessibility budgets and device checks. Current local lab observations do not close that gate. Keep legacy Portal/CMS until the new routes, data, migrations and rollback/recovery path pass cutover acceptance.

Archive editorial gaps are tracked separately: missing card artwork/classification/geography/credits and unavailable original assets require truthful fallbacks or editorial replacement. Do not alter original dates/body or label articles as recovered content on the public site.

Evidence: [implementation ledger](IMPLEMENTATION-PROGRESS.json), [screen ledger](screen-coverage.json), [current GitHub checks](github-release-verification.json), [human reset](auth-links-browser-verification.json), [current browser pass](auth-entry-browser-verification.json), [release gates](../RELEASE.md), [owner decisions](OWNER-DECISIONS.md).
