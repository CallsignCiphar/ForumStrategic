# I06 account data and onboarding

Scope: FRD9.13/10.2/10.11. Preserve every archive record and all published bylines; O9 remains pending.

- Build asynchronous, owner-bound JSON exports with encrypted temporary snapshots, 24-hour emailed links, current account/MFA/permission checks, retry-safe requests, expiry and cleanup.
- Add deletion requests with confirmation, withdrawal, permission-scoped staff review and recorded replies. Do not automatically erase an account or change published authorship while O9 is unresolved; replace the unsafe legacy nontransactional DELETE with a reviewed-workflow gate.
- Complete parsed devices/location/first-seen, strict session ownership and fresh checks; retain notification preferences.
- First-login checklist: server-derived profile/draft progress and recorded acknowledgement of having read the current Contributor Agreement (separate from legal acceptance).
- Test copied links, wrong-account access, expiry, email changes, delayed mail, duplicate requests, stale reviews, role/session revocation, local worker failures, mobile focus/spacing and fixture cleanup.

Accepted locally on 19 October 2026. `account-data-api-verification.json` records 171 production-build assertions; `account-data-browser-verification.json` records desktop/mobile, copied-link, retry and focus checks; `account-data-build-verification.json` records builds and regressions. Disposable fixtures and local messages were removed, with all 421 archive records and their checksum unchanged.

The export includes request correspondence while omitting staff identity IDs, credentials, other reviewers and private staff notes. Tokens remain in URL fragments through sign-in and are never copied into redirect query parameters. Current account and permission checks invalidate snapshots when access changes. Withdrawal and staff decisions use version checks and exact operation receipts. Review closure does not erase an account.

O9 still gates account erasure. Q01–Q08 whole-platform and production-provider/release checks remain open. No production changes.
