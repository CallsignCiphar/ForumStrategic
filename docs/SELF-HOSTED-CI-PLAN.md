# VPS self-hosted CI change plan — 28 October 2026

Status: owner specifically approved the persistent VPS setup and CI routing. The rootless worker is installed and registered only to this private repository (runner21, psf-vps-rootless-01). All39 live isolation/scratch/image-build checks and10 local guard tests pass. All six actual jobs pass for both push/PR events on final staging1161251 and main-bootstrap83a1e86. Expected-head PR merges landed routing on both branches after the owner-approved H31 manual preflight. Current reconciliation and later commits retain their own CI requirement. This is not production deployment approval.

## Scope and current observations

The existing VPS has 6 logical CPUs, about 12 GB RAM, about 6 GB available RAM at inspection, and about 592 GB free disk. It runs Coolify and multiple projects. All 29 existing containers were running at inspection; the existing backup container without a Docker health check has no invented health status. Existing Docker is 29.8.1 on Ubuntu 24.04, with cgroup v2. Production apps remain on fa499a86 and isolated staging on 79325229.

Five missing Ubuntu packages were installed: uidmap, libsubid4, slirp4netns, libslirp0 and fuse-overlayfs. Apt reported no existing service/container restart. After specific owner approval, the scoped account, user-manager limits/sandbox, account/subordinate-UID firewall table and independent rootless Docker were installed. Only the new CI user manager/daemon was restarted during sandbox compatibility verification. No production Docker service/container was restarted.

The private GitHub repository now has one repository-only self-hosted runner. Fork-PR workflows, fork write tokens and fork secret sharing are disabled. Default workflow permissions are read-only and Actions cannot approve PRs. These fork/token settings were read, not changed.

## Applied host changes (owner approved)

Run the reviewed deploy/ci/provision-vps-runner.py once with scoped sudo, not a persistent root shell. It creates only:

- A locked, non-login psf-ci account with private home /srv/psf-ci and its own subordinate user/group IDs. It receives no sudo, docker, lxd or administrative group.
- An independent rootless Docker engine under that account, with its own Unix socket/data. The existing Coolify Docker daemon/socket/network/volumes are unchanged.
- Account-specific systemd cgroup limits: two CPU equivalents, 4 GiB maximum RAM, 3 GiB memory pressure threshold, zero CI swap and low CPU/I/O weights. One runner means one job at a time; the image matrix also becomes serial.
- An account/subordinate-container-UID-only nftables egress table. It blocks private/link-local networks, the VPS public IP and local management ports; it allows DNS and the explicit local test ports/ephemeral database ports. It does not flush or replace existing firewall rules. The account's user manager requires this boundary.
- A root-owned user-manager read-only filesystem sandbox, inherited by every CI descendant, excluding /data, /var/lib/docker, /root, /home and the production Docker socket. ProtectHome=tmpfs hides other user runtimes; an explicit BindPaths exception exposes only this account’s own /run/user/<uid> directory. Only the private CI home/runtime and its private temporary directory are writable. The runner separately retains NoNewPrivileges. This avoids the incompatible nested user-service filesystem namespace while extending the same read-only boundary to Docker as well.
- Root-owned, time-bounded pre/post-job guards. Jobs fail if identity, rootless engine, production-file denial, cgroup limits, free disk, repository, event or secret boundary is wrong. Cleanup addresses unused objects only in the new rootless engine and retains bounded build cache.

Rootless user isolation shares the production host's kernel. It is not VM isolation and does not make arbitrary hostile code safe. The worker is limited to this private repository and its trusted maintainers, with fork execution still disabled. A kernel/runtime vulnerability remains a shared-host risk; a separate machine provides a stronger boundary.

## Registration and workflow change

After the rootless worker passes the host tests below, download official actions/runner v2.338.2 and verify its release digest:
baebf204307bac6193480852732f0aba2ae97b6c5597c244f4d5558390147c40.

