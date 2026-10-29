# PSF — input needed and remaining launch gates

Historical21October source-state snapshot. The platform is technically deployed on the production domain as of27October; use [current production handoff](../PRODUCTION-HANDOFF-2026-10-27.md) for current URLs, provider/MFA/operations blockers and scoped acceptance. The dated source-frame counts below are not refreshed by deployment. H28 now verifies the latest candidate on isolated staging79325229, including12 passing HTTPS lab audits and390 additional WebKit/Firefox assertions; current technical acceptance is [LAUNCH-ACCEPTANCE-2026-10-28.md](LAUNCH-ACCEPTANCE-2026-10-28.md). Production signed feedback and the owner’s MFA are connected/confirmed; only their remaining real-flow/provider/legal choices need input.

21 October2026. Current local evidence:114 accepted reference entries,1 intentional override,16 Open.92 of the original108 checks are closed. The latest pass accepts8 further runtime states and reconciles2 source boards. These counts describe source acceptance, not production readiness. The implementation and the original421 full archive rows/checksum are preserved.

## Remaining16 source states

The flows below are implemented. Their final exact browser/source acceptance needs real verification/delivery or an action the browser tool requires a human to perform. Prepared forms and API success/denial/expiry/race tests do not substitute for that final step.

| Frame | State | Needed |
|---|---|---|
| F-2de114c9 | Auth · /forgot-password · confirmation | Configured verification and human account-password/agreement start; then real OTP/error/resend/source checks |
| F-fafc28a9 | Auth · /join/article · account · article | Configured verification and human account-password/agreement start; then real OTP/error/resend/source checks |
| F-02669eaf | Auth · /join/article · validation · article | Configured verification and human account-password/agreement start; then real OTP/error/resend/source checks |
| F-cad347d8 | Auth · /join/research · account · research | Configured verification and human account-password/agreement start; then real OTP/error/resend/source checks |
| F-6e6c99d3 | Auth · /join/verify · default | Configured verification and human account-password/agreement start; then real OTP/error/resend/source checks |
| F-6deba035 | Auth · /join/verify · error | Configured verification and human account-password/agreement start; then real OTP/error/resend/source checks |
| F-4726ca9c | Auth · /join/verify · expired | Configured verification and human account-password/agreement start; then real OTP/error/resend/source checks |
| F-93b89c66 | Auth · /join/verify · resend | Configured verification and human account-password/agreement start; then real OTP/error/resend/source checks |
| F-19348e6e | Auth · /reset-password?token= · success | Human password/authenticator step required for final browser/source acceptance |
| F-04e89f3b | Auth · /set-password?token= · backup | Human password/authenticator step required for final browser/source acceptance |
| F-a21fb405 | Auth · /set-password?token= · qr | Human password/authenticator step required for final browser/source acceptance |
| F-09b9bc0c | Auth · /set-password?token= · verify | Human password/authenticator step required for final browser/source acceptance |
| F-9d5f363b | Public · /advertise · Advertise With Us | Configured real verification and delivery; then complete the actual form flow |
| F-49d67c3a | Public · /contact · Contact PSF | Configured real verification and delivery; then complete the actual form flow |
| F-28be1d22 | Public · /copyright · Copyright and Takedown | Configured real verification and delivery; then complete the actual form flow |
| F-bb9be7c2 | Public · /corrections · Corrections | Configured real verification and delivery; then complete the actual form flow |

One guided session can cover most of the12 auth states: configure the local/staging challenge correctly, enter a new temporary QA password and accept the applicable agreements, then let QA verify the real OTP, failure, expiry and resend paths. A reset and authenticator enrolment/recovery-code acknowledgement require their own human steps. The earlier human reset succeeded functionally; this list retains the current exact source/style acceptance separately. No new password or authenticator secret needs to be sent in chat.

## Provider and content inputs

- **Email:** provider account, sender domain/address, monitored reply/inbox addresses, domain verification records and signed delivery feedback. Owner confirmed that no provider is configured. Mailpit proves local transport only; production inbox/SPF/DKIM/DMARC acceptance remains.
- **Turnstile:** site/secret keys for the intended real HTTPS domains. Protected forms now show an explicit unavailable state and cannot submit without configuration. Actual human challenge acceptance and HTTPS/proxy checks are still required.
- **YouTube:** the supplied official channel is configured. A catalogue API key/quota is needed for real PSF synchronization; the accepted UI uses disposed local metadata and a public provider example. Other social URLs and counts remain hidden until confirmed; they are optional activation inputs, not invented launch content.
- **Geography:** a licensed current MMDB dataset is still absent. Unknown locations stay Unknown. This affects precise visitor geography, not reading or basic publishing.
- **Editorial archive review:**158 missing card images,211 unmapped categories,421 unconfirmed locations and461 placements without a credit need verified editorial material/decisions. Existing dates/body text stay intact; no recovery/migration label appears publicly.

## Owner decisions

[OWNER-DECISIONS.md](OWNER-DECISIONS.md) retains O3 research licence, O4 ISSN/DOI, O5 email, O6 public read counts, O7 badge wording, O8 name-change restrictions, O9 erasure treatment, O10 disputed-area naming, O11 About facts, O12 independence/funding text, O13 advertising budgets/media kit, O14 report categories, O15 length guidance, O17 topic targeting, O18 audit retention, O19 Instagram and O20 historical counts. These are not missing files or agent implementation choices. Verified existing behavior or inactive/hidden defaults remain; optional features do not require invented facts to launch. O1/O2/O16 are already resolved.

## Independent release and operational acceptance

- Independent authorized review of the current feature branch/PR is required. The private-repository plan rejected production environment required-reviewer protection; a supported approval path is needed. Both release auto flags remain off.
- An isolated HTTPS VPS staging environment needs separate PostgreSQL/volumes/secrets/scanner/private mail catcher and a hostname outside the production cookie suffix. Exact-tree preflight, deployment and rollback/failure rehearsal must pass before promotion.
- Offsite encrypted backup/WAL recovery to a timestamp, alert destinations and a named operator need the real storage/operations configuration. Local drills and runbooks do not prove those external controls.
- Real-device/assistive/authenticated cross-engine and HTTPS performance acceptance remain Q01–Q08 release gates. The prepared performance workflow requires three mobile samples per page and enforced budgets; no local score or screenshot is presented as that staging acceptance.

No v1 main/staging merge or VPS deployment is claimed. Legacy Portal/CMS remain available until gated cutover. `ALLOW_INDEXING=false` and `NEXT_PUBLIC_SHOW_PREVIEW=false` remain in build and runtime.

Evidence: [current source pass](remaining-auth-media-frames-verification.json), [application pass](remaining-application-overview-frames-verification.json), [exact cleanup](auth-media-browser-cleanup-verification.json), [structured16-state gates](remaining-source-input-gates.json), [launch ledger](LAUNCH-READINESS-2026-10-19.md), [release rules](../RELEASE.md).
