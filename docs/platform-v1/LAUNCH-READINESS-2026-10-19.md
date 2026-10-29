# Current28October2026 follow-up

Platform v1 is technically live on the purchased domain (H23/H25), and the owner confirmed successful MFA/Admin access. Full launch acceptance remains open. The latest local technical work and exact remaining blockers are in [launch hardening](LAUNCH-HARDENING-2026-10-28.md). The dated23October checkpoint below is preserved as history; its “no deployment” wording is not current status. Indexing/preview stay off.

---

# PSF launch readiness — 23 October 2026

Latest performance/browser evidence: [23October independent pass](PERFORMANCE-BROWSER-2026-10-22.md) and [receipt](independent-browser-performance-verification.json). Historical checkpoints below keep their own dates.

The replacement is implemented locally but **not launch ready**. The original database and articles remain intact. `ALLOW_INDEXING=false` and `NEXT_PUBLIC_SHOW_PREVIEW=false`. No v1 VPS rollout or merge to main/staging is claimed.

## Verified at this checkpoint

- All 52 work packages and 93 supplied requirement mappings remain tracked. The 44 functional packages are implemented locally; Q01–Q08 remain acceptance and release gates.
- Human password reset succeeded. Token consumption, zero active disposable-account sessions and return-to-sign-in navigation were verified without reading the new password. The account and local mail were cleaned.
- Private application samples, graduated/professional application variants and all six public card states have scoped browser/API evidence. All 421 original archive records and their checksum remain unchanged after fixture cleanup.
- Dashboard downloads pass 195 overview and 179 export API assertions. Actual CSV/PNG downloads, focused failure/retry, permissions, private country restrictions and keyboard table scrolling were tested. Fresh-database smoke passes 76 checks, all 66 migrations with no-op replay, 22 rendered templates and 539 document-body checks. [Overview evidence](admin-overview-export-verification.json).
- Overview implementation `2d2764c` passes push run39304067424 and PR run39304367082: six jobs each, including four Docker builds. Receipt checkpoint `f806ddd` also passes both six-job runs. [Exact implementation receipt](admin-overview-ci-verification.json). Subsequent source changes must pass their own checks.
- The latest local action-card correction matches the source's 28/32/13/12 px typography and x296/x316 alignment. Long labels, focus, keyboard activation and complete date fields pass desktop, 375 px and 320 px checks. The final website build and all four app typechecks pass; its fixtures were cleaned. [Scoped evidence](admin-action-card-layout-verification.json). Its actual b9fc559 push39310539991 and PR39310548442 each pass all six jobs. Later source changes need their own checks.

- Public shell/research follow-up corrects14 observed findings. Native1440/768/375/320px and actual tablet-menu, page2+hash return, article contents/return, footer focus and clean research empty state pass.430 CMS,91 default/history,37 guidance,269 headers,6 navigation tests, four app types and API/website builds pass; visual fixtures cleaned and421 originals unchanged. Research hub F-d644fb04 is accepted with documented exceptions; full Contact/Videos/library states remain open. [Scoped evidence](public-shell-research-verification.json). Public-shell/research checkpoint f7cf790 now passes actual push39324641766 and PR39324653709, all six jobs each; public-ui-ci-verification.json. Later source changes need their own CI.

- Catalogue follow-up passes95 API checks and actual native desktop/phone filtering, invalid-URL recovery, sticky actions and shared hub-card regression. Its exact fixture is cleaned. Full library frame/sidebar acceptance stays open, and its own CI remains required. [Evidence](research-catalogue-ui-verification.json).

- Document/intake follow-up fixes18 observed details/flows across11 screens;5 policy frames gain local acceptance. Four enquiry frames stay Open for real challenge/provider states.35 proxy checks,9 workflow/URL tests,91 defaults,22 templates/539 body checks, four app types and API/website builds pass. Public draft protection and safe configured-site intake are verified; fixtures cleaned and421 originals unchanged. [Evidence](document-intake-ui-verification.json). This exact commit still requires feature CI.

