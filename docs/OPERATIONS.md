# PSF operations and recovery

Applies to Platform v1. Local evidence: `platform-v1/operations-acceptance.json`, `operations-api-verification.json`, `backup-restore-verification.json`. Technical production deployment is recorded separately in H23/H25; these local tests are not whole-platform sign-off. Keep indexing and preview disabled.

## Service health

The API holds a dedicated PostgreSQL advisory lock for each worker. A second instance cannot overlap an active run; the runner records start, heartbeat, success, duration and a generic failure code. Business transactions also guard their own effects. Fifteen jobs cover scans, export/mail queues, scheduled publication/newsroom/features, search, reminders, analytics and retention. A stalled lock is not forcefully stolen. Inspect its process and database connection before restarting only the PSF API.

- Public readiness: `GET /v1/health` must return200 and a working database/archive. It does not prove email or background health.
- Private monitoring: `GET /v1/health/jobs` with `Authorization: Bearer <OPS_HEALTH_TOKEN>` returns200 when required jobs and queues are healthy,503 otherwise. Missing/invalid tokens receive404. Generate an independent32+character token, keep it in the API and the monitor secret store, and never place it in a URL.
- Super Admin: Settings → Operations shows the same safe health summary after current permission/MFA checks. No credentials, email contents or stack traces are returned.
- Configure an external five-minute startup grace and alert on two successive failures, overdue workers, scan/publication delays or terminal email failures. Send a real test alert to an owner-approved destination; no such destination has been configured by this change.
- `not_configured` is a real required-service failure. Provide ClamAV/mail settings; never mark a job healthy by disabling the check. Video metadata expiry runs even before a YouTube key is supplied; provider connection is separately shown under Integrations.
- Investigate database, scanner and provider connectivity, current queue counts, then safe server logs. Resolve the cause before retrying. Do not manually resend accepted provider messages or delete job/queue records to clear a warning.

## Consistent encrypted backups

`deploy/ops/backup.py` captures a custom PostgreSQL dump plus both API volumes. It checks the exact API mounts, pauses that API only through an independent deadline guard, rejects active/open/unobservable database transactions, compares before/after database fingerprints, and confirms resumption before accepting the capture. It rejects existing destinations, symbolic links and altered/missing/extra files. The manifest contains counts and SHA256 file hashes. Never include the snapshot directory in Git or general log uploads.

Prerequisites: installed official Restic, Python3/Docker, a separate encrypted repository, a0600 password file, restricted provider credentials, enough disk for the capture, exact current PSF container IDs and an operator observing the maintenance window. Store the repository password/recovery instructions separately from both the VPS and repository. No remote repository or schedule is activated yet.

Run `capture --help`, `upload --help`, `restore-files --help` for arguments. For production select database `psf`, API volumes `psf-articles`/`psf-media` (staging must explicitly supply its own names). Run the API in maintenance first, stop admissions/uploads, wait for in-flight writes and jobs to finish, and prevent another PSF API instance or deployment from starting. **Docker pause does not itself finish in-flight database transactions**; the before/after fingerprint is an additional check, not a substitute for draining writers. Keep the pause short and observe readiness during it.

`capture_guard.py` owns the pause of one immutable container ID in a detached process. It retains the capture lock, detects controller death through pipe EOF, and resumes on normal release, error or deadline. The default maximum pause is300seconds; `--max-pause-seconds` accepts30–600. A deadline or failed recovery invalidates the capture and prevents manifest creation. Local fault injection verifies normal/error release, controller SIGKILL, guard TERM, timeout, existing-pause refusal and active/open transaction refusal (31checks). The guard cannot recover a failed host or unavailable Docker daemon; an operator and external monitoring remain necessary. Record the exact API ID, inspect it on interruption and use only `docker unpause <that-id>` when required. Never broadly unpause/restart VPS containers. Production maintenance/drain duration and host-recovery rehearsal remain release gates.

Set `RESTIC_REPOSITORY` to the approved s3:https/sftp/rest:https repository and `RESTIC_PASSWORD_FILE` privately. `upload` verifies the payload, saves a tagged encrypted snapshot, checks repository structure and writes a receipt outside the snapshot. Use the full snapshot ID for recovery. Upload failures preserve the capture for investigation. Retention/pruning is deliberately not automatic until the owner approves retention and a remote restore passes. Proposed minimum from the FRD: daily backup,30-day retention; preserve a pre-release checkpoint. Test retention on a disposable repository before enabling any destructive forget/prune job.

