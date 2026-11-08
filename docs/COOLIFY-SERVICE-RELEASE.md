# Native Coolify staging release —8 November2026

This manual root-operator path targets only service `yvfjwt6ulrbgp22zzae3z2jg`, environment2 on103.73.102.156. Production is inspection-only. Old standalone application execution is retired; its offline planner/tests remain for historical comparison. Direct auto-deploy and both GitHub release variables remain off. This is not an automatic one-click release.

## Trust and preparation

1. Review controller changes under the owner's explicit approval. Land the controller-only bootstrap on `main` after both current push/PR six-job checks on runner21 and the unchanged expected-head merge guard. Verify its application tree is unchanged. Do not deploy production.
2. Reconcile those controls into the staging feature branch. Retain immutable historical receipts; review/rebind the active source manifest, then repeat both exact-source CI events/manual guard before merging to staging. Verify all six jobs on the final staging push too.
3. Install operator code only from the accepted controller commit on main into a root-owned0700 directory on the new VPS, files0600. Record its commit and file hashes. Never execute controller scripts from the candidate archive or give the isolated builder production/Coolify control credentials.
4. Read fixed native state, valid-TLS production Coming soon/host-only cookies/noindex and staging resource/data/network/mail/scanner/gate/cgroup safety before changing anything. All421 full articles must be available. Retain a verified staging DB/files checkpoint and the existing production recovery copies.

## Build and transfer

On the approved unprivileged Linux x64/rootless builder, check out the exact accepted staging SHA with no dirty source. Set the public fixed-resource `PSF_RELEASE_CONFIG` (`transport: coolify-service`, values in service-resources.json plus the four existing staging URLs), `RELEASE_BRANCH=staging`, the40-character `RELEASE_SHA` and staging's existing public `NEXT_PUBLIC_TURNSTILE_SITE_KEY`. No private key is a build argument. `PSF_BUILD_ENABLED=true node deploy/coolify/package-service-images.mjs` builds API→Portal→CMS→website serially and saves four immutable tags, image IDs, archive SHA256 and the normalized plan. The builder refuses root/non-rootless Docker and moving/dirty source.

Transfer only `plan.json`, `manifest.json` and `images.tar` from its private output to `/root/psf-releases/staging/<sha>/` on the operator host. Use0700 directories/0600 files and verify transfer hashes. Preserve all prior images. Review that manifest against the actual build evidence.

Separately create `/root/psf-release-approvals/<sha>.json` (directory0700/file0600), **outside the artifact**. Its fields are schemaVersion1, repository `yaseenayub97/ForumStrategic`, environment `staging`, exact commit, workflow `PSF CI`, event `push`, conclusion `success`, runnerId21, executedJobs6, actual final staging runId, and `manifestDigest`. Compute the latter with the trusted controller's exported `manifestDigest(manifest)` after checking the independently transferred archive hash and all four image IDs. Labels are inventory checks, not independent provenance. Never let a build artifact create its own approval.

## Execute and recover

Set the same nonsecret release config/SHA/branch in the root operator shell. `node deploy/coolify/release.mjs --preflight` is inspection-only and requires the private normalized plan. `PSF_DEPLOY_ENABLED=true node deploy/coolify/release.mjs --execute` additionally requires the bound manifest and separate approval. The stdio Python process holds an exclusive release lock; it exposes no network listener.

Before image import, an atomic/fsynced `attempt-*/recovery.json` stores previous native configuration and runtime inventory privately. It contains secrets: never publish it. The journal is updated before each mutation and after each native activity. A killed/failed release retains its previous state and requested/completed operations. The sanitized final receipt may include IDs/hashes, never environment values.

The original archive is never passed to Docker. The host checks bounded paths, original archive hash, four config/image digests/labels/references and layer inventory, then creates a canonical legacy-only tar containing only those manifest/config/layer files. OCI indexes, layout, repository mappings and unrelated files cannot add foreign tags. Each native activity changes only its application's pinned image/source and copies of existing `PSF_STAGE_*` interpolation variables to the exact inert literal `PSF_SCOPED`. Coolify4.6 injects the complete service `.env` into every container and replaces empty overrides with encrypted database values; empty overrides therefore do not provide isolation. The nonempty literal survives the native parser while approved unprefixed per-app mappings still resolve from the private `.env`. The host checks the matching PHP/Python literal contract and actual effective environments. Encrypted values, routes/gates, resource limits, data volumes and infrastructure are protected by configuration digests.

After each activity the host compares effective mapped runtime values with the checkpoint, including dollar-containing secrets, and checks exact image/source, app health, scoped environment, unchanged infrastructure IDs, original business-record digests and production config/image/data digest. A failure stops later apps. There is no seed/reset/down migration or automatic data restore. Use the private journal and known-compatible prior images for operator rollback after checking schema compatibility. No infrastructure restart or cleanup is implicit. Prefixed copies already present in infrastructure remain a separately tracked maintenance issue.

## Acceptance

Run the existing complete CI/API/browser/role/archive suites against the deployed source. For private lab audits set `PSF_STAGING_ACCESS_FILE` to the existing owner-only local gate file; the Lighthouse collector primes origin-scoped HTTP authentication on a temporary page that rejects foreign-origin requests. Never use global extraHeaders, credential-valued URLs or publish raw private LHR settings. Payload requests use same-origin authentication and reject redirects. LHCI0.16.0/Lighthouse13.6 requires Node22.19+; collect all four routes×three cold mobile measurements and keep every assertion and payload limit. Publish only the sanitized summary. Noindex intentionally lowers aggregate SEO.

Existing-runtime measurements, source binding, CI, deployed runtime health and full launch acceptance are distinct. A manual pass does not create an automated `psf-release` event or authorize production/indexing. Main stays Coming soon until the owner explicitly launches.
