# Platform v1 CI, staging and release

Current state —28October2026: the owner-authorised production cutover and subsequent Turnstile/layout release are complete. All four existing production apps run exact-mainfa499a86 after six-job CI40649578485 and same-tree four-app staging40546520 acceptance (PR17/18). Provider activation and real request/replay checks are scoped in H25; full business-email, invited-staff/card, legal/performance/offsite/operations acceptance remain separate. The owner confirmed production MFA/login on28October; it is no longer an owner-enrolment blocker. Automatic release flags/direct Coolify auto-deploy and indexing/preview remain off. See the production handoff and `turnstile-source-deployment-2026-10-28.json`.

H29 update: final evidence/promotion CI is currently blocked before execution by GitHub’s account billing/spending gate. The owner chose self-hosted CI on the existing VPS as the quota-free compute alternative. The concrete rootless-worker plan and rollback are prepared in SELF-HOSTED-CI-PLAN.md (H30), and the owner has now specifically approved provisioning/routing. The restricted worker passes39 live checks and is registered to this repository; actual required CI and protected-branch landing remain pending. No paid setting or required-check bypass is authorised by the staging receipt. Prepared draft production promotion: PR22. `platform-v1/ci-availability-2026-10-28.json`.

**Current28October policy (H31):** the owner explicitly approved GitHub Free/private with manual CI verification. Native private-branch enforcement is unavailable; older protection wording below is historical. PRs, all six actual source-matched checks and the read-only merge preflight remain mandatory process controls. See AGENTS.md and the H31 section below. No paid usage or public visibility change.

## Historical solo-maintainer GitHub policy — 25 October 2026

The owner confirmed sole maintenance and explicitly authorised removing the second-person PR approval requirement on `main` and `staging`. Both now retain pull-request protection with zero required approving reviews and no separate latest-push approval. Strict `PSF required checks`, administrator enforcement, resolved conversations and the force-push/deletion blocks remain unchanged. Full before/after comparisons verified exactly those two review-field changes on each branch. Evidence: `docs/solo-maintainer-verification-2026-10-25.json`.

The owner's sign-off is recorded on PR1/PR2; it is not an independent GitHub approving review. Owner-authorised merges may proceed after the required checks and applicable acceptance gates. Bootstrap controls go to `main` first; the replacement goes to `staging`, with isolated HTTPS/browser/performance/data acceptance before any production promotion. Automatic staging/production remain absent/off until explicitly configured and accepted. The unsupported production-environment reviewer feature is not treated as a working gate; a supported owner-controlled approval path is still required before enabling production automation.

This exception changes only GitHub PR approval. It does not change application permissions, MFA, scientific/editorial peer review, separation of editorial duties, data preservation, backup/operations acceptance or indexing restrictions. Keep `ALLOW_INDEXING=false` and `NEXT_PUBLIC_SHOW_PREVIEW=false`. Older dated checkpoints retain their historical two-person policy and do not override this decision.

## Change path

1. Work on `Yaseen/*`; open a PR to `staging`. The H31 process requires a pull request, resolved conversations, both exact-source six-job CI runs and the read-only expected-head/base merge preflight before each staging/main merge. GitHub Free does not enforce private branch or administrator protections; retain no-force-push/deletion practice. The sole owner records sign-off after verifying these checks; no independent review is claimed. Workflow/controller changes retain explicit owner sign-off. Separate staging/production environments and a supported owner-controlled production approval path must be configured before enabling automation.
2. `PSF CI` installs the frozen lockfile, audits dependencies, checks private artifacts, runs unit/release controls, builds/typechecks all four apps, applies all migrations to a fresh scratch database twice, tests least privileges and API denial, and builds all four Dockerfiles as separate serial jobs on the one restricted rootless VPS worker. No images are pushed and no production credentials are supplied. This fresh-data CI does not replace the421-article archive and browser release suites.
3. After setup and acceptance, setting repository variable `PSF_AUTO_STAGING=true` permits successful **push** CI on `staging` from this repository to deploy its exact SHA. Fork/PR runs cannot activate release. The privileged controller is read from the protected default branch, never from an uploaded CI artifact.
4. Review the staging website, contributor/reviewer/Admin stories, email catcher, worker/scanner health, responsive states and migration/data evidence. Merge the approved source tree to `main`. With `PSF_AUTO_PRODUCTION=true`, successful main CI enters the protected production environment. Promotion requires a successful explicit `psf-release` staging deployment with the same Git tree (a merge SHA may differ). Implicit environment records are deliberately ignored.
5. The controller preflights **all four resources before changing any**, pins the exact commit, then deploys API → Portal → CMS → website. It checks each finished deployment's commit and live HTTP. It stops after any failure; subsequent apps are not queued. Database is provisioned before this workflow and migrations run on API startup. The controller never seeds, resets or rolls back a database.

