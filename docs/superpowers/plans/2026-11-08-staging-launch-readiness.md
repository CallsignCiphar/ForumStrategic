# Staging Launch Readiness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Complete owner-independent launch work and deploy the approved follow-up only to isolated staging.

**Architecture:** A fixed-resource Coolify service adapter performs ordered application-only updates through native persisted configuration and activities. Existing CI/manual merge governance and unchanged Lighthouse acceptance protect deployment. Runtime checks and recovery rehearsals preserve production independently.

**Tech Stack:** Node22, Python3, PHP/Laravel native Coolify4.6, Docker Compose, pnpm, PostgreSQL17, LHCI0.16.0/Lighthouse13.6.0.

**Spec:** `docs/superpowers/specs/2026-11-08-staging-launch-readiness-design.md`.

## Global Constraints

- Staging environment2/service `yvfjwt6ulrbgp22zzae3z2jg`; database `psf_staging`, native database UUID `flijunautbjwq5gbqk4qkbex`.
- Production service `ladkkcaxy1sopnxczr7fl9yv` is inspection-only; its five accounts/17 cards and original articles/files remain intact.
- `ALLOW_INDEXING=false`, `NEXT_PUBLIC_SHOW_PREVIEW=false`, production Coming soon; direct and workflow automatic deployment remain disabled.
- Preserve existing independent secrets/gate/volumes/networks/cgroup budget. Never provide control credentials to runner21.
- Every staging/main merge requires actual current-source CI and the unchanged expected-head merge guard. No application promotion to main or production rollout in this task; a separately tested controller-only default-branch bootstrap may be required to preserve existing controller trust.

## Review Focus

- A stale/swapped service identity or artifact must fail before configuration or image mutation.
- A failed API update must prevent all later app deployments and retain recoverable prior state.
- Compose interpolation must not alter credentials, auth middleware, resource limits or unrelated services.
- Gate credentials must not enter audit artifacts, logs, redirects or cross-origin requests.
- Tests must retain original business rows/files and expose incomplete native/provider/owner acceptance.

### Task 1: Baseline, source and progress preservation

**Files:** migration receipts, `docs/STATUS.md`, this plan/spec, execution ledger.

**Interfaces:** consumes accepted staging source and H39/H40 receipts; produces branch-bound baseline and explicit work ledger.

- [x] Verify original source/dirty changes; create isolated `Yaseen/launch-readiness-2026-11-08` branch and copy only known migration receipts.
- [x] Use compatible Node22 and frozen dependencies; run existing release/evidence/unit checks and retain baseline failures truthfully.
- [x] Add H41 with approved scope and baseline preservation checks.

### Task 2: Guarded native service release

**Files:** `deploy/coolify/service-resources.json`, `service-release.mjs`, `service-host.py`, native PHP helper, existing release entry point and `tests/coolify-service-release.test.mjs` / host tests.

**Interfaces:** consumes fixed identities plus separate trusted CI approval and candidate image manifest; produces sanitized preflight, per-app native activity/deployment results and rollback record.

- [x] Write/run failing tests for fixed staging identity, production denial, branch/SHA/image validation, gate/data/network/secret safety, all-resource preflight, ordering and failure stops.
- [x] Implement shared constants/offline planning and a root-operator host adapter that reads native state without printing secrets, persists only allowed image/source updates and starts only one app per activity.
- [x] Verify native configuration round trip, unchanged infrastructure IDs/mounts/secrets and failure cases on disposable inputs; run existing and new controller suites.
- [x] Add environment-correct isolated image packaging/import validation and operator instructions; preserve exact-source CI requirements.

### Task 3: Lighthouse compatibility and real private-host auditing

**Files:** `.github/workflows/release.yml`, `docs/RELEASE.md`, Lighthouse collector/config and release tests.

**Interfaces:** consumes accepted new staging plan; produces12 credential-redacted measurements and unchanged assertion/payload results.

- [x] Add failing checks for approved pin, current host/resource guard, exact12 measurements and unchanged budgets/thresholds.
- [x] Apply LHCI0.16.0; verify Node floor, audit IDs and same-origin authenticated transport without credential-valued persisted reports.
- [x] Run all12 measurements; diagnose genuine failures and fix their cause without waiving limits or claiming field performance.

### Task 4: Autonomous QA, content and operational readiness

**Files:** existing QA scripts/receipts, operational scripts/runbooks and H41 ledger.

**Interfaces:** consumes current source and private local/staging fixtures; produces source-bound scope/cleanup evidence and exact owner-input list.

- [x] Run meaningful current API/role/permission/signup/Mailpit/browser/responsive/accessibility stories; fix reproduced failures test-first.
- [x] Recount archive media/link/credit/category/location gaps; preserve facts and source content.
- [x] Inspect retention/log/backup/monitoring configuration; repair safe staging issues, verify backups and prepare owner-dependent production/provider work without executing it.
- [x] Rehearse66→90 production-shape migrations in private scratch with original identity/card/file comparisons; remove only disposable resources.

### Task 5: Review, CI and staging-only release

**Files:** H41, new release/acceptance receipts and updated deployment/operations handover.

**Interfaces:** consumes complete tested changes; produces PR/CI/manual merge evidence, exact staging source/runtime acceptance and preserved production.

- [x] Obtain one fresh read-only review; fix important findings with regression tests and a passing full required suite.
- [x] Commit/push branch, open PR to staging, verify both exact-source six-job CI events and merge guard, merge expected head, verify exact merged-staging CI.
- [x] Capture/verify staging and production baselines and staging recovery checkpoint; execute only the fixed staging service adapter.
- [x] Re-run current-source API/browser/archive/payload/Lighthouse acceptance, compare originals, remove fixtures/temporary credentials and close sessions.
- [x] Update H41 and handover with completed work, remaining owner input and honest failures; no production or indexing activation.

Completion scope: current5ff staging technical/runtime acceptance is recorded in the8November handover. The final receipt-only reconciliation retains its own CI/manual merge requirement. Human/provider/legal/editorial/offsite and production promotion are explicitly outside this completed autonomous work; no full launch approval is inferred.
