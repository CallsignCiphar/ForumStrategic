# Production handoff — 27 October 2026

The latest application code is live on the purchased domain. Following the27October initial cutover, all four existing Coolify apps now run `fa499a86e0434ab059f93a13fc17573d081f254f`, accepted by main CI40649578485 and the same-tree four-app staging release after PR17/18. Automatic release flags and direct Coolify push deployment remain off. The original cutover receipts retain their original dates/source; the current provider/layout rollout is recorded in `turnstile-source-deployment-2026-10-28.json`.

| Entry | Address |
|---|---|
| Website | https://www.forumstrategic.com/ |
| Unified Admin / cards | https://www.forumstrategic.com/admin/id-cards |
| Unified contributor Portal | https://www.forumstrategic.com/portal |
| API readiness | https://api.forumstrategic.com/v1/health |
| Legacy Portal / CMS | https://portal.forumstrategic.com/login / https://cms.forumstrategic.com/login |

The root domain redirects to www. The research hostname retains valid TLS and permanently redirects to the main site's research routes. Production has no staging Basic Auth gate. The existing production Admin account/password are preserved in the ignored0600 `deploy/production-access.local.md`; do not copy the testing credentials. The owner confirmed production authenticator enrolment and successful Admin access on28October in this task. Other staff must complete their own authenticator/recovery setup and any current-agreement prompts before using protected tools. No owner password or MFA was changed by this rollout.

`ALLOW_INDEXING=false` and `NEXT_PUBLIC_SHOW_PREVIEW=false` remain build/runtime values. Robots disallows all crawlers. Do not enable indexing as part of testing.

## What was preserved and verified

- The original PostgreSQL resource/database `psf`, users, session encryption secret, Resend credential, revalidation secret and volumes `psf-articles` / `psf-media` remain. The421 original article fields/dates retain fingerprint `96e6fcf8ee0266609455249e75acbc96`; added columns are excluded from this pre-upgrade projection comparison. No reset, seed or archive replacement ran.
- A fresh encrypted database/article/media checkpoint contains3223 payload files. A separate scratch restore matches the originals; upgrading8→66 migrations twice preserves them and least privileges. Both VPS and Mac encrypted copies pass ciphertext/decryption/file-manifest verification. Private recovery instructions/password are in ignored0600 `deploy/production-recovery-2026-10-27.local.md`. The existing daily maximum30day pruning now includes dated encrypted checkpoints; the downloaded operator copy must also be removed by26November2026. A verified local copy is not scheduled offsite/WAL/PITR infrastructure.
-231 HTTP checks pass, including96 source-declared anonymous Admin read boundaries, protected UI redirects, real API proxies, CSRF denial, three original PDFs, eight image samples, canonical/permanent redirect chains and noindex. Some legacy trailing slashes receive308 normalization before the301 mapping. The packaged archive audit checks464 rendered image placements with zero broken files.
- Selected live Chrome states at320/375/768/1440/1728px show no horizontal overflow; mobile navigation actions remain at the bottom. Research/article layout, map controls, fail-closed registration and the actual Admin sign-in redirect were inspected. Viewport overrides were reset and the production sign-in page was left ready. No screenshots are attached to this handoff.
- Initial modern-browser article JavaScript is162817 gzip bytes against170000; deferred globe geometry is125919 against150000. This is a payload measurement, not a Lighthouse, field INP, real-device or full Figma acceptance.
- Dedicated private ClamAV passes clean/EICAR checks and its actual pinned image digest is verified. All15 workers are healthy. All16 observed unrelated workloads started before this rollout; none was restarted by the deployment.

## Remaining acceptance and owner input