- Current source pass records **114 individually accepted frames,1 intentional override,16 Open**:92 of the original108 checks are closed.88 tracked corrections cover scoped ranking/search, profiles, identity, analytics, coverage, readers, contributor lists/dashboards and editors. Four actual viewport sizes and native focus/save/reload/paging/retry/version/citation stories are retained privately. [Frame ledger](design-frame-pass-2026-10-20.json), [contributor/reader evidence](remaining-contributor-reader-frames-verification.json).
- Current local regressions:14 serial production-HTTP suites pass, plus62 analytics,30 public-profile and88 rich-editor unit checks; all four app types and current website build pass.43 private-reader cases include controlled session revocation while preview is pending. All six current browser-fixture groups and their exact owned files/mail/downloads were cleaned; independent full-row checksum remains421/21dcaaaa3dc99f3940f35f8deb3b2297. [Regressions](design-checkpoint-regression-verification.json), [cleanup](design-checkpoint-cleanup-verification.json). This checkpoint still needs its own real feature CI.
- The remaining16 named states depend on configured verification/email or final human credential/agreement/MFA steps. Their underlying flows have scoped API/browser preparation evidence; they are not labelled missing implementation. Physical-device/assistive/other-engine/HTTPS performance, independent review, isolated staging and operational acceptance remain separate release gates. Exact next actions are in OWNER-INPUTS-2026-10-21.md.

## External launch blockers

| Gate | Current evidence | Needed to close it |
|---|---|---|
| Production email | Owner confirmed no provider; Mailpit proves local delivery only | Provider/sender account, verified DNS, signed delivery feedback and monitored receiving addresses; actual Gmail delivery with SPF, DKIM and DMARC passing |
| Turnstile and replacement HTTPS validation | Verification keys are absent; the replacement fails closed when verification is unavailable | Domain-bound keys, HTTPS/proxy validation for the replacement and actual human challenge acceptance |
| Protected release | Draft PR1/PR2 remain unmerged; independent latest-push review is required. The private-repository plan rejects production environment reviewer protection. Both auto flags remain off | Independent authorized review and a supported production approval path; land the reviewed controller bootstrap first |
| Isolated staging | No accepted isolated VPS staging environment or rollout | Separate PostgreSQL cluster, volumes, secrets, scanner, private mail catcher and HTTPS hostname outside the production cookie suffix; authenticated preflight and exact-tree rollout |
| Operations | Runbooks and restore controls are prepared; external offsite/PITR/alert acceptance is incomplete | Encrypted offsite backup and WAL recovery rehearsal to a timestamp, worker/scanner/drain checks, monitored alerts and a named operator |
| Owner, legal and editorial inputs | Open decisions remain in OWNER-DECISIONS.md | Confirm the required licence, About facts, report categories, advertising and retention decisions; approve policies and actual content/media rights |

## Acceptance work still required

The 131-frame ledger has **114 accepted entries with documented exceptions, one intentional override and16 open frames**. All 105 prototype boards remain inventoried. Scoped component verification does not approve an entire frame. The reset handler is functionally accepted; its changed completion styling still needs exact visual acceptance. Configured signup/OTP/terms, remaining source states, physical-device and assistive-technology checks remain open. Native profile-photo and advertising image selection/scan/save now have scoped receipts; do not treat those completed chooser checks as a general blocker.

Performance requires three mobile samples per page on real HTTPS staging, the enforced JavaScript/LCP/FCP/TBT/CLS/accessibility budgets and device checks. Current local observations do not close that gate. Keep legacy Portal/CMS until the new routes, data, migrations and recovery path pass cutover acceptance.

Archive editorial gaps remain: missing artwork, classification, geography, credits and unavailable original assets require truthful fallbacks or editorial replacement. Preserve original dates and body text; do not add recovered-content labels to public articles.

Evidence: [implementation ledger](IMPLEMENTATION-PROGRESS.json), [screen ledger](screen-coverage.json), [GitHub checks](github-release-verification.json), [human reset](auth-links-browser-verification.json), [release gates](../RELEASE.md), [owner decisions](OWNER-DECISIONS.md).

20 October remaining-frame checkpoint:21 exact local states now have independent source/screenshot/story evidence in [remaining-core-frames-verification.json](remaining-core-frames-verification.json). Profile native image selection/crop/scan/save/remove is verified; other document/file/credential/provider states retain their own gates. Analytics source/layout acceptance and further workspace flows continue. No production approval is implied.

Analytics source checkpoint:all six analytics tabs and the Visitors log now have individual local acceptance in [remaining-analytics-frames-verification.json](remaining-analytics-frames-verification.json).71 production HTTP,62 summary/plot and266 readership assertions pass, with actual CSV/PNG, paging, filter, outage/retry and keyboard recovery stories. These claims do not activate production datasets/providers or approve launch.

