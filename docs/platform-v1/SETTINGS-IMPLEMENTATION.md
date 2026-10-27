# M09 settings implementation

Source: FRD12.18,12.8,21 and Appendix B. Use shared Figma tokens; no dedicated delivered Admin settings frame. Maintenance has a delivered public frame and must receive visual acceptance.

## Boundaries

- Super Admin plus current `settings.manage`, mandatory MFA, same-origin mutations, versioned compare-and-swap, required reason and append-only change diff. Recheck access after waiting and before returning data.
- Store typed settings in the existing `platform_settings` table. Never expose environment secrets or arbitrary file paths. Integration status distinguishes configured from verified/available.
- Security settings can strengthen existing protections: minimum password10, staff lifetime at most12h/idle60min, reader remember at most30d/idle7d, lock at no more than5 failures. Existing mandatory staff/reviewer MFA cannot be disabled.
- IP ranges are validated IPv4/IPv6 networks. Never save an allowlist that excludes the current verified request address or a blocklist that contains it. Production depends on sanitized trusted-proxy headers.
- Maintenance must cover public document/RSC/data endpoints, with503/no-store/noindex/Retry-After; workspace/auth and health/config endpoints remain usable. Protected endpoints keep their own permission checks.
- Cookie-version changes must invalidate optional analytics at the API and remount consent in the browser. No optional feature may assume a version when current policy is unavailable.
- Retention settings may shorten existing maximums. No audit deletion/archive policy is activated (O18). Historical archive content is never a purge target. Deletion/purge handling must be completed with E07 before an active purge control is exposed.
- Email-template overrides use declared variables, plain text and required safety variables. Tests go only to the acting verified administrator. Existing correspondence access and mandatory-security rules remain intact.
- Institution-domain mappings are manually curated, with no guessed institutional records.

## Acceptance

Direct URL/API role/MFA/CSRF, stale/concurrent changes and revoked access while waiting; config secret projection; security bounds and effective enforcement; maintenance status/no-cache/canonical bypass checks; dynamic consent withdrawal; template validation/preview/actual local mail delivery; current archive checksum; desktop375/320/keyboard/error/conflict states; fresh builds and affected regressions. Production remains unchanged until whole-platform release gates pass.
