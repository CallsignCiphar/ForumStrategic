# Production handoff — 27 October 2026

The latest application code is live on the purchased domain. All four existing Coolify apps run `898e5e4744c595d1cdfe4cdf48348ecf271140b2`, accepted by main CI40517217720 after PR6. This is the owner-authorised manual cutover; automatic release flags and direct Coolify push deployment remain off. This handoff records technical delivery, with the remaining launch acceptance below.

| Entry | Address |
|---|---|
| Website | https://www.forumstrategic.com/ |
| Unified Admin / cards | https://www.forumstrategic.com/admin/id-cards |
| Unified contributor Portal | https://www.forumstrategic.com/portal |
| API readiness | https://api.forumstrategic.com/v1/health |
| Legacy Portal / CMS | https://portal.forumstrategic.com/login / https://cms.forumstrategic.com/login |

The root domain redirects to www. The research hostname retains valid TLS and permanently redirects to the main site's research routes. Production has no staging Basic Auth gate. The existing production Admin account/password are preserved in the ignored0600 `deploy/production-access.local.md`; do not copy the testing credentials. Complete owner authenticator enrolment, store recovery codes privately and follow any current-agreement prompts before staff tools become available. No owner password or MFA was changed by this rollout.

`ALLOW_INDEXING=false` and `NEXT_PUBLIC_SHOW_PREVIEW=false` remain build/runtime values. Robots disallows all crawlers. Do not enable indexing as part of testing.

## What was preserved and verified

- The original PostgreSQL resource/database `psf`, users, session encryption secret, Resend credential, revalidation secret and volumes `psf-articles` / `psf-media` remain. The421 original article fields/dates retain fingerprint `96e6fcf8ee0266609455249e75acbc96`; added columns are excluded from this pre-upgrade projection comparison. No reset, seed or archive replacement ran.
- A fresh encrypted database/article/media checkpoint contains3223 payload files. A separate scratch restore matches the originals; upgrading8→66 migrations twice preserves them and least privileges. Both VPS and Mac encrypted copies pass ciphertext/decryption/file-manifest verification. Private recovery instructions/password are in ignored0600 `deploy/production-recovery-2026-10-27.local.md`. The existing daily maximum30day pruning now includes dated encrypted checkpoints; the downloaded operator copy must also be removed by26November2026. A verified local copy is not scheduled offsite/WAL/PITR infrastructure.
-231 HTTP checks pass, including96 source-declared anonymous Admin read boundaries, protected UI redirects, real API proxies, CSRF denial, three original PDFs, eight image samples, canonical/permanent redirect chains and noindex. Some legacy trailing slashes receive308 normalization before the301 mapping. The packaged archive audit checks464 rendered image placements with zero broken files.
- Selected live Chrome states at320/375/768/1440/1728px show no horizontal overflow; mobile navigation actions remain at the bottom. Research/article layout, map controls, fail-closed registration and the actual Admin sign-in redirect were inspected. Viewport overrides were reset and the production sign-in page was left ready. No screenshots are attached to this handoff.
- Initial modern-browser article JavaScript is162817 gzip bytes against170000; deferred globe geometry is125919 against150000. This is a payload measurement, not a Lighthouse, field INP, real-device or full Figma acceptance.
- Dedicated private ClamAV passes clean/EICAR checks and its actual pinned image digest is verified. All15 workers are healthy. All16 observed unrelated workloads started before this rollout; none was restarted by the deployment.

## Remaining acceptance and owner input

1. **Owner MFA / staff browser flows (H22):** sign in with the private production credential, enrol your authenticator and store recovery codes. Then exercise actual Admin/card issuance, private identity-file access, editorial/reviewer and export stories. No extra privileged QA identity was created and no staff guard was bypassed.
2. **Production Turnstile (H25):** connected on27October. The real Managed widget permits only www.forumstrategic.com; apex/research forms redirect there. Pre-clearance is off. API and rebuilt client configuration are accepted, and missing/invalid/dummy tokens are rejected. The owner confirms private-window widget Success. A native Incognito reserved-address POST accepts a real token and shows the neutral confirmation; the screenshot was inspected privately. Resending the captured successful request returns400, confirming live spent-token rejection. Full signup/reset/enquiry delivery remains separate. A compact-widget sizing source fix is locally checked and awaiting protected CI/promotion. See `turnstile-verification-2026-10-28.json`.
3. **Email acceptance:** transactional Resend configuration is retained from the earlier verified connection, but the v1 signed feedback webhook, role inboxes/senders, bounce/complaint/suppression and real signup/reset/invitation/public-form delivery still need their intended live tests. No new production test email was sent. Provider/DPA/mailbox-retention review remains owner work.
4. **Historical outbox warning (H24):** two expired messages inherited from the old system remain unsent terminal failures. Private operations returns503 for that reason; all15 workers and other queue delay counts pass. Do not resend stale links, delete rows or reset health to hide this. Resolve it through a deliberate auditable operations path.
5. **Operations / release acceptance:** named alert/recovery contacts, real alert delivery, scheduled encrypted offsite storage, seven-day WAL/PITR recovery and the full staged Lighthouse/cross-engine/device/assistive suites remain. The manual technical rollout does not supply a successful automated same-tree staging-performance gate or authorize automation.
6. **Legal and editorial:** owner/counsel review remains. Historical source media, explicit credits and classification/geography gaps remain visible in the archive audit:158 articles lack a card image,586 source assets were unrecovered,461 rendered placements lack explicit credits,211 need classification review and421 have no confirmed location. No images, credits, countries or current dates were invented to fill those gaps. Existing public content renders from available verified assets.

Evidence: `production-deployment-verification-2026-10-27.json`, `production-http-verification-2026-10-27.json`, `production-browser-verification-2026-10-27.json`, `production-payload-verification-2026-10-27.json`; STATUS H21–H25. These are point-in-time receipts, not continuous monitoring or whole-platform launch sign-off.
