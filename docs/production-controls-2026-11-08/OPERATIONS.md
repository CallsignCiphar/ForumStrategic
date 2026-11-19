# Fixed-resource deployment and rollback controls

Scope: H42 implements the native production path and proves it only on isolated staging. No production execution permit is issued here. Production remains07aeb9a/66 migrations/17 cards, Coming soon, indexing and preview off. A future code promotion and the owner's public launch decision are separate actions. This is a manual root operator procedure, not an automatic dashboard switch.

## Trust and fixed targets

Privileged controller code must be installed from the accepted default-branch commit after exact-head push and PR PSF CI (all six executed jobs on runner21) and the unchanged expected-head merge guard. Candidates supply only four immutable images, manifest and normalized plan. Never run control code from a candidate, grant the CI builder access to the live Docker socket, or create a production permit as part of an unattended staging test. GitHub Free private branches currently rely on the owner's manual governance; native protection is not claimed.

The explicit environment selector admits only service/environment/database/app/domain/volume identities in deploy/coolify/service-resources.json. Production uses branch main and service ladkkcaxy1sopnxczr7fl9yv; staging uses branch staging and service yvfjwt6ulrbgp22zzae3z2jg. Both are on103.73.102.156. Shared locks also exclude the older staging controller. Exact-service outstanding native activities are checked independently of journaled IDs; a controller killed after enqueue cannot authorize a competing release/recovery while that work is nonterminal. Unknown status fails closed; never mark a job finished merely to unblock recovery. Automatic deploy flags, direct Coolify auto-deploy and external control API remain disabled.

The builder uses fixed public URLs and the matching public Turnstile site key. Build settings enforce false indexing/preview. The application-source digest includes app/shared/package and Docker build inputs; it excludes privileged controller/docs/tests. It is a consistency binding, not an authenticity signature. H42 also excludes the entire generated output directory from future build contexts. Historicalc1d41d9/5ff32f1 images predate that ignore-rule change; their app code is identical, while the new future build inputs have a different digest. A metadata addition cannot claim a new image was rebuilt or deployed.

## Private operator records

All directories below are root-owned0700 and files0600. Root journals contain decrypted native configuration; never publish them or raw database dumps. Public receipts use source/image/activity identities, counts, hashes and bounded reasons only.

- `/root/psf-releases/<environment>/<40-character-sha>/`: plan.json, manifest.json, images.tar and durable attempt-*/recovery.json journals. Keep original artifacts and all failure journals.
- `/root/psf-release-approvals/<environment>-<sha>.json`: independently verified exact-source CI approval and manifestDigest. Production additionally requires branch main. An image label is not independent provenance.
- `/root/psf-release-authorizations/<environment>-<sha>-deploy.json` or `-rollback.json`: separate per-operation authorization, never included in a candidate. Used permits are consumed atomically under its private used/ registry before mutation.
- `/root/psf-release-evidence/<canonical-json-sha256>.json`: independently prepared checkpoint, staging acceptance and compatibility records. Node and host validate them separately. Canonical hashes bind consistency; root ownership/operator verification establish authority.
- `/root/psf-release-checkpoints/<environment>/<ciphertext-sha256>.dump.gpg`: actual encrypted database checkpoint. The host verifies root permissions, regular/no-symlink scope and full ciphertext hash before mutation. Staging-only daily prune removes its own expired regular hash-named ciphertexts at29 complete days to enforce the existing30-day maximum. Production pruning is not installed by this staging task.

A permit has schemaVersion1, exact environment/serviceUuid/operation/commit/manifestDigest, authorizer owner for production or staging-rehearsal for staging, issuedAt/expiresAt (explicit timezone; maximum four hours), schemaBeforeDigest/schemaAfterDigest and proofs mapping names to canonical evidence hashes. Rollback additionally binds attemptId. A used permit cannot be replayed; prepare a new independently verified permit after a failure. Do not enlarge windows to make stale evidence pass.

Checkpoint proof must be at most one hour old and bind the current schema, current stable business data and current files. It includes backupSha256, completeAuthentication:true and restored:true only after the operator has fully authenticated/decrypted the ciphertext and restored the complete dump into an isolated disposable database, verified its records/schema and removed the disposable plaintext/database. A catalog listing alone does not qualify. Keep the matching encrypted files backup and verify the file manifest too. Legitimate new writes require a fresh current checkpoint; they must never be erased to match the original attempt.

Production deploy additionally requires at most24-hour staging acceptance of the same application-source digest, a real successful six-job staging CI run, completed acceptance and all unchanged Lighthouse gates. H42 staging-only rehearsal is not a production authorization.

## Canonical staging website access

The controller accepts the original private mode or an owner-authorized explicit public route on the fixed staging Website resource. Keep the generated routers and their existing access middleware. The exact labels from `staging_public_route_labels()` add a TLS-only higher-priority route for `staging.forumstrategic.com` to website port 3001 with noindex. The alternate website host and the standalone Portal and CMS retain their browser gates.

Apply the routing change only after installing the accepted default-branch controller. Preserve the root-private original native configuration, limit the change to the staging Website Compose labels, verify the generated labels and recreate only that service with its current pinned image. Verify the anonymous home and robots file, Admin and Portal redirects to same-origin PSF sign-in, protected API denial and noindex throughout. The host repeats those checks during live public-mode preflight and releases. Offline recovery validates the native labels while the app may be unavailable. Take a fresh checkpoint after the routing change before the separate app deployment.

## Execute a release

Set the nonsecret fixed PSF_RELEASE_CONFIG, RELEASE_BRANCH and exact RELEASE_SHA in a root operator shell. Use the installed accepted controller directory:

```sh
node deploy/coolify/release.mjs --preflight
PSF_DEPLOY_ENABLED=true node deploy/coolify/release.mjs --execute
```

Preflight is read-only. It requires the private normalized plan but no operation permit. Execute additionally validates the separately approved manifest/CI and fresh operation evidence before a checkpoint/import/native activity. The host fingerprints stable existing columns across all business/security/editorial tables; only declared live job/audit/analytics bookkeeping, the three five-minute rebuildable search projections, and session last-seen fields are excluded. Additive migrations preserve the original-column projection. Schema fingerprints strip PostgreSQL dump nonces and bind the migration ledger. Both environments' content files and peer configuration/data/image identities are checked.

The host writes and fsyncs a private original native/runtime/target journal before image import. It validates/canonicalizes the bounded four-image OCI bundle, then executes API → Portal → CMS → website through native Coolify activities. Every mutation has durable pre-intent and post-result records. Every app must pass exact image/source/health/environment checks; current data/files, infrastructure identities, protected settings and the peer environment must remain unchanged. Actual schema after API must equal the independently authorized schemaAfterDigest. A failure stops later apps; there is no seed/reset/down migration or automatic database restore.

## Recover images while preserving current data

Select the bounded attempt identifier printed/recorded by the original release, from its root-private directory. Prepare a fresh current checkpoint and a separate rollback permit/evidence for that exact attempt and target set. Then run:

```sh
PSF_DEPLOY_ENABLED=true node deploy/coolify/release.mjs --rollback attempt-xxxxxxxx
```

Recovery initial inspection uses native configuration, Docker, volumes and PostgreSQL; it does not call the failed API/website. An app may be stopped or missing, but its image/source must be either the recorded prior pair or the exact candidate pair with a durable deploy intent in this attempt. Foreign/mixed releases, missing infrastructure, protected configuration drift, expired evidence or unknown native pins stop before mutation. No arbitrary target image, shell command, compose/config restore or path is accepted.

Compatibility evidence is at most24 hours old and binds the current schema, selected candidate application digest and all four exact prior image/source targets. Identical-application-tree proof requires the operator's independently verified source/target application digests to match. Different applications require a separately verified isolated compatibility report covering schema read/write, roles/sessions, private files, current content, migration no-op and API contract. Retained07aeb9a production images are **not** assumed safe for November's90-migration schema. If compatibility cannot be proved, stop and repair forward; do not restore old live data or waive the proof.

Restore website → CMS → Portal → API. Preflight all four retained target images before any mutation; recheck each step. Skip healthy apps already at their target only when saved native image/source pins also match; restart a stopped/missing target using its exact retained image ID and existing native configuration. Native activities never recreate Postgres/scanner/mailcatcher. Current business rows/files (including legitimate post-release writes) must remain unchanged throughout. Final acceptance again requires normal valid-TLS API/website probes and all four apps healthy/scoped at the exact prior identities. If recovery is interrupted, its durable sub-journal remains; renew the scoped permit/checkpoint and resume from the original attempt after inspection.

## Verification and remaining scope

Local regression proofs and source review are not runtime acceptance. H42 will record actual staging-only API acceptance failure, stopped/missing-API recovery, full release/reverse rollback/final release and independent production/card preservation. Current archive, access/cache, payload and12 mobile Lighthouse measurements retain their exact runtime/source/time. Existing human signup/MFA/device/provider, content/licensing/legal, monitored inbox, offsite/on-call and owner launch decisions remain separately tracked. Never relabel historical source/visual/provider evidence as current or universally launch-ready.

## First production66→90 data contract

This is a prepared control, not permission to migrate production. The offline review in PRODUCTION-MIGRATION-REVIEW.json preserves75 of78 original business tables exactly, including accounts/assignments, all17 cards and421 articles. Only the expected role catalogue and category/alias catalogues change. Production remains66 until the owner approves a separate release.

`migration-contract.json` fixes the known66/90 migration inventories and the runtime SQL/migrator/dependency digest. The builder adds migrationDigest to its manifest; the independent operator must verify it against Git before artifact approval. The validators infer pending migrations from that known inventory and the actual runtime ledger count. An unchanged-schema declaration cannot conceal pending SQL. Unknown inventories and forward downgrades reject before checkpoint/import; use the separately certified rollback path for older images.

A production schema transition additionally needs a fresh (maximum one hour) root-private `production-data-transition` proof under proofs.migration. It binds contractId, normalizationVersion, application/migration digests,66→90 counts, exact before/after schema fingerprints, full before-data digest, fixed protected-projection digest/count, preservation digest, original catalogue identities digest, before/after catalogue semantic digests, verificationDigest and every fixed profile check. Only the three named catalogues can transform; all other original tables/columns and all files/infrastructure/peer state remain exact. The full authenticated/restored checkpoint still covers every table, including the catalogues.

The expected catalogue result comes from an independent full offline migration of the fresh production-shaped copy, with an idempotent rerun. It includes original role/category identities, rank/permissions/names/versions and creation data, original aliases and their targets, relationships and all other fields. Only newly generated UUIDs are represented by deterministic role/category keys, and nondeterministic migration update/new-row creation timestamps are normalized. Missing originals, ambiguous inventories, cycles and unexpected semantic changes reject. The pre-API state remains fully protected; after API the separately predicted catalogue digest, original identity digest, all other original records and the90-entry ledger must match. No blanket role or taxonomy exception exists.

Recovery uses the complete current-data fingerprint and does not run this forward-migration normalizer, even for its final normal HTTP snapshot. A failed catalogue update must not itself disable independently authorized compatible binary recovery. Binary recovery preserves those exact current rows; it neither repairs catalogue data nor silently restores an old database. Any repair is a separate scoped operation.