Create a short-lived registration token through the existing authorised GitHub connection. Transfer it privately into the psf-ci configuration process environment (ACTIONS_RUNNER_INPUT_TOKEN), never an argument, log, Git file or shell history. The runner retains its repository-specific identity in its private home; no personal GitHub token, production SSH key, Coolify token or application secret is given to it. Register only to yaseenayub97/ForumStrategic with label psf-ci. Use the official runner's automatic updates.

The proposed CI diff is limited to:

1. Change all three job definitions (verify, four-image matrix and unchanged required rollup) from ubuntu-24.04 to [self-hosted, Linux, X64, psf-ci].
2. Serialise the image matrix and increase the existing bounded build timeouts from 30 to 60 minutes for the two-CPU worker.
3. Bind the disposable Postgres service to 127.0.0.1:5433 and remove the GitHub-hosted pnpm cache setting.
4. Add the ten runner boundary tests to the existing unit/release-control step and explicit same-repository/fork denial on each job.
5. Retain all current push/PR/manual triggers, dependency audit, source boundary, unit/release tests, all four builds/typechecks, twice-applied fresh migrations, privilege/API-denial tests, four Docker builds and the exact PSF required checks rollup. Retain all branch protections and pinned actions.

No paid GitHub budget changes, public repository exposure, production app deployments, database/volume changes or new inbound ports are included. No check is removed or replaced with a fabricated status.

## Verification before routing CI

1. Confirm the new account has no privileged group, sudo access or usable login.
2. Confirm production Docker socket/private files are inaccessible from the actual worker sandbox.
3. Confirm the new Docker daemon reports rootless, cgroup v2/systemd, a different engine ID and zero production containers/volumes.
4. Read the effective parent memory/CPU/swap cgroups and test a bounded disposable container. Never deliberately exhaust production resources.
5. Prove outbound GitHub/package/registry access, DNS and allowed local scratch-DB traffic; prove denial to production host/management and representative private networks.
6. Check existing container IDs, source labels, health and public noindex responses against the pre-change snapshot.
7. Register the runner, observe it idle in GitHub, then apply the reviewed CI-only diff on the feature branch. Run actual required CI and inspect every job/rollup. Registration or local tests alone do not establish CI success.
8. Stop the worker if public health degrades, resources hit unsafe pressure, a boundary fails or jobs reach the wrong engine. Preserve logs and fix before retrying.

## Rollback and stop path

Keep the network boundary in place while stopping the psf-ci-runner user service and rootless Docker for the new account. Remove only this newly registered runner ID from GitHub. Stop only the new account's user manager and disable its lingering setting. Disable psf-ci-network and remove only the new psf_ci nftables table and the named PSF CI systemd drop-ins/hooks. Preserve the worker directory for inspection until the owner approves removal. Do not stop the production Docker service, remove existing networks, delete production volumes or uninstall packages that other services may have begun using.

If the feature workflow was activated, revert its reviewed routing commit through a protected PR; never bypass PSF required checks. Keep automation disabled while the trusted check path is unavailable. Required CI stays pending/failed rather than being marked successful.

## Deployment remains a separate trust boundary

PSF apps continue to run under Coolify. This unprivileged build worker receives no deployment authority. Current automatic-release variables and direct Coolify auto-deploy remain off, as do ALLOW_INDEXING and NEXT_PUBLIC_SHOW_PREVIEW. The existing release controller/ordered manual deployment remains unchanged. Privileged deployment automation, same-tree staged acceptance and the supported production approval path still need their own configuration and acceptance; a self-hosted CI connection does not silently enable them.

Self-hosted compute does not consume GitHub-hosted minutes. The VPS's existing CPU/RAM/disk are used. GitHub artifact/cache storage remains subject to separate quotas. No extra VPS or paid budget is purchased.

References: https://docs.github.com/en/actions/concepts/runners/self-hosted-runners ; https://docs.docker.com/engine/security/rootless/ ; https://docs.docker.com/engine/security/rootless/tips/ ; https://docs.github.com/en/actions/how-tos/manage-runners/self-hosted-runners/run-scripts .

## Reviewed workflow diff (applied only on the feature branch)

