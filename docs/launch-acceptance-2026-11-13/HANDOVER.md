# Staging publication and recovery handover

The requested staging publication and isolated production build/restore/compatibility checks pass. The test found and fixes a recovery helper that could leave the database owned by the bootstrap administrator and restore overly broad application writes to protected history. The real no-ACL regression also verifies the legitimate inbox delivery-status column grant and restricted function ACLs. No applied migration or application permission rule was changed. Source delivery is tracked by the feature PR and its exact-head CI; production remains unchanged.

## Verified scope

- Independent writer/editor/publisher password and MFA sessions; revision loop, separate final approval, publication, private correction, preview/republication, coverage changes and withdrawal. Denied roles, stale versions and cross-origin writes reject. Three responsive publication widths fit without horizontal document overflow.
- All four production-target images build and start in an isolated restored environment. Coming Soon and workspace boundaries work there. A fresh 66→90 semantic migration preserves existing accounts, all 17 cards, all 421 archive publications and protected historical data.
- Current/retained/current API swaps preserve the same authenticated test session and draft writes. The old migrator leaves the current schema intact. No old database is restored over a live database.
- Complete encrypted database/file restores match their source. The corrected restore helper passes against both current and legacy schemas. Exact original production/staging row and file fingerprints match after fixture cleanup; all audit records remain.

## What still needs the owner or a separately approved production phase

| Item | What is needed | Who does the work |
|---|---|---|
| Staging review and launch scope | Review the current staged site; choose enabled launch modules and launch date. Research remains disabled until deliberately approved. | Owner/editorial lead decides; developer applies the agreed settings. |
| Production code promotion | Approve a bounded production maintenance/release window. The current production is still the older 66-migration application; staging is 90. Fresh exact-source CI/build/checkpoint/compatibility evidence and an expiring production permit are required at execution time. Today's short-lived evidence is not an indefinitely valid permit. | Owner authorises; developer/operator executes the prepared guarded release while keeping Coming Soon. |
| Public opening and indexing | Explicit approval to open visibility; search indexing has a separate approval. Neither is implied by passing QA or promoting code. | Owner authorises; operator verifies the launch-policy change and release boundaries. |
| Monitored business mail | Confirm real monitored recipients for contact/privacy/legal/corrections/editorial/advertising and resolve `editor@` versus unconfigured `editors@`/`MAIL_INBOX_REPLY_FROM`. Resend transactional sending/feedback already exists; staging uses only Mailpit. | Owner names responsible inboxes/staff; developer configures approved routes. |
| Editorial content and rights | Resolve or explicitly decide launch treatment of archive artwork, credits, missing tags and unconfirmed geography. Existing content review identified 158 missing featured images, six missing tag sets, 260 images without explicit credit and 421 archive items without confirmed geography. No credits or coordinates are invented. Remaining institutional/legal/editorial decisions stay with their accountable owners; the two approved privacy drafts do not need repeat approval. | Editorial lead and relevant institutional/legal reviewer. |
| Recovery and operations ownership | Choose independent offsite provider/region/budget, retention/PITR needs, alert/on-call recipients and a team vault with named custodians. Confirm the owner's Coolify access/MFA. Existing local/cross-host recovery is not independent-provider recovery. | Owner chooses service/accountable people; operator completes the approved setup. |
| Production-only maintenance | Review production backup retention, redundant prefixed secret copies and shared-host package maintenance under the production window; assess the two historical mail warnings without blind replay or erasure. | Operator prepares exact changes; owner approves scope where required. |
| Remaining human/provider acceptance | The owner already completed native staging signup/email/application and staging-admin MFA during the earlier session. Preserve those dates. Confirm any remaining real-device/assistive/provider stories required for the chosen launch scope; synthetic staging tests do not replace them. | Named testers and owner/provider as appropriate. |

No additional owner login was required for these synthetic staging, build or recovery checks. Existing production accounts/passwords/MFA remain unchanged. Never copy staging accounts, database, uploads or secrets into production.

## Recovery scope

See `BINARY-ROLLBACK.json` for today's 52 isolated API assertions, `PRODUCTION-RUNTIME.json` and `RETAINED-RUNTIME.json` for all four current and retained artifacts and `../production-controls-2026-11-08/OPERATIONS.md` for the installed native controller. Native four-app failure/recovery remains the dated H42 rehearsal. There is no public one-click launch button or unattended production promotion. A compatible image rollback retains all current data and needs a fresh authenticated checkpoint and exact target-image checks.
