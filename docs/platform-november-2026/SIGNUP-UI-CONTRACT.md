# Contributor signup and application UI — scoped local contract

The supplied frontend and USER-FLOWS-1.md §4 define the presentation. The production backend remains authoritative for account creation, ownership, state, permissions, module availability and legal versions. Source `?state=` previews never fabricate an account or decision.

| Supplied screen | Retained real route/state |
| --- | --- |
| Join card and chooser | `/join`; research is omitted while disabled |
| `/join/details?track=…` | `/join/[track]`, Account step |
| `/join/verify-email?track=…` | Same protected challenge state after real signup start; six-cell component; no query-supplied identity |
| `/join/profile?track=…` | `/join/[track]` after verified email/owned draft |
| Photographer submitted modal | `/join/submitted?track=photographer`, server-verified signed-in pending record |
| Application status | `/portal/application?track=…`, current signed-in application only |

Account fields, legacy fields, agreement/version checks, CAPTCHA, one-use OTP, profile/file ownership, optimistic versions, role-upgrade restrictions and reviewed permission grants remain in the API. Presentation uses semantic field groups and proper separator padding; native dialog and shared focus trap retain keyboard/Escape/focus recovery. Long names/emails have a bounded grid track rather than merely passing a document-overflow check. Phone actions are at least48px; confirmation actions stay outside its scrolling body. The already published managed `join.aside` image may fill the source contribution-card image area; the PSF graphic remains the empty fallback. No sample gallery photo is promoted as real content.

The source’s character feedback uses the retained actual field limits. It supplements server validation; saving a draft is distinct from final submission. The researcher’s private synthetic test document is800x600, contains no identifying information, and is removed after verification. No new data collection, role grant, trusted-device credential or retention policy is introduced by these presentation changes.

Evidence: SIGNUP-UI-NATIVE-VERIFICATION.json (32 private captures), SIGNUP-DATA-VERIFICATION.json, SIGNUP-PRODUCTION-GUARD-VERIFICATION.json and the current196-check APPLICATION-API-VERIFICATION.json. Signup functional preparation runs under the documented local development provider behavior; optimized production mode is separately proven fail-closed with no configured CAPTCHA. This is not successful production Cloudflare acceptance or a new-password/Terms browser test. The earlier MFA receipt separately covers the shared OTP control.

## Remaining source states

USER-FLOWS-1.md §4.6 and BACKEND-SCHEMA.md’s ApplicationInfoRequest describe a separate more-information message/reply/optional private attachment. The retained implementation currently returns an editable application and feedback; the distinct request/reply records still need implementation. Temporary rejection/reapply also differs from returned-for-edits and permanent account restriction. Its waiting-period policy is being clarified with the owner; existing rules are preserved in the meantime. Approved/rejected presentation and full status timelines need completion and native testing. These are not marked complete by the draft/pending samples above.

All role/source-state, assistive, cross-browser, Lighthouse/current-source CI and isolated staging gates remain independently open. No production or staging change is made; indexing/preview/automation stay off.
