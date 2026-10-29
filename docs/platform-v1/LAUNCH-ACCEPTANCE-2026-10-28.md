# PSF launch acceptance — 28 October 2026

The new hardening code is accepted on isolated staging `79325229`, with exact-head/merge CI and the full twelve-run HTTPS lab gate. Production application code remains `fa499a86`. The separately approved signed delivery-feedback connection is live in production (H27). Indexing, preview and automatic releases remain off. This is technical acceptance for the named scope, not whole-platform business acceptance.

## CI availability restored on the existing VPS (H29–H31)

The earlier evidence/promotion runs were refused before execution by the hosted account payment/spending gate. The specifically approved repository-only rootless worker now runs all required checks without hosted build minutes. Final staging `1161251` and main bootstrap `83a1e86` each pass six actual jobs for both push and PR events; the source/base/manual guard accepted before expected-head PR #23/#24 merges. Current reconciliation and later source commits retain their own actual CI requirement. Historical failure evidence remains [ci-availability-2026-10-28.json](ci-availability-2026-10-28.json); current worker/run/merge evidence is [self-hosted-ci-verification-2026-10-28.json](self-hosted-ci-verification-2026-10-28.json).

The owner explicitly approved GitHub Free/private with manual CI verification (H31); native branch/administrator enforcement is unavailable and is not claimed. No paid setting, repository visibility, application permission or indexing/automatic-release setting changed. The CI-only reconciliation does not refresh the runtime/source acceptance below. Current-tree staging, full authenticated/provider/native-device/operations and draft PR #22 production promotion remain separate under the release guide.

## Verified candidate

PR #20 head `4be0d31` passes all six jobs in run 40706542893; merged staging `79325229` independently passes all six in run 40707497105. The merge tree matches the reviewed source. All four native Coolify deployments finished in API → Portal → CMS → website order after unchanged release.mjs all-resource preflight over pinned SSH. The external Coolify API remains disabled. All existing staging environment/storage/access settings match their original fingerprints. Deployment and preservation receipt: [staging-launch-hardening-verification-2026-10-28.json](../staging-launch-hardening-verification-2026-10-28.json).

Eighteen additional real HTTPS checks verify 421 public navigation totals, at most three topic previews, anonymous review denial directly and through the actual proxy, sign-in redirects, real 404 responses, private testing gate and closed robots. Staging users/posts and the full 421-row archive digest match exactly before/after. Production still has its original four accounts and 421 full article rows with the same digest. At 15:17:30 UTC all eight PSF app containers were healthy on their expected pins. The separate 15:00/15:01 worker snapshots have 15 healthy workers in each environment; production operations returned 503 for two retained historical expiries. No message was sent, acknowledged or replayed.

## HTTPS mobile lab gate

Three runs per page, pinned LHCI 0.15.1/Lighthouse 12.6.1, actual deployed HTTPS content, no app account/login. The private testing gate remains in place. All existing configured performance/accessibility/console and nine technical-SEO assertions pass, without relaxed thresholds.

| Page | Median performance | Median LCP | Median FCP | Median TBT | Max CLS | Accessibility / best practices |
|---|---:|---:|---:|---:|---:|---:|
| Home |99|1.879s|1.274s|18.5ms|0|100 / 100|
| Article |99|1.861s|1.411s|18ms|0|100 / 100|
| Defence |98|2.178s|1.428s|12ms|0|100 / 100|
| Global Watch |98|2.019s|1.569s|86ms|0|100 / 100|

Aggregate SEO is 69 because indexing intentionally remains blocked. All nine independently actionable SEO audits pass in every run. The deployed article’s initial modern scripts are 162,817 gzip bytes against 170,000, and deferred globe geometry 125,919 against 150,000; geometry is not inlined into Home.

The accepted runner authenticates the real HTTP challenge before supplying the testing password only to public requests on the exact staging origin; other origins have that header stripped. An earlier harness attempt failed the robots audit because it prevented cached HTTP authentication. That attempt was excluded, the private harness was corrected and all 12 measurements were repeated. No application privacy/auth behavior or server gate changed. Full accepted reports are private, credential-redacted/scanned and excluded from Git/Docker contexts. No public upload or secret-valued Lighthouse settings remain in the accepted run.

This manual compatibility run is not an automated GitHub psf-release event. TBT is a lab proxy; no field INP, native Safari session, physical-device or assistive-use acceptance is inferred. The previous failing local checkpoint is preserved byte for byte in performance-checkpoint-2026-10-23.json. Its Lighthouse version, source and environment differ; no direct improvement percentage is asserted. Current receipt: [staging-performance-verification-2026-10-28.json](staging-performance-verification-2026-10-28.json).

## Cross-engine browser checks

WebKit 26.6 and Firefox 156 each pass 195 public layout/interaction assertions, 44 page/viewport captures plus a mobile-menu capture, and 11 scoped WCAG 2/2.1 A/AA axe checks. Actual Topics→Defence→Air and query→published article/Escape focus stories pass in both engines. Selected screenshots were inspected privately for narrow text, article/policy rhythm, section dividers, coverage layout and reachable bottom menu actions. Both engines have zero reported violations in the tested scope. Together with the existing 216 Chrome/Operations checks, 606 browser assertions are recorded. This does not relabel the 16 source states as accepted or claim full accessibility conformance. Receipt: [cross-engine-verification-2026-10-28.json](cross-engine-verification-2026-10-28.json).

## Cleanup and remaining acceptance

The disposable Lighthouse runner and six local helper files are removed. The two temporary Coolify helpers and six named host helper/receipt handoffs are removed. Three sanitized receipts remain in the existing private deployment journal; all eight managed env files retain root-only 0600 mode. QA browser sessions are closed; the disposable local monitor overlay was removed, and the local API restarted with its original configuration. Live data, backups, scanner binds and other projects remain intact.

Remaining owner input is concrete: who monitors privacy/legal/corrections/contact/advertising mail; provider DPA/mailbox-retention and activated-module legal/editorial choices; offsite/PITR storage region/retention/budget and alert/recovery contacts; approved real member/card data for issue/scan/revoke acceptance; and human password/agreement/authenticator steps for the remaining signup/invitation source states. Real provider-linked delivery/bounce/complaint/removal needs an authorised normal message or specifically approved live test; this webhook approval authorised no emails. The owner’s own production MFA/login and Turnstile verification are already complete.

Remaining release work is the full authenticated/provider/native-device acceptance and subsequent owner-verified production code promotion under the H31 process. This receipt does not waive those gates or enable automation. Optional social/API integrations, ISSN/DOI and unverified editorial material stay hidden/unconfigured until supplied. The existing website/Admin/API remain live on the purchased production domain.
