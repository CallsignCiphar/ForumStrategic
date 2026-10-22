# Independent performance, browser and accessibility pass — 23 October 2026

Work began 22 October from4524767 on `Yaseen/platform-v1`. Current evidence: [machine-readable receipt](independent-browser-performance-verification.json), [navigation measurements](performance-checkpoint.json), [implementation ledger](IMPLEMENTATION-PROGRESS.json). This is scoped local verification. The replacement is **not launch ready**; production is unchanged.

## Completed fixes and verification

1. Patched all four apps from Next.js 16.4.0 to 16.4.1 after independently checking the maintainer advisory. The final registry report has zero known advisories. All four production builds/typechecks pass. The separate controller draft receives the same patch plus the already-verified retired-loader esbuild override; no application redesign is included there.
2. Home now performs independent public reads concurrently. The interactive map stylesheet loads with the already deferred globe, removing its extra initial stylesheet request. Lightweight preview dimensions/recovery styles remain in the initial CSS. Desktop/375px scrolling, map controls and runtime reduced motion pass; public snapshots, typography and archive dates are unchanged.
3. Campaign recovery feedback now stacks readable paragraphs and the recovery action with a 24px following-panel gap. Two real loopback fault tests dropped a201 response after the API committed; keyboard recovery found the same campaign and preserved edits made after the loss. Independent SQL proved exactly one row for each attempt.
4. A campaign sticky save bar clipped its button below a long heading on320x500 screens. On short viewports it now remains in document flow. Keyboard access brings the complete button into view and save succeeds;375x844 retains the complete bottom action bar.
5. Shift+Tab from a dialog step heading escaped to browser controls. Reproduced twice, then fixed shared focus handling for programmatically focused headings/error containers outside the normal tab stops. Actual backward/forward wrapping and Escape-to-trigger pass in Chrome.
6. A null current-user response after Safari MFA exposed a raw TypeError. Sign-in now shows focused cookie recovery guidance. Safari has no retained session on this local HTTP host; secure-cookie refusal is the likely explanation, to confirm on HTTPS. Secure/HttpOnly/SameSite protections stay intact. This is recovery acceptance, **not** a claim of completed Safari authentication.

Native file-picker testing rejected an800x600 image, accepted scanned970x250/320x100 artwork, required alt text, previewed it and saved a private draft placement. Firefox existing-password/MFA sign-in passed; a viewer has disabled fields/no write controls, and a copied create URL returns to the permitted workspace. Actual200% zoom was inspected and reset. Safari's public coverage list and empty/filter recovery render. The375px public menu has spaced controls and bottom actions; Escape dismissal was checked, without claiming new full screen-reader certification.

## Navigation measurements

Native Chrome Incognito DevTools, Lighthouse13.4.1, mobile simulated Slow4G, current local production build over HTTP. One current sample per page:

| Page | Performance | Automated accessibility | Best practices | SEO | FCP | LCP | TBT | CLS |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| home | 93 | 100 | 100 | 69 | 0.96s | 3.24s | 8ms | 0 |
| article | 95 | 100 | 100 | 69 | 0.91s | 2.93s | 7ms | 0 |
| topic | 91 | 100 | 100 | 69 | 0.96s | 3.48s | 15ms | 0 |
| global-watch | 93 | 100 | 100 | 69 | 1.21s | 3.25s | 33ms | 0 |

The nine actionable SEO audits pass on all four pages. Aggregate SEO69 includes the intentional noindex failure; indexing stays off. FCP/TBT/CLS and automated accessibility meet the configured limits, but **all four local LCP values exceed 2.5 seconds**. Three-run HTTPS staging medians, physical devices, full assistive-technology signoff and field measurements remain open. Scores are lab samples, not field INP or a universal accessibility certificate.

Home baseline was 93 / 3.257s LCP; the first optimized sample was 94 / 3.088s, and the final sample 93 / 3.237s. The accepted code removes a real request/waterfall, but these samples do not prove a statistically reliable score improvement. Initial modern article JavaScript is 162,817 gzip bytes (limit 170,000); deferred geometry 125,919 (limit 150,000). The initial Home does not inline geometry.