1. **Staff browser flows (H22):** the owner confirmed successful production MFA/Admin access on28October. Full real invitation/card issuance, private identity-file access, editorial/reviewer and export acceptance remains. No extra privileged QA identity was created and no staff guard was bypassed.
2. **Production Turnstile (H25):** connected on27October. The real Managed widget permits only www.forumstrategic.com; apex/research forms redirect there. Pre-clearance is off. API and rebuilt client configuration are accepted, and missing/invalid/dummy tokens are rejected. The owner confirms private-window widget Success. A native Incognito reserved-address POST accepts a real token and shows the neutral confirmation; the screenshot was inspected privately. Resending the captured successful request returns400, confirming live spent-token rejection. Full signup/reset/enquiry delivery remains separate. The compact-widget sizing fix is deployed onfa499a86 after staging and all required CI. Activation is complete (H25). See `turnstile-verification-2026-10-28.json` and `turnstile-source-deployment-2026-10-28.json`.
3. **Email acceptance:** transactional Resend configuration is retained from the earlier verified connection, and the v1 signed feedback webhook is now enabled with its real signature boundary checked (H27). Role inboxes/senders, actual provider-linked delivery/bounce/complaint/suppression-removal and signup/reset/invitation/public-form delivery still need their intended live tests. No new production test email was sent. Provider/DPA/mailbox-retention review remains owner work.
4. **Historical outbox warning (H24):** two expired messages inherited from the old system remain unsent terminal failures. At the last recorded private07:31UTC28October observation, operations returned503 for that reason; all15 workers and other queue delay counts passed. The later pinned-SSH container/resource observation is separate. Do not resend stale links, delete rows or reset health to hide this. Resolve it through a deliberate auditable operations path.
5. **Operations / release acceptance:** named alert/recovery contacts, real alert delivery, scheduled encrypted offsite storage, seven-day WAL/PITR recovery and the full staged Lighthouse/cross-engine/device/assistive suites remain. The manual technical rollout does not supply a successful automated same-tree staging-performance gate or authorize automation.
6. **Legal and editorial:** owner/counsel review remains. Historical source media, explicit credits and classification/geography gaps remain visible in the archive audit:158 articles lack a card image,586 source assets were unrecovered,461 rendered placements lack explicit credits,211 need classification review and421 have no confirmed location. No images, credits, countries or current dates were invented to fill those gaps. Existing public content renders from available verified assets.

Evidence: `production-deployment-verification-2026-10-27.json`, `production-http-verification-2026-10-27.json`, `production-browser-verification-2026-10-27.json`, `production-payload-verification-2026-10-27.json`; STATUS H21–H25. These are point-in-time receipts, not continuous monitoring or whole-platform launch sign-off.

## 28October technical follow-up

The owner MFA/login step is complete by direct confirmation. The current local launch-hardening branch adds compact public navigation/Topics reads and an auditable expired-mail review; it has not replaced the production commit above. See `platform-v1/LAUNCH-HARDENING-2026-10-28.md` for exact scope, verification and remaining decisions. Historical production receipts and the16 unaccepted source states retain their own scope/date.

## 28October signed delivery feedback follow-up

The approved webhook is enabled. Its new signing secret is encrypted, API-runtime-only, absent from builds/preview/shared settings, and its temporary handoffs are removed. Only the API reloaded, on existingfa499a86; all four app sources and other settings are unchanged. The real HTTPS endpoint accepts the signed ignored canary and denies signature/media/size negatives. No message was sent and no event was stored. At14:25:34UTC all15 workers were healthy and the421 full-row archive digest/four accounts were unchanged; operations503 still reflects two historical expired messages. This configuration acceptance does not accept real provider-linked message delivery, the new local hardening source or the full launch. Receipt: `production-email-feedback-verification-2026-10-28.json`.

## 28October candidate acceptance (H28)

The latest hardening candidate is accepted on all four isolated staging apps at79325229 after both six-job head/merge CI runs, unchanged native all-resource preflight,18 new HTTPS boundary checks and12 passing configured lab audits. Median performance98–99/LCP1.861–2.178s, accessibility/best practices100 and CLS0; all nine technical SEO audits pass while indexing-off aggregate SEO69 remains explicit. WebKit/Firefox each pass195 additional assertions. Production application code remainsfa499a86; H27 signed feedback is live independently. Full authenticated/provider/native-device/recovery/legal acceptance and protected production promotion remain separate. Current report: `platform-v1/LAUNCH-ACCEPTANCE-2026-10-28.md`.


## 28 October CI admission blocker (H29)

Draft production promotion PR22 and evidence PR21 are prepared. Their latest recorded CI jobs did not start because GitHub’s account billing/spending gate refused them; the owner’s Actions budget shows Usage blocked. Earlier staging79325229 technical acceptance remains valid for its named source/scope. The owner selected a restricted self-hosted VPS worker (H30); its exact setup/routing still needs specific approval review and real required CI before promotion. No paid setting, protection, production source or indexing flag changed. `platform-v1/ci-availability-2026-10-28.json`.
