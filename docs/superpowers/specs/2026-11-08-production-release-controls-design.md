# Production deployment and rollback controls

Owner request: finish autonomous work, beginning with production deployment/rollback controls; test on staging, preserve all data/cards, keep main Coming soon and indexing off, never launch without approval. The owner delegates implementation choices and requests no interactive planning pause.

## Approach

Extend the existing fixed-resource native Coolify adapter with explicit staging/production targets and a separate recovery mode. Keep one bounded native writer and the reviewed image validator. Duplicating two privileged controllers would invite divergent guards; an arbitrary generic Docker/deployment API would widen authority unnecessarily. This is an engineering choice, not an owner-selected architecture.

Production resource identities are verified read-only on103.73.102.156, service ladkkcaxy1sopnxczr7fl9yv/environment1/database psf_cutover_20261107. Staging stays service yvfjwt6ulrbgp22zzae3z2jg/environment2/database psf_staging. Apps, domains, volumes, networks, interpolation prefix and per-container resource limits are fixed per environment. No automatic releases, schema resets, down migrations, data restore, credential rotation or public launch.

## Deployment

Retain exact-source six-job push/PR/final staging CI, expected-head merge guard, controller-only default-branch trust, independent immutable manifest approval and canonical OCI import. Production planning/preflight supports only exact main commits. Execution additionally needs a short-lived root-owned operation authorization outside all candidate artifacts, binding environment/service, operation, commit/artifact, fresh verified backup, before/after schema fingerprints and same-application-source staging acceptance. No production execution permit is created under this task: controls and staging rehearsals are authorized; application promotion remains separate from launch and is not inferred.

Check all resources before mutation. Journal the original native state and immutable images before import; persist intent/results atomically before/after every activity. Deploy API → Portal → CMS → website, stopping after any error, timeout, identity mismatch, data/config/peer-environment change or failed health check. Preserve current launch mode and verify production Coming soon through database/default configuration as well as valid-TLS rendering during normal acceptance. Staging uses its existing private gate and mail catcher; production preserves its own providers. Never move staging data or secrets into production.

## Rollback

A rollback selects only a bounded attempt ID inside an owner-only accepted release directory. It restores only recorded image/source identities, not old configuration, records, volumes or a database. Verify the current state is a known partial/full transition from the journal, protected configuration still matches, no other release is active, and a separate short-lived compatibility authorization covers every target image against the current schema. Reject arbitrary paths, unknown images, stale/mismatched approvals and incompatible schemas before mutation.

The initial rollback snapshot must not depend on a working API/website or healthy app containers. Read Docker/native configuration/PostgreSQL directly; verify auth/cookie/mail/network/launch/indexing configuration and preserve current business records, including writes made after the original release. Only after recovery require strict runtime/HTTP health. Restore website → CMS → Portal → API, skipping unchanged images; stop and retain a durable journal after any recovery failure. Certificates may establish identical application trees with unchanged schemas, or cite separately verified staging compatibility. Retained pre-November production images are not automatically certified for the90-migration schema.

## Rehearsal and evidence

Use only isolated staging for mutation/fault tests. Existing accepted5ff32f1 images are the rollback baseline; build accepted stagingc1d41d9 images with its existing public staging settings. First prove pre-mutation rejection cases; then reproduce a failed acceptance after a real API-only update, stop the staging API, and exercise offline rollback without changing the remaining apps or production. Finally perform full ordered deployment, reverse rollback and return to the accepted candidate. Compare current stable business records, all staging/production content files, existing card/account fingerprints, infrastructure IDs, native settings and effective environments. Retain encrypted checkpoints and all failure journals. Run current archive/access/cache/responsive/payload/Lighthouse gates as relevant; no current lab claim replaces real signup/provider/device acceptance.

## Trust, privacy and remaining decisions

No network control listener, dashboard control token or privileged runner access is added. Readiness/evidence remain separate from runtime/launch approval; update active source bindings without rewriting the historical manifest. Root-private journals may contain decrypted configuration and must never enter Git/log output. Public receipts contain hashes, counts, bounded reasons and source/activity identities only. Preserve existing policy promises; no new product personal-data flow, provider or retention promise is introduced. Record actual scope and dates in H42 and the execution ledger.
