# Content recovery — E07

Local implementation and targeted acceptance completed 19 October 2026. Production is unchanged.

Additive migrations 0054–0055 retain the exact prior state and deletion timestamp for publications, manuscripts and newsroom posts. Independent family delete permission, family read permission and current account/session/MFA are checked under the shared access lock. Restoration to a public or scheduled state also requires independent publication permission. An author, co-author or handling editor cannot bypass their publication restrictions. Every write requires the current version and a recorded reason.

Deleted content can be restored for 30 days. Scheduled restoration requires a future time; newsroom expiry must also be renewed or explicitly cleared. Original publication dates, approved live snapshots and unpublished working copies remain distinct. Featured placements, pins and Breaking labels do not restart automatically. Banned authors and permanent retractions are protected.

The daily retention job removes expired editorial payload and versions in bounded batches. Public records become inert URL tombstones so the file archive and later imports cannot resurrect them. Ban/retraction records, immutable audit, original archive source files and reusable media-library images are retained. Unreferenced private documents use their existing cleanup policy. Legacy deleted records without trustworthy prior-state metadata are excluded from automatic purge and restoration pending operational review.

The former immediate-delete handler is removed. Legacy moderation/status and manuscript restore routes use the same version/deadline/permission service. The newsroom edit form cannot reset the deletion clock or republish a deleted record. Purged records cannot be opened through CMS or Admin URLs.

Evidence: content-recovery-api-verification.json, content-recovery-browser-verification.json and content-recovery-build-verification.json. All 421 original archive rows and checksum are unchanged; disposable fixtures and their private credentials were removed. Complete Figma/cross-browser/user-story/release gates remain Q01–Q08.
