# Production Release Controls Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans task-by-task; implement inline and obtain a fresh whole-branch review. Owner delegates autonomous execution without another approval pause.

**Goal:** Implement fixed production release and data-preserving rollback controls, proven only on staging before any production promotion.
**Architecture:** Extend the existing native adapter with environment-specific resources, independently approved release/recovery evidence and durable recovery state. Offline rollback remains available during app failure.
**Tech Stack:** Node22, Python3, PHP/Laravel Coolify4.6, Docker29, PostgreSQL17, existing CI/Lighthouse tooling.
**Spec:** docs/superpowers/specs/2026-11-08-production-release-controls-design.md.

## Global Constraints

- Keep production service ladkkcaxy1sopnxczr7fl9yv/environment1 and staging yvfjwt6ulrbgp22zzae3z2jg/environment2 separate.
- Production remains unchanged07aeb9a/66 migrations/17 cards, Coming soon/noindex/preview off. This task issues no production execution permit.
- Exact-source six-job push/PR CI on runner21 and unchanged expected-head guard precede every merge. Privileged code comes only from accepted main.
- No seed/reset/down migration, live-data restore, staging-to-production data copy, new provider/credential or automatic release.
- Preserve historical evidence bytes; rebind reviewed current sources and record H42 in every commit.

## Review Focus

- Recovery must not require the app it needs to recover; stopped API/website must not bypass offline security checks.
- A rollback may occur after legitimate new writes; preserve current data rather than compare/restore old rows.
- Schema changes, stale backup/compatibility evidence, foreign artifacts or unrecognized mixed images must fail before mutation.
- An environment selector must never cross service/database/volume/provider/cookie boundaries or alter protected settings.
- A killed release/recovery must leave durable intent, exact prior images and a bounded resumable recovery reference.

### Task1 — fixed targets and production preflight
**Files:** service-resources.json, service-release.mjs, service-host.py, service-native.php, service-client.mjs, current tests and H42 ledger.
**Interface:** planServiceRelease(config,sha,branch) returns only a fixed environment plan; snapshot(plan,recovery=false) reports bounded safety/data/schema/config fingerprints.
- [x] Write/run failing tests for complete production identity/branch/domain validation, partial-resource swaps and offline recovery snapshots.
- [x] Implement explicit per-environment mappings and native selectors, preserving existing staging contracts.
- [x] Run all controller/host/evidence regressions and compare actual read-only production preflight with installed state.

### Task2 — release evidence and durable authorization
**Files:** new release-evidence.mjs/release-evidence.py, existing orchestrator/host and new regression tests.
**Interface:** validateOperationAuthorization(plan,manifest,state,permit,evidence,now) rejects missing/stale/mismatched operation, artifact, backup, schema and production staging-acceptance proof before import.
- [x] Write/run RED cases for stale/tampered/context-swapped evidence and an actual valid production plan without a permit.
- [x] Implement Node and host-side independent checks; preserve source/artifact approval and add pre/post-schema validation plus durable environment-specific journals.
- [x] Run real-file permission/path/freshness/known-transition regressions and unchanged staging tests.

### Task3 — bounded rollback
**Files:** new service-rollback.mjs, existing host/native/client/CLI and tests.
**Interface:** rollbackServicePlan(plan,attemptId,request,options) selects trusted journal targets, validates compatibility/current state, restores reverse order and writes durable progress; no arbitrary shell/config restore.
- [x] Write/run RED cases for stopped apps, new post-release business rows, unknown partial transitions, arbitrary attempts/targets, schema mismatch, duplicate/failed activities and recovery interruption.
- [x] Implement offline recovery snapshot/prepare and exact-image reverse updates, skipping unchanged apps; verify final healthy state and current-data/peer/infrastructure preservation.
- [x] Run all regression suites; document recovery prerequisites and operator commands.

### Task4 — review and controller acceptance
**Files:** design/runbook, source binding, H42 and reviewed controller-only bootstrap.
- [x] Obtain fresh whole-branch review; fix important findings with regression tests.
- [x] Verify all four typechecks, full CI, current source-evidence binding and secret boundary.
- [x] Land controller-only main via exact CI/guard without application promotion; reconcile into staging via its own CI/guard. Install only trusted accepted code.

### Task5 — real staging release/failure/recovery rehearsal
**Files:** ignored private harness plus sanitized docs/production-controls-2026-11-08 receipts and H42.
- [x] Build immutable acceptedc1d41d9 candidate on isolated rootless builder; capture verified staging DB/files checkpoint and production/card baseline.
- [x] Test rejection paths, actual API-only acceptance failure and stopped-API rollback; finally restore a known healthy staging state on failure.
- [x] Execute full release → reverse rollback → final release, comparing current data/files/config/peer/infrastructure and all card identities.
- [x] Run current archive/access/cache/health/payload/Lighthouse checks as applicable; preserve historical scope of prior visual/role tests.
- [ ] Final staging source publication/current-head CI/guard and post-merge CI; close private SSH sessions after final read-only verification. Sanitized receipts and owner/production-only work are prepared, all owned scratch/plaintext removed. Never launch production.
