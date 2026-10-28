# PSF launch hardening — 28 October 2026

The new technical changes are verified locally and await their own protected CI/staging release. The production site remains on the source recorded in H25, and indexing/preview/automatic releases remain off. The owner confirmed successful production MFA/Admin access; enrolling the owner is no longer an outstanding task.

## Completed technical work

- Replaced nine full-catalogue reads plus the menu feature read with one fresh public navigation projection. The header payload is **5,547 bytes instead of 578,642 bytes** (99.0% less catalogue JSON). Counts, labels, current-publication visibility and editorial feature overrides are preserved. The Topics directory now requests at most three current previews per topic. Machine-reader exports still retain their required full catalogue; the obsolete menu calculation path is removed.
- Added Settings → Operations → Email failure review for current Super Admins with mandatory MFA. Only expired, unsent, terminal failures with no provider acceptance qualify. A revision check, row lock and fresh authorisation prevent stale/concurrent/forged changes. Review appends an audit receipt, retains the original delivery row and shows reviewed history separately. It sends, resets and deletes nothing. It is not yet deployed and no production failures were acknowledged.
- Checked 44 public page/viewport combinations plus the operations/dialog states at desktop, tablet,375px and320px; short dialogs also use320×500. Fixed crowding in the new confirmation, checked reachable48px actions, visible initial/follow-on focus, Escape/trigger restoration, paging and actual request-failure/retry behavior. Selected screenshots were inspected privately; none are committed or shared.
- Completed actual mobile Topics → Defence → Air navigation and query → published-article search. Current dates, public counts, archived content and noindex remain intact. No WCAG2/2.1 A/AA violations were reported by axe4.11.0 in the tested screens/states; this is scoped automated evidence, not a full conformance declaration.
- Added regression coverage and kept it in required CI. Private browser session/evidence folders are excluded from Git and Docker build contexts. Current deployment/provider/MFA records are reconciled; dated receipts and the16 source states retain their scope.

## Verification

The [sanitized receipt](launch-hardening-verification-2026-10-28.json) records **885 HTTP/API assertions**, **216 browser assertions**,26 workflow/SEO/navigation unit cases,12 bounded-body checks,30 private-preview checks and62 analytics checks. All four app builds/typechecks, dependency audit (no known vulnerabilities) and payload budgets pass. Article initial JavaScript is162,817 gzip bytes (170,000 limit); deferred globe geometry is125,919 (150,000 limit). Release-control and source-evidence checks also pass against the final binding.

The original local **45 users/425 posts** and full-row fingerprint were restored exactly after removing only owned fixtures. All **421 archive rows** retain their original digest. Production database/articles/mail were not modified.

### Local full HTTP timings

Three same-method samples per page on a shared Mac; these include the complete response and are not Lighthouse LCP or field INP.

| Page | Before median | Final median |
|---|---:|---:|
| `/` | 188 ms | 98 ms |
| `/topics/defence` | 170 ms | 84 ms |
| `/research` | 147 ms | 78 ms |
| `/global-watch` | 152 ms | 67 ms |

The mandatory three-run HTTPS staging performance gate remains. Historical23October LCP2.9–3.5s has not been relabelled as passing. Native Chrome was in active use, so the independent automation used a separate QA browser.

The unknown-publication HTTP regression initially found a local harness issue: binding the Next server to127.0.0.1 normalised its rewrite host tolocalhost and caused a cross-host200. The live site correctly returned404. Canonical `www.localhost` binding restores real404/410/503 behavior;206 publication-freshness checks pass. No speculative production routing patch was introduced.

## Production and remaining work

Pinned SSH login succeeded. At12:37:50UTC, all four PSF app containers and the production scanner reported healthy, root disk use was9%, available RAM5.8GiB and one-minute load0.06. This is a dated observation, not a permanent live-health guarantee. The private07:31UTC operations receipt remains degraded for two historical expired messages; current private worker health was not inferred from the container check.

No Resend webhook is registered. The correct production URL and nine supported delivery/suppression event types are prepared in the logged-in account. Adding it creates a new persistent signing credential, so browser security requires action-time confirmation; its secret must remain in encrypted API runtime settings. No open/click tracking or extra email test was enabled.

The engineering work still needs protected CI, exact-source HTTPS staging/performance acceptance, remaining real-browser/device/assistive checks and any subsequent production promotion. Indexing stays off. Actual expiry review happens only after an accepted deployment and investigation.

Owner input is needed for the webhook credential confirmation; who monitors the published role inboxes; provider/legal/mailbox-retention approval; the research licence, account-erasure/audit-retention and advertising choices for activated modules; an offsite backup/PITR destination and alert contacts; and human credential/agreement/authenticator steps for real signup/invitation acceptance. The owner’s own MFA setup is complete. Optional ISSN/DOI, About facts, advertising kit and additional social/API credentials can remain hidden/unconfigured until verified; they are not missing core implementations.
