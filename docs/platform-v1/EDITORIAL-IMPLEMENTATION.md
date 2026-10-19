# Advanced editor and private publication preview

E01 and E03 are implemented and accepted locally. The shared editor supports the FRD block catalogue, stable citations, safe links and consent-aware media. The server validates the immutable document and exact image versions before saving or publishing.

Preview saves a revision, reads its authorized public-field projection and renders the real publication shell and reader. Copied URLs are not capabilities: the API and website require the current owner or permitted independent staff account, MFA and matching revision. Preview HTML, source files and artwork are private/no-store/noindex; previews do not emit readership measurements. Submit readiness requires a successfully loaded revision and is checked again by the API.

Validation receipts: `rich-editor-unit-verification.json` (88), `rich-editor-api-verification.json` (61), `editorial-preview-api-verification.json` (130), `editorial-browser-verification.json` and `editorial-build-verification.json`. The browser receipt records scope and outstanding Q01-Q03 gates. No production change.

The preview currently matches the existing public share renderer. P06 still tracks the new green family artwork variants, overrides, cache and payload limits.
