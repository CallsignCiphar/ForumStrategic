# Public QR card verification

The November schema/user flows explicitly define a24-character random token at `/verify/<token>` and a minimal status/Card-ID/designation/check-time projection. The prototype's number-entry form and state/ID query parameters are illustrative; they are never authority to verify a card. The original token identity, database, counter semantics, permissions and no-delete API remain unchanged.

## Presentation and privacy

The real script-free QR response and authorized CMS preview share one source-shaped theme and presentation model: centered introduction,576px white card, mint success, source danger colours for inactive and source indigo attention for unavailable/rate-limited results. The one-column phone details become two columns when space permits. Phone actions are48px, status uses text/icons as well as colour, and visible keyboard focus uses source green.

Only active cards show Card ID, designation and the actual PKT check time. Inactive cards show Card ID and check time. Unknown, unavailable and rate-limited responses contain no card details. Holder name/photo/role/expiry are absent from the public contract. Unknown does not claim PSF issued a card. The PSF emblem is the only image. Plain first-party support links never contain the opaque token.

The standalone response now uses the exact Inter and Source Serif4 families. Two unmodified Latin variable WOFF2 assets from the existing PSF next/font build are self-hosted, preloaded and cached only at fingerprinted immutable URLs; metric-adjusted fallbacks and swap keep text available. The combined binaries are99,384bytes and load only for this standalone view. The CMS preview reuses its existing font variables. Primary font notices and byte provenance are retained beside the assets and in `CARD-FONT-PROVENANCE.json`; no third-party browser font request or new tracking/provider is introduced.

## Existing protections

A single backend lookup precedes the public document and counts one GET scan. HEAD has the same HTTP status and no scan/body; unsupported methods remain405. Unknown remains404, rate limiting429/Retry-After60 and unavailable503/Retry-After30; service failure never labels a real card invalid. Responses remain private/no-store, noindex/nofollow/noarchive, no-referrer, DENY and nonce-CSP-protected. Forged result headers and state/query parameters are ignored. The real API continues30-per-minute/IP limiting, first-scan identity locks, case-insensitive Card-ID uniqueness, rank/MFA/CSRF permissions, immutable scan totals and country-only aggregation/retention.

Only a real authorized, saved, session-bound CMS preview may choose a synthetic state. The unavailable selector now renders the unavailable state, which the old preview renderer omitted. A normal-MFA existing QA administrator with trust explicitly unchecked verified saved unavailable copy, active/mobile switching and return navigation. The same preview link is denied after sign-out. No page was published, password changed or persistent credential created.

## Evidence and scope

- `ID-CARDS-REGRESSION.json`:310 actual optimized security/API/HTTP assertions, including positive/negative projections and extra upstream identity-field exclusion. Fixtures are cleaned by that test.
- `CARD-PUBLIC-HTTP-VERIFICATION.json`:165 actual HTTP/HEAD/privacy/scan/original-data/font-byte/MIME/cache assertions. Only its unavailable/rate upstream responses are simulated by a bounded loopback proxy; the real rate limiter is separately exercised above.
- `CARD-CMS-PREVIEW-VERIFICATION.json`:8 actual HTTP denial checks; positive native preview uses the real normal-MFA session and token endpoint.
- `CARD-PUBLIC-NATIVE-VERIFICATION.json`:24 scoped native checkpoints and22 private captures, including one before image. Initial desktop failure captures retain their pre-refinement scope; final phone states and active320/375/768/1440 typography are separate.
- `CARD-PUBLIC-DATA-VERIFICATION.json`:two owned card fixtures and their detailed/daily scans removed; one previously absent draft-only verification row removed after proving zero published data/revisions. All original card/token/counter, posts/archive421, CMS/account security/globe/module fingerprints match. Both phases have fresh catalog-validated local backups; no new full-restore claim.

The API has no card-delete capability. Fixture cleanup does not change that or the custom-page-only purge boundary. Original real cards and remote data are untouched. Four optimized build/source bindings and unchanged article/globe payload budgets pass at this checkpoint. Complete source/role/browser/device/assistive/physical-card/current-source CI/staging acceptance and owner legal/rejection decisions remain separate. No alert or deployed runtime-monitor health is claimed.