Coverage source checkpoint:four exact globe/list/selected/empty states are accepted in [remaining-coverage-frames-verification.json](remaining-coverage-frames-verification.json). Exact current-pose pause/list return, lazy mounting, pending filter/view URL agreement, short-screen drawer, copy and supported fullscreen enter/exit pass. Unassigned archive geography remains an editorial dependency.

Research/reviewer checkpoint:12 additional exact source states pass four viewport/native/API acceptance in [remaining-research-review-frames-verification.json](remaining-research-review-frames-verification.json). Saved-draft races, feedback anonymity, causal timelines, PDF pages/zoom/retry, full filtered review lists, revision response/reload and protected confirmation navigation pass. An owned research fixture remains for attachment/publication follow-up; current fixture cleanup and native final legal acceptance are not claimed.

Public source acceptance:12 exact Home/collection/reader/newsroom/failure states pass four real viewport screenshots and scoped native/API/HTTP tests in remaining-public-frames-verification.json. Corrected in-flight attachment guards and new immutable-prefix references pass separately. Fixtures are being removed, current combined regression/evidence/CI is pending, and remaining34 source states continue.

Notification source acceptance:two frames pass four viewport and native save/leave/stale/outage/read-state/pagination tests, including successful pending mutation across a filter change;86 notification and120 production-cookie security checks pass. Remaining32 source states continue. The exact research/public fixture was removed with independent421-row checksum proof. Notification/application fixture cleanup is scoped separately; no production launch is claimed.

Current research/public/notification checkpoint:473 public routes include every421 original article URL, and all scoped suites, current four-app types and website/API builds pass (research-public-notification-checkpoint-verification.json). Research/public fixtures and both notification generations are removed; two application groups remain active for continuing QA. Current feature CI is pending. No merger, staging rollout or production change is approved.

Remote checkpoint323a9e3 passes both push39525504411 and PR39525511690, all six jobs. The subsequent application/permission work is still in progress and must pass its own checkpoint; the earlier CI does not approve it.

Current application/overview source acceptance:104 accepted/1 override/26 Open;82 of108 baseline states closed. Six exact source states have measured four-size/native/API evidence (remaining-application-overview-frames-verification.json). Further auth,coverage/video/provider states remain agent-actionable; final native credentials/agreements and external launch controls stay separate.

Latest local application/overview checkpoint:all nine affected suites pass1,075 assertions, four app types/current builds and473 public routes pass. Both application browser groups are now removed;3documents/1photo, staff copies and local captured mail are independently cleared,421 full rows unchanged. Earlier notes describing these fixtures as active are historical. Native OS selection is now verified for both a synthetic profile photo and optional document; credential/legally binding final actions remain unclaimed. Current feature CI still must run.

Latest auth/media checkpoint:114 accepted/1 override/16 Open (92 of108 original checks closed). Eight runtime states plus two source reference boards are accepted in remaining-auth-media-frames-verification.json.708 API assertions,11 workflow units, four app types/current clean-data build,473 routes and exact eight-actor/settings/17-message cleanup pass.16 remaining source states need provider or human actions; broader release gates are retained. No unproven production readiness or deployment is claimed.

Verified implementationd1cfc04:push39545618109 and PR39545622589 each pass all six CI jobs, including every deployable Docker image. Current114/1/16 source acceptance and the exact input/release gates remain. The receipt-only follow-up changes no product source; the draft remains unmerged and no VPS deployment/indexing is enabled.

22 October local SEO/recovery checkpoint: `SEO-2026-10-22.md`, `seo-verification.json` and `seo-http-verification.json` record12 corrected blank descriptions, current pagination/sharing/schema metadata, permanent auth noindex and readable guarded404 documents.9,456 HTTP checks/487 URLs,21 units,1,483 scoped API/security assertions,22 templates/539 body checks, both changed builds and four types pass. A native Home snapshot passes6/6 applicable SEO,30/30 accessibility and4/4 best practices; full navigation failed with NO_FCP/background paint and is not accepted. All421 original rows/checksum and existing16 provider/human source states remain. Implementation `eea17a0` passes both six-job push39664475123/PR39664481098 CI runs; see [CI evidence](seo-ci-verification.json). Receipt-only/later changes need their own required CI. Independent review/staging/operations gates remain.