## Restore drill and cutover

1. Select an exact tagged snapshot and restore files into a **new** private directory with `restore-files`. It runs Restic verification and the complete manifest comparison.
2. Provision a **new** PostgreSQL17 database owned by `psf_owner`; retain the existing database and volumes untouched. Restore `database.dump` with `pg_restore --role=psf_owner --no-owner --no-acl --single-transaction --exit-on-error`.
3. Apply `deploy/postgres-restore-grants.sql`. Confirm `psf_app` has no schema CREATE and audit UPDATE/DELETE/TRUNCATE remain false. Compare archive count/digest and migration count/hash to the manifest.
4. Start an isolated API against the restored DB/data directories, with separate credentials/cookies and outbound mail routed to a local catcher. Check health, original article URLs/images/PDFs, anonymous denial, current staff MFA and representative editorial/private-file flows.
5. Record recovery time, data age and every check. Only then plan a maintenance cutover. Do not restore over the live database, run seed/reset, or downgrade applied migrations. Keep the old resources available for an explicitly reviewed rollback.

Repeated local19October rehearsal after the capture guard restored66 migrations,421 unchanged original records and1,645 exact files into a fresh database. Application smoke passed on4100; scratch database/files were removed. This proves local encrypted recovery only.

## Point-in-time recovery and incident handover

A logical dump is **not** point-in-time recovery. Seven-day PITR needs a PostgreSQL base backup plus continuous WAL archiving to approved storage, encryption/access controls, retention monitoring and a timestamp-target restore drill. That infrastructure is not configured by the local Restic work. [PostgreSQL continuous archiving](https://www.postgresql.org/docs/17/continuous-archiving.html).

Before launch assign a named operator and monitored security/recovery contacts. Test service alerts, external uptime/TLS, disk/CPU/memory, scanner signature freshness, backup age, remote restore and WAL continuity. Quarterly restore drills should use the actual production shape. Incident procedure: contain the affected component, preserve append-only evidence, revoke compromised credentials/sessions, assess affected data, recover into separate resources, verify access boundaries, then communicate through approved contacts. Legal notification deadlines must be reviewed for the actual incident/jurisdictions; this runbook does not invent them.

Official tool behavior: [pg_dump](https://www.postgresql.org/docs/current/app-pgdump.html), [pg_restore](https://www.postgresql.org/docs/current/app-pgrestore.html), [Restic backup](https://restic.readthedocs.io/en/stable/040_backup.html), [restore](https://restic.readthedocs.io/en/stable/050_restore.html), [retention](https://restic.readthedocs.io/en/stable/060_forget.html).

26October2026 staging follow-up: the recurring timer now polls durable due times at most every30seconds, or a quarter interval for short tasks, after each configured startup stagger. This prevents a not-yet-due startup-offset tick from delaying reminders by an entire extra interval. Database timing, advisory locks, in-flight guards, heartbeats and overdue/failure reporting remain authoritative; monitoring is not made healthy by resetting evidence rows.

## Expired email failure review — local implementation28October2026

Settings → Operations → Email failure review requires a current Super Admin, `settings.manage` and completed MFA. Review the delivery cause and any required follow-up first. Only messages older than24hours, terminally failed with `expired before delivery`, unsent and without provider acceptance are eligible. Enter an investigation reason and confirm Resolve expired failure. Never paste passwords, secure links, recipient details or other secrets into the reason. Other failure types require delivery/provider investigation.

The action appends `mail.failure_resolved` under a locked, freshly authorised transaction. A changed revision returns409; refresh and investigate the new state. Concurrent submissions create one review; replay is idempotent. It sends nothing and changes/deletes no original outbox record. Outstanding failures remain in `queues.failed_mail`; reviewed expiries remain visible under Reviewed expired messages and `history.reviewedExpiredMail`. A later delivery-state change invalidates the acknowledgement. Do not automatically acknowledge or bulk-reset failures to manufacture a healthy monitor. Production activation and review of the two actual historical failures remain H24.

Local production-build QA must use the canonical loopback hostname: `next start --hostname www.localhost --port 3001`. Binding127.0.0.1 causes Next16 loopback URL normalization to turn some internal error rewrites into cross-host fetches. Use `QA_WEB_BASE=http://www.localhost:3001` and `QA_WEB_MODE=production` for the HTTP/card suites. `PSF_OPERATIONS_ENV_FILE` points the operations suite at its separate0600 local monitor-token file; do not reuse a production secret.