```diff
--- a/.github/workflows/ci.yml
+++ b/.github/workflows/ci.yml
@@ -11,8 +11,9 @@
   cancel-in-progress: true
 jobs:
   verify:
-    runs-on: ubuntu-24.04
-    timeout-minutes: 30
+    if: github.repository == 'yaseenayub97/ForumStrategic' && (github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository)
+    runs-on: [self-hosted, Linux, X64, psf-ci]
+    timeout-minutes: 60
     services:
       postgres:
         image: postgres:17
@@ -20,7 +21,7 @@
           POSTGRES_USER: psf_owner
           POSTGRES_PASSWORD: ci-disposable-owner-only
           POSTGRES_DB: postgres
-        ports: ['5433:5432']
+        ports: ['127.0.0.1:5433:5432']
         options: >-
           --health-cmd "pg_isready -U psf_owner -d postgres"
           --health-interval 5s --health-timeout 5s --health-retries 12
@@ -41,7 +42,6 @@
       - uses: actions/setup-node@249970729cb0ef3589644e2896645e5dc5ba9c38 # v6
         with:
           node-version: '22'
-          cache: pnpm
       - run: pnpm install --frozen-lockfile
       - name: Dependency vulnerabilities
         run: pnpm audit --audit-level high
@@ -49,6 +49,7 @@
         run: python3 deploy/ci/source-boundary.py
       - name: Unit and release-control checks
         run: |
+          python3 tests/self-hosted-runner.test.py
           node --import ./backend/node_modules/tsx/dist/loader.mjs --test tests/ui-workflows.test.ts tests/platform-seo.test.ts tests/platform-launch-hardening.test.ts
           node --import ./backend/node_modules/tsx/dist/loader.mjs tests/platform-request-body.mts
           node --import ./backend/node_modules/tsx/dist/loader.mjs tests/platform-profile-live-preview.mts
@@ -63,10 +64,12 @@
       - name: Fresh migrations and production API boundaries
         run: node --import ./backend/node_modules/tsx/dist/loader.mjs tests/platform-ci.mts
   containers:
-    runs-on: ubuntu-24.04
-    timeout-minutes: 30
+    if: github.repository == 'yaseenayub97/ForumStrategic' && (github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository)
+    runs-on: [self-hosted, Linux, X64, psf-ci]
+    timeout-minutes: 60
     strategy:
       fail-fast: false
+      max-parallel: 1
       matrix:
         app: [backend, portal, cms, frontend]
     steps:
@@ -84,9 +87,9 @@
           --build-arg NEXT_PUBLIC_API_URL=https://api.forumstrategic.com .
   acceptance:
     name: PSF required checks
-    if: always()
+    if: always() && github.repository == 'yaseenayub97/ForumStrategic' && (github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository)
     needs: [verify, containers]
-    runs-on: ubuntu-24.04
+    runs-on: [self-hosted, Linux, X64, psf-ci]
     steps:
       - name: Require every gate
         env:
```

Live verification checkpoint: self-hosted-ci-isolation-2026-10-28.json records39 actual checks after the final sandbox correction. Runner21 was observed online/idle in GitHub before routing. No paid setting, branch protection, app image, database, production Docker socket or release automation flag changed. All real required jobs and protected merges remain the next acceptance steps.

## Owner-approved Free/manual policy after live provider inspection

GitHub reports both branches protected:false and refuses private protection reads with403. The owner explicitly chose Free/private and manual CI verification. H31/AGENTS.md supersede the old native-enforcement wording. The read-only merge guard requires both actual source-matched CI events, all six jobs/substantive steps on runner21 and fresh/current head/base evidence; it cannot supply native GitHub enforcement and never merges. All references above to protected landing now mean the owner-approved verified PR process. No account billing or repository visibility changed.

## Required CI and branch acceptance

Both final source candidates pass all six real jobs and substantive steps on runner21: staging push40739706965/PR40739715731; main bootstrap push40739706047/PR40739712784. The source/base/manual verifier accepted before expected-head PR23/24 merges into staging0d0ad18 and main e7e88bf. Sampled main push timing is billable:{}; the VPS supplies compute. Reconciliation imports the accepted main ancestry while preserving all staging runtime/tests. Every later commit still requires its own CI. Current detailed receipt: platform-v1/self-hosted-ci-verification-2026-10-28.json.

