# Public failure and recovery contract

The supplied 404, 410, error and maintenance screens use real server availability, not prototype query switches. A single white card, restrained mint shapes, institutional typography, readable messages and 48px recovery actions are shared across the maintained boundaries.

## Availability and navigation

- The one-segment custom CMS route checks the existing public endpoint before streaming. Published/active pages continue normally. Absent, malformed, unpublished, inactive, deleted and purged pages return 404 without exposing titles; an unavailable lookup returns 503. Private, asset and registered built-in roots bypass this lookup.
- `publicStateResponse` uses NextResponse.rewrite to the independent `/content-unavailable` server view. Installed Next16 strips Flight headers before Proxy; checking `req.headers.has('rsc')` cannot reliably identify client navigation. The same rewrite preserves HTML and Flight negotiation without disabling Next's cache-busting validation or changing normalization/security configuration.
- The Proxy clears incoming state/preview/analytics headers before deriving state. The independent route validates state/status pairs, and direct requests cannot select a status. The closest publication NotFound renders content only, because its layout already supplies the header/main/footer.
- 404/410/503 status is decided before streaming. HEAD returns the same status with an empty body. Failure responses remain private/no-store, noindex/nofollow/noarchive, no-referrer, DENY and CSP-protected, with no session cookie. Error views do not mount publication analytics.
- Real archived publication availability remains 410. Custom pages deliberately retain 404 for every hidden/deleted/purged state to avoid disclosing existence. Card verification remains its separate minimal, opaque-token projection.
- Retry returns to a bounded local original destination. Maintenance permits normal staff sign-in. Configured copy is loaded from the existing public configuration endpoint, never serialized as Unicode or large content into request headers. Retry-After remains30seconds for lookup failure, the configured period for maintenance and the existing60second fallback when public configuration is unreachable.
- The independent frame is server-rendered and self-hosted, without a dependency on publication navigation/footer widgets. It uses the normal framework protocol rather than the initial proposed script-free custom HTML response. The real React error boundary uses the installed Next16 `retry` transition, with pending feedback, focus and a retained error reference.

## Evidence and limits

`PUBLIC-STATE-HTTP-VERIFICATION.json` records149 real optimized HTTP and original-data checks. `PUBLIC-STATE-FAULT-VERIFICATION.json` records78 actual410/503/HEAD/Flight/security/recovery checks using one owned archived-post fixture and the bounded local public-dependency proxy. The latter is a frontend fault rehearsal, not proof of a real provider outage, saved maintenance configuration or deployed alerting.

`PUBLIC-STATE-NATIVE-VERIFICATION.json` records18 original scoped native checkpoints plus a later shared-focus refinement (19 total), including hydrated Next Link navigation, search/Back, mobile/desktop states, staff entry and actual React Retry recovery. Private screenshots distinguish initial and final container-width captures. 404 is sampled at320/375/768/1440; removed/error/maintenance states have375/1440 samples. Final error cards have16px phone gutters and768px desktop width. Visible keyboard focus is retained.

`PUBLIC-STATE-DATA-VERIFICATION.json` records exact cleanup of five custom pages and one archived-post fixture after independent original posts/archive421/cards/pages/authentication/globe/module comparisons. A fresh local MVCC backup was catalog-validated before writes; this phase does not claim its full restore. No remote or schema change occurred.

The private QA server binds to the loopback hostname `localhost`, matching installed Next's normalization of loopback IPs during internal rewrites. The production Docker binding is unchanged. Four optimized build/source receipts match; unchanged payload limits pass169886/170000 bytes of article JavaScript and147378/150000 bytes of deferred geometry at this checkpoint. Field performance, complete source/role/browser/device/assistive/provider/CI/staging acceptance and owner legal decisions remain open.