## Separate staging resources

Use a separate Coolify environment, a physically separate PostgreSQL resource with database `psf_staging`, roles `psf_owner`/`psf_app` and independent credentials, volumes `psf-staging-articles`/`psf-staging-media`, scanner and private Mailpit. Import the public archive with the existing idempotent importer. Create disposable test accounts; do not copy production sessions, private manuscripts, identity documents, email outboxes or personal data. Use independent session/revalidation/monitor secrets.

Applied migrations grant to the existing `psf_owner`/`psf_app` names; do not rename those roles or edit applied migrations. Identical role names are safe only inside the separately provisioned staging PostgreSQL cluster. Bootstrap it with `deploy/postgres-staging-roles.sql`; the script refuses an existing role/DB collision instead of modifying production. The release controller verifies the database resource UUID, environment, private status, health and exact API connection hostname before any app mutation.

Use a separate staging DNS suffix (for example Coolify's TLS-enabled sslip.io hostname or an owned testing domain), **outside `forumstrategic.com`**. The production parent-domain session cookie would otherwise be transmitted to the test host. Stage uses host-only cookies (`COOKIE_DOMAIN` empty), its own app origins and SMTP catcher only. Staff tools may require a separate login per legacy host. Keep staging protected by access control/network policy and noindex. The installed isolated environment8 hosts and valid TLS are recorded in the27October staging receipt; full acceptance remains separate.

Disable direct Coolify push deployment on these apps; it would bypass CI and the ordered controller. Ensure `API_URL` points to the matching API URL or its exact Coolify resource DNS alias, and public URLs match the same environment. Enable HTTPS, database/scanner private networking, correct proxy headers and volumes before executing preflight.

## Private configuration

Each GitHub environment needs secret `COOLIFY_TOKEN` scoped to the intended resources and variable `PSF_RELEASE_CONFIG` containing this structure (values below are explanatory, not deployable configuration):

```json
{
  "environment": "staging",
  "environmentId": 0,
  "database": "psf_staging",
  "databaseResourceUuid": "EXACT-STAGING-POSTGRES-UUID",
  "volumes": ["psf-staging-articles", "psf-staging-media"],
  "archiveRows": 421,
  "coolifyApi": "https://YOUR-COOLIFY-HOST/api/v1",
  "apps": {
    "api": {"uuid": "EXACT-UUID", "url": "https://API-STAGING-HOST"},
    "portal": {"uuid": "EXACT-UUID", "url": "https://PORTAL-STAGING-HOST"},
    "cms": {"uuid": "EXACT-UUID", "url": "https://CMS-STAGING-HOST"},
    "website": {"uuid": "EXACT-UUID", "url": "https://WEBSITE-STAGING-HOST"}
  }
}
```

Use the real numeric Coolify environment ID, database resource UUID and exact application UUIDs. API database URLs must use that database UUID as their private hostname on port5432. Production uses database `psf`, `psf-articles`/`psf-media`, existing production domains and branch `main`. Do not put tokens/DB credentials in this JSON or git. All API env values are inspected privately; errors never print them. The controller requires an HTTPS Coolify API with valid TLS and refuses redirects. An older installed Coolify API schema may require a compatibility adjustment after **read-only** verification; never remove safeguards to make a rollout pass.

Configure `ALLOW_INDEXING=false` and `NEXT_PUBLIC_SHOW_PREVIEW=false` in **both build and runtime** website settings. API prerequisites include `RUN_MIGRATIONS=true`, data paths, ClamAV and a32+character `OPS_HEALTH_TOKEN`. Staging forbids a Resend key and requires its internal Mailpit SMTP URL. Follow DEPLOYMENT/EMAIL-SETUP/OPERATIONS for all remaining secrets/services.

With private env vars `PSF_RELEASE_CONFIG`, `RELEASE_SHA`, `RELEASE_BRANCH`:

- `node deploy/coolify/release.mjs`: offline configuration validation only.
- Add `--preflight` and a private `COOLIFY_TOKEN`: read-only resource/env/storage checks.
- `--execute` additionally requires `PSF_DEPLOY_ENABLED=true`. The workflow supplies this only after CI/environment gates.

## Failed release and rollback

Retain the pre-release encrypted backup and a tested recovery path. The controller logs previous pinned commits and completed deployment IDs, never env bodies. If a build fails, confirm the old container is still healthy in Coolify. If API succeeds but a later app fails, keep indexing closed, stop promotion and inspect compatibility. Redeploy the exact previously accepted images/commits only after proving they can read the additive new schema; do not run down migrations. A data restore must use a fresh database and separate volumes as described in OPERATIONS.md. No automated destructive rollback is included.

Before activating either variable, run actual staging deployment, rejection/failure rehearsal and full browser acceptance. Verify production environment protections exist; YAML cannot configure those GitHub account settings itself. CI passing and a successful home-page request alone are not full launch approval.

Sources: [Coolify application update](https://coolify.io/docs/api/endpoints/applications/update-application-by-uuid), [deploy](https://coolify.io/docs/api/endpoints/deployments/deploy-by-tag-or-uuid), [deployment inspection](https://coolify.io/docs/api/endpoints/deployments/get-deployment-by-uuid), [GitHub workflow-run trust boundary](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_run).

## Mandatory staging performance gate
After the ordered staging rollout, `deploy/lighthouse/budgets.mjs` checks the production article's initial modern-browser JavaScript against170,000 gzip bytes and confirms globe geometry is deferred. Pinned `@lhci/cli@0.15.1` runs three mobile audits on Home, Article, Topic and Global Watch. Median FCP1.8s/LCP2.5s/TBT200ms and pessimistic CLS0.1/accessibility1.0 are required. TBT is a lab interaction proxy, not a measured INP claim; field p75/mobile-device acceptance remains separate. Indexing stays disabled. The SEO category is collected, and title, description, status, descriptive/crawlable links, valid robots/canonical/hreflang and image alternatives must pass individually. The aggregate SEO score and is-crawlable audit are deliberately not gates while noindex is required. A lower aggregate score must still be reported honestly; never remove noindex or hide the audit to improve the score.

A failed or skipped staging performance step records a failed explicit deployment. Production's same-tree staging check therefore cannot accept it. Reports remain private GitHub Actions artifacts for14days, using a pinned official upload action; they are never sent to Lighthouse public storage. H28 completes a manual compatibility run of the configured gate on exact staging79325229:12 real HTTPS measurements, unchanged assertions and payload limits pass; all four apps have exact-source CI/deployment proof. It uses the retained test access gate and private sanitized reports. This is not an automated GitHub psf-release event and cannot enable the automation variables. Native retained-session Safari/device/assistive and full authenticated/provider acceptance remain separate. `platform-v1/LAUNCH-ACCEPTANCE-2026-10-28.md`. Local browser audits use Chrome DevTools through the permitted browser UI.

## Historical checkpoints

These dated checkpoints describe the policy and acceptance at their observation time. The28October H31 Free/manual policy above supersedes their older GitHub enforcement/reviewer requirements; runtime/provider/browser evidence retains its own scope and dates.

19 October installed-server inspection: Coolify returns application storages as `{persistent_storages, file_storages}`. The controller validates that actual contract rather than an invented flat array. Database metadata columns and commit/auto-deploy update fields were confirmed read-only on the installed server. The real new-cluster staging bootstrap passes17 checks,66 migrations and a no-op repeat; no VPS writes/deployments were made.

The installed production PostgreSQL resource metadata names its initial bootstrap database `postgres`; PSF connects to the separately created `psf` database in that resource. The controller therefore accepts either the bootstrap database name or the environment’s application database in resource metadata, while requiring the exact application database in both connection URLs. Staging follows the same bootstrap pattern in its separate resource.

19 October GitHub setup: main now enforces the PSF required checks status, an independent approving review of the latest push, resolved conversations and no force pushes/deletion, including administrators. Both automatic-release variables remain absent/off. Existing Git authentication works with the official checksum-verified temporary GitHub CLI; feature-branch CI execution is the next acceptance step. This protection requires a second authorized reviewer before promotion.

19 October GitHub acceptance: feature commit3822e3f passes [PSF CI run39241829270](https://github.com/yaseenayub97/ForumStrategic/actions/runs/39241829270), including fresh migrations/API checks and four Docker builds. [Draft PR1](https://github.com/yaseenayub97/ForumStrategic/pull/1) targets staging. Both main/staging now enforce strict required checks, one independent latest-push review, stale-review dismissal, resolved conversations, administrator enforcement and no force push/deletion. The staging GitHub environment allows only its branch. GitHub rejects the production required-reviewers environment rule with HTTP422 because the private-repository plan does not support it; no weaker approval gate was substituted, and both automatic-release variables remain absent/off. No persistent deployment credential was created.

Bootstrap dependency: workflow_run executes only a workflow present on the default branch. The current main does not yet contain this new release workflow/controller. Review and land only the release-control files in a separate bootstrap PR before expecting a staging merge to deploy. Do not merge the unfinished application tree to main to solve this. The current H20 owner-approved policy replaces the second-person GitHub review requirement; no collaborator was added.

GitHub environment cleanup: its failed production protection request partially created an empty, unprotected environment. After confirming it was created by this attempt and had zero secrets, variables or deployments, it was removed and absence verified. Only branch-restricted staging remains; an unsupported gate is never treated as configured.

19 October2026 bootstrap preparation: [draft PR2](https://github.com/yaseenayub97/ForumStrategic/pull/2) isolates default-branch release controls from the unfinished platform. It contains no application route/component/schema/archive/VPS change. Initial CI correctly rejected an inherited Nodemailer advisory and a static-build API dependency. The follow-up updates Nodemailer to10.1.7 and provides an isolated empty public API fixture for compilation; eight controller tests, local four-app builds/types/high audit and captured SMTP compatibility pass. Corrected remote CI is queued; independent review remains required. Both automatic-release flags remain absent/off. Main is unchanged and no deployment is queued.

19 October2026 bootstrap CI acceptance: code checkpoint4ba7be3 passes both push39279852313 and PR39279858181, all six jobs including the required rollup and four Docker builds. GitHub Actions status was delayed during its reported incident; the actual required job was checked separately before recording success. Draft PR2 remains unmerged, and independent review plus production approval/staging gates still apply. Application checkpoint578c9ec is a separate CI run and is not approved by the bootstrap result.

19 October2026 current CI follow-up: bootstrap head5d8364a passes both push39285739178 and PR39285747936, six jobs each. Application578c9ec also passes both runs. Card60e8d47 PR run39285845006 passes; push39285836710 correctly failed when its isolated PostgreSQL test mistook the temporary initialization socket for final startup. The test now holds initialization until socket-only readiness is explicitly rejected, then requires TCP readiness;20 local checks and66 migrations pass. No bootstrap SQL/production role change or weakened gate. Corrected feature CI must still pass before promotion. Human reset functionality is accepted locally; signup/OTP/terms, individual reference states and whole-platform staging/operations remain separate.

19 October2026 corrected application acceptance:1ca1860 push39290015624 and PR39290022332 both pass all six jobs. The remote isolated staging test explicitly rejects temporary socket-only readiness and passes20 checks/66 migrations. Local recovery action-layout follow-up is separately build/typechecked/browser checked and must pass its own CI. No gate was waived, no merge/deploy occurred. Current external blockers and remaining acceptance: platform-v1/LAUNCH-READINESS-2026-10-19.md. Finished temporary compile server/worktree removed; pushed branch and draft PR2 retained.

19 October2026 recovery action code acceptance:bc57705 passes push39291792416 and PR39291802333, all six jobs including four Docker builds. Safari desktop/375/320px rendering also checked. Receipt-only follow-ups remain subject to required CI/review; protected staging/main, independent approval and all provider/operations/browser launch gates remain unchanged.

20October local intake check: correction/copyright addresses accept the exact configured `SITE_URL` origin, including HTTPS staging outside the production cookie suffix. Canonical PSF domains remain valid; user-supplied hosts, credentials, lookalikes and a mismatched configured scheme/port cannot extend the allow-list. Explicit configured loopback origins support isolated local production-build QA. Real staging challenge/mail acceptance remains required.

22 October technical SEO acceptance: implementation `eea17a0` passes push39664475123 and PR39664481098, six jobs each including all four Docker builds. Local SEO/recovery/security regressions pass, but the native Home snapshot is not a navigation/performance acceptance. `platform-v1/seo-ci-verification.json` binds this exact source; future/receipt-only changes need their own CI. Indexing/preview stay disabled, drafts stay unmerged and all independent staging/production gates remain.

23October2026 controller security acceptance: dependency-only bootstrap48e0a9a passes push39842590672 and PR39842600295, all six jobs each, including the four deployable image builds. All four legacy apps pin Next16.4.1; a targeted retired-loader esbuild override removes the remaining build-tool advisory. Draft PR2 stays unmerged; no automatic flag, credential, production approval bypass or VPS deployment is introduced. Current platform QA is separately recorded in `platform-v1/independent-browser-performance-verification.json`; local LCP and HTTPS staging gates remain unaccepted.

23October2026 platform implementation acceptance: c740208 passes push39843572611 and PR39843581744, all six jobs each. `platform-v1/independent-ci-verification.json` binds the exact source. Current local LCP2.9–3.5s still fails2.5s;16 human/provider frames, independent review, supported approval, isolated HTTPS staging, operations and device/assistive gates stay open. No CI success authorizes indexing, main/staging merge or VPS rollout on its own. Receipt-only later commits retain their own checks.

## Owner-authorised manual production cutover —27October2026

The explicit owner request authorised a manual production deployment after technical staging, required PR/main CI, scratch restore/migration and all-resource preflight. The installed external Coolify API remains disabled; native helpers over pinned SSH preserved the unchanged release.mjs preflight, exact commit pin, ordered API→Portal→CMS→website checks and native deployment IDs. This is not a successful automated psf-release staging-performance event and cannot enable either automation flag. H22/H24 and provider/performance/legal/offsite gates remain tracked. Existing30day local backup pruning now includes dated encrypted pre-release checkpoints; the six-case disposable safety rehearsal and installed-script digest are in the production receipt. No current production prune was invoked.

28October local launch-hardening follow-up: see `platform-v1/LAUNCH-HARDENING-2026-10-28.md`. Native browser checks and the local compact-projection timing comparison do not replace the three-run HTTPS staging/LCP gate. Production remains on the source recorded above until a separately accepted release.

## Current GitHub Free manual merge policy —28October2026 (H31)

The owner explicitly approved keeping the repository private and Free after actual API evidence showed both branches protected:false and private protection reads returned403. Retained check configuration is not active enforcement. The25October server-enforcement wording is historical and superseded for this plan. Continue using PRs, review the actual diff and run deploy/ci/merge-guard.mjs with --pr and --expected-head before every merge (PSF_GH_BIN may point to the official installed gh binary). It requires successful, executed, recent push and PR CI runs on the exact head, all six expected jobs/substantive steps on runner21, a current included base and a final head/base reread. Pass the resulting exact head to the separate merge API. The script never merges and GitHub Free cannot enforce this operator process. No force push/deletion, app/editorial permission change, public repository exposure, paid usage or indexing/automatic release is authorized. Manual-ci-policy-2026-10-28.json and the top of AGENTS.md are the current authority; existing later dated source/provider/operations acceptance still applies.

## Accepted VPS CI routing —28October2026 (H29–H31)

PR23 (staging1161251) and PR24 (main bootstrap83a1e86) each pass both exact-source push/PR six-job runs on runner21. The unchanged read-only merge preflight accepted each current head/base before expected-head merges into staging0d0ad18 and main e7e88bf. Main preserves the production runtime tree; staging preserves its accepted hardening tree. GitHub reports no hosted billable compute for the sampled completed run. The current reconciliation imports the main CI-only ancestry and bootstrap receipt without dropping staging tests or changing runtime files. Target/post-reconciliation commits still need their own actual CI; PR22 remains a draft application promotion.

The unprivileged build worker and privileged Coolify deployment path stay separate. All four production apps remain pinned tofa499a86 and isolated staging apps to79325229, with direct auto-deploy and both release flags off. No production database/article/image/email/indexing change occurred. Full source/staging/provider/operations/production acceptance remains required. `platform-v1/self-hosted-ci-verification-2026-10-28.json`.
