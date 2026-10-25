# Release-controller bootstrap

## Owner-approved solo-maintainer GitHub policy — 25 October 2026

The owner confirmed sole maintenance and explicitly authorised removing the second-person PR approval requirement on `main` and `staging`. Both now retain pull-request protection with zero required approving reviews and no separate latest-push approval. Strict `PSF required checks`, administrator enforcement, resolved conversations and the force-push/deletion blocks remain unchanged. Full before/after comparisons verified exactly those two review-field changes on each branch. Evidence: `docs/solo-maintainer-verification-2026-10-25.json`.

The owner's sign-off is recorded on PR1/PR2; it is not an independent GitHub approving review. Owner-authorised merges may proceed after the required checks and applicable acceptance gates. Bootstrap controls go to `main` first; the replacement goes to `staging`, with isolated HTTPS/browser/performance/data acceptance before any production promotion. Automatic staging/production remain absent/off until explicitly configured and accepted. The unsupported production-environment reviewer feature is not treated as a working gate; a supported owner-controlled approval path is still required before enabling production automation.

This exception changes only GitHub PR approval. It does not change application permissions, MFA, scientific/editorial peer review, separation of editorial duties, data preservation, backup/operations acceptance or indexing restrictions. Keep `ALLOW_INDEXING=false` and `NEXT_PUBLIC_SHOW_PREVIEW=false`. Older dated checkpoints retain their historical two-person policy and do not override this decision.

This branch adds the default-branch controller and CI required for the future PSF replacement. It contains **no application route/component, database schema, archive, environment, DNS or VPS change**. The legacy Nodemailer dependency is updated to10.1.7 (frozen lockfile) to resolve the four high advisories found by the new audit gate; the replacement already uses this version. The replacement remains on `Yaseen/platform-v1`; its full acceptance and isolated staging gates are separate.

Both `PSF_AUTO_STAGING` and `PSF_AUTO_PRODUCTION` must remain absent/off. Do not add deployment credentials or enable either flag when merging this bootstrap. The current private-repository plan cannot configure the required production environment reviewer gate, so production automation remains blocked.

## What is installed

- `PSF CI` runs secret/artifact checks, dependency audit, existing workflow tests, eight release-control tests, four application builds/typechecks and four independent Docker builds. `PSF required checks` requires every job to succeed. The legacy static website builds use an empty loopback-only public API fixture inside each isolated runner, with no production API or private data access; this is a compilation check, not functional acceptance. This bootstrap cannot run v1 fresh-schema/browser suites because their application code is not included; the replacement PR contains that expanded CI.
- `PSF gated release` listens only for successful push CI from this repository on `staging` or `main`, and requires the matching explicitly enabled flag and GitHub environment. It checks out the protected default branch's controller rather than trusting a PR artifact or branch-provided release script.
- The controller validates all four Coolify resources before any mutation, pins one exact source commit, deploys API → Portal → CMS → website, and verifies each deployment's commit and live health. It never seeds, resets or rolls back a database.
- Production additionally requires a successful explicit `psf-release` staging deployment of the same Git tree. Failed staging performance or rollout records failure and cannot authorize promotion.
- Staging audits retain private Lighthouse artifacts for14days. Three mobile samples and the source payload budgets are required; local scores or a successful home response are insufficient.

## Review and activation dependencies

1. Record owner sign-off and pass required CI before merging this limited bootstrap into protected `main` under H20; do not merge the unfinished application tree to install a controller.
2. Reconcile the replacement branch with this bootstrap. Keep the replacement's expanded CI,66 immutable migrations, requirement/source evidence and public/private access tests.
3. Provision physically separate staging PostgreSQL, data/media volumes, scanner and private mail catcher, independent secrets and TLS hostname outside the production parent cookie domain. Only the public archive may be imported; never copy private production accounts or submissions.
4. Configure branch-restricted staging, appropriate scoped Coolify access and authenticated read-only resource/environment/storage preflight. A supported owner-controlled production approval path remains mandatory before enabling automation. GitHub PRs use the current owner-approved solo policy.
5. Run the full staging user stories, real email/Turnstile, HTTPS, backup/restore and performance gates before considering activation or promotion. Keep `ALLOW_INDEXING=false` and `NEXT_PUBLIC_SHOW_PREVIEW=false` in build and runtime.

The controller's offline validation is `node deploy/coolify/release.mjs`; it expects a private `PSF_RELEASE_CONFIG` plus `RELEASE_SHA` and `RELEASE_BRANCH`. Its JSON configuration contains exact environment/resource UUIDs and public URLs, never tokens or database passwords. `--preflight` additionally requires the separately supplied private `COOLIFY_TOKEN`; `--execute` also requires `PSF_DEPLOY_ENABLED=true`. Do not run execution from this bootstrap task.

Full configuration, isolation, rollout and recovery guidance remains in `docs/RELEASE.md` on the replacement branch and must be reconciled before enabling anything. No approval, token, staging resource or deployment is claimed by this code-only PR.

## Historical checkpoints

The dated checks below retain their original scope and two-person-policy context. H20 above supersedes only the GitHub reviewer requirement.

19 October2026 local follow-up: all four legacy app builds/typechecks, eight controller checks, the high-severity dependency audit and the existing legacy mail queue through real local Mailpit pass. The smoke message and outbox row were removed;421 original archive records remain unchanged. The single remaining audit finding is moderate; the high-severity threshold was not relaxed. Remote CI must still pass before review/merge.

19 October2026 verified remote checkpoint:4ba7be3 passes push39279852313 and PR39279858181, all six jobs including the required rollup and four Docker builds. During the reported GitHub Actions incident, the required-check job was inspected separately before recording success. This accepts the bootstrap code checkpoint only. Independent review, production approval and separate platform/staging/provider/operations gates remain; no merge or deployment has occurred.

23October2026 security follow-up: all four apps now pin Next16.4.1 for the maintainer's October14 security update. The retired Drizzle loader uses the same targeted esbuild0.25.12 override already verified in the platform replacement, resolving its remaining moderate advisory. No application source, schema, public/private data handling or deployment activation changes. Frozen install, four builds/typechecks,6 workflow units,8 controller tests and a zero-advisory registry report pass locally; `release-controller-security-verification.json` binds the dependency files. Fresh remote CI and independent review remain required.

25October2026 dependency follow-up: the registry now reports high-severity [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) for Zod below4.6.6. Only the direct backend dependency and frozen lockfile are patched4.6.5→4.6.6. Frozen install, all four app types,8 controller/6 workflow tests, artifact boundary and a zero-advisory audit pass locally. `release-controller-zod-verification-2026-10-25.json` records the scope; fresh remote CI must pass. No redesign routes/schema, provider changes or release activation are included. Independent review and staging/promotion gates remain.