Two experiments were rejected: generated CSS inlining omitted the CSP nonce and expanded HTML from about 302 KB to 700 KB; removing Inter preload made FCP/LCP worse. Both are reverted. No security policy, design font or threshold was weakened.

## Regression and cleanup evidence

- 21 existing workflow/SEO units; 257 advertising, 65 account-security, 269 cross-app strict-header and 180 consent assertions pass.
- 9,456 read-only public HTTP assertions across 487 URLs include all 421 original article headlines, timestamps/schema, metadata, status codes, image alternatives and noindex.
- All four app builds/types and current payload budgets pass. Final source-bound evidence controls and GitHub CI are recorded separately; prior CI never approves new source automatically.
- The first broad advertising run correctly hit the still-saved browser draft reservation. After exact fixture cleanup the serial rerun passes. This was test isolation, with no production logic bypass.
- Independent post-cleanup SQL/filesystem checks confirm removal of 2 QA users, 2 campaigns, 2 creatives/physical files, their sessions/grants/outbox and the private credential block. Append-only audit history is retained. All421 original full rows retain checksum `21dcaaaa3dc99f3940f35f8deb3b2297`.
- The temporary loopback fault proxy/API 4010 is stopped; normal API 4000 and current website 3001/legacy Portal 3002 / CMS 3003 are restored. Motion/focused-page emulation and zoom were reset.

Full Lighthouse reports, selected inspected screenshots and the bounded fault harness are private in `reviews/performance-browser-2026-10-23` in the working folder, with hashes in the receipt. No screenshots are shared in chat or uploaded to a public reporting service. No raw passwords, authentication codes or tokens are included in the retained selected screenshots/receipt.

## Work that needs owner/external action

The source ledger remains 114 accepted / 1 intentional override / 16 Open: 8 signup/verification/forgot states, 4 reset/invitation/MFA/backup states, and 4 public enquiries. They are implemented flows awaiting exact provider/human acceptance, not 16 unbuilt features. Native profile and advertising chooser tests are completed within their stated scope and must not be listed again as wholly untested.

1. Provide verified Resend sender/domain configuration, signed event secret, monitored receiving/reply addresses and domain-bound Turnstile keys. Then perform real challenge/mail delivery, Gmail SPF/DKIM/DMARC and bounce/complaint/removal acceptance.
2. Complete the final human new-password, agreement acceptance and authenticator/recovery-code steps when the forms are prepared. The earlier reset function passed; its post-cosmetic exact success frame still needs that acceptance.
3. Supply an independent authorized reviewer and a supported production approval mechanism. GitHub previously rejected required production reviewers for this private-repository plan. Drafts stay unmerged and automatic-release flags stay off.
4. Approve the isolated staging/operations setup: separate PostgreSQL/data/media/secrets/scanner/private mail catcher, HTTPS hostname outside the production cookie suffix, encrypted offsite backups/WAL recovery, monitored alerts and a named operator. Stage uses captured mail and can precede live provider activation once review/release gates allow it.
5. Resolve the owner/legal/editorial decisions in [OWNER-DECISIONS.md](OWNER-DECISIONS.md): licence, verified registrations, public counts/badges, naming/deletion/geography, institutional facts/funding, advertising/categories/length/targeting, retention and social inputs. Unverified facts, rights, geography and historic metrics are never invented. Optional video catalogue/other social/GeoIP activation remains optional and hidden when unconfigured.

Engineering acceptance continues after the isolated HTTPS environment exists: repeat full cross-engine authenticated stories, close the measured LCP gate, run the 3-sample mobile suite and complete device/assistive and rollback/drain acceptance. Legacy Portal/CMS, applied migrations and archive/import utilities remain necessary until verified cutover. `ALLOW_INDEXING=false` and `NEXT_PUBLIC_SHOW_PREVIEW=false` throughout.

Implementation `c740208` passes [push CI39843572611](https://github.com/yaseenayub97/ForumStrategic/actions/runs/39843572611) and [PR CI39843581744](https://github.com/yaseenayub97/ForumStrategic/actions/runs/39843581744), all six jobs each. [Exact source acceptance](independent-ci-verification.json) includes fresh migrations/API boundaries and all four Docker builds. Receipt-only follow-ups retain required CI; this does not close performance or launch gates.