The read-only host snapshot during builds has29 original containers running,28 healthy andone without a healthcheck, zero CI OOM/max/swap events,421 public full articles and closed robots/noindex. All eight native Coolify apps retain their accepted pins and direct auto-deploy off; repository automatic-release variables are absent. There is no application deployment authority on the worker. Private installation evidence is retained; live services use installed files rather than that setup bundle.

30 October 2026 release diagnostic: the runner hit sustained reclaim at its 3 GiB memory pressure threshold. Its 4 GiB hard cap, two-CPU quota, zero swap and isolation stayed intact. A runtime-only MemoryHigh adjustment to 3.5 GiB, within that budget, let the checks finish. The idle listener was reconnected after broker transport errors; no active job or Docker engine was restarted. The failed PR attempt was retained and all six jobs passed on the normal rerun before the merge guard accepted it; main also passes all six. Source provisioning still declares 3 GiB. Inspect effective cgroups after reboot rather than treating this runtime override as a persistent policy change. Workflow, controller, hard limits, credentials and isolation were unchanged. Evidence: platform-v2/DETAIL-RELEASE-VERIFICATION-2026-10-30.json.

5November2026 resource follow-up: after the host reboot the effective soft MemoryHigh is again3GiB. Parallel typechecks are now serialized without dropping work. A cold API Docker compiler separately fails at a trial1024MiB V8 heap; the recorded warm local trial is not Linux container acceptance. Build commands now scope a1536MiB heap only to build, and all four local builds pass after generated incremental TypeScript caches are removed. The existing30October runtime-only3.5GiB soft threshold is reapplied and read back3758096384; hard4GiB4294967296,2CPU200000/100000, swap0 and isolation remain unchanged. No engine/listener/app/database restart occurs. All new exact-source CI jobs must still pass; no failed/cancelled trial is accepted.

6November2026 H38 CI maintenance: the running account again measured an effective3GiB soft threshold and sustained reclaim, with zero OOM/max events and all eight live apps healthy. The already documented runtime-only3.5GiB soft threshold was restored; readback3758096384, hard4294967296, CPU200000/100000, swap0 and TasksMax2048 were verified before/after. Permanent slice, user-manager isolation and firewall files matched their prior hashes. No active job, engine, listener or live app was restarted. Both PR46 source runs and exact staginge0b9fcc run42100665845 pass all six jobs/required steps on runner21. Source provisioning remains3GiB; inspect effective runtime after reboot. The additional globe loading-state correction still needs its own exact-source CI.

8November2026 diagnostic: sustained reclaim at the effective3.5GiB soft threshold was observed while Next/TypeScript and the rootless engine shared the worker. Runtime-only MemoryHigh was raised to3840MiB (4026531840), within the unchanged4GiB hard cap,2CPU quota, zero swap and2048-task limit. No active engine/listener/job restart or isolation change occurred. One verify attempt was cancelled without an OOM event; its exact cause is unproven and the failed observation is retained. A controlled rerun completes all six actual jobs before merge guard acceptance. Five unused, own named image-probe tags were removed only after confirming no container used them; running containers and general cache were untouched. Persistent provisioning remains3GiB, so inspect cgroups after reboot.

8November2026 H42 runner maintenance: PR59/head30419a1 verify stalls at memory.current4,262,977,536/high4,026,531,840 with sustained99% reclaim and0 OOM kills. Both own push42489398655/PR42489430123 are cancelled and retained. A bounded restart of only psf-ci rootless docker.service and psf-ci-runner.service reduces idle memory to462,786,560 bytes and10-second reclaim pressure0.01%. The same runner21 is online/idle. Hard4GiB, soft3840MiB,2CPU, zero swap,2048-task cap, firewall/filesystem isolation, credentials and root Coolify engine remain unchanged. No image/cache prune or live application restart is performed. Fresh full source CI is required; cancelled observations are never accepted.
