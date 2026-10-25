# E02 media lifecycle and image controls

Started 18 October 2026. This is an implementation plan, not an acceptance receipt.

Sources: FRD sections3.7,10.4,12.16,18; retained Figma tokens/components; existing protected upload, publication and version routes. No dedicated Media Library/Cropper frame appears in the retained named-frame inventory; apply the supplied shared component system and track any visual gaps under Q01.

## Required behavior

- A new Admin media library with actual search/type/uploader/date/usage filters, guarded metadata and where-used details, replacement, deletion denial while referenced, pagination/saved views/columns/CSV. Images and document records must follow their existing resource permissions; possessing media.manage must not disclose private IDs, inbox attachments or research identities.
- Reusable image selection/cropping/focal controls for content, page artwork and profile/invitation photos. Drag/drop must use the same validated upload path as the file picker. Required credit/alt text and per-image widths survive save/preview/public rendering.
- Shared field rules from FRD18: formats, byte limits, min/recommended dimensions, fixed crop ratios and error states displayed before selection and enforced independently by the server. Preserve existing valid archive assets rather than imposing new-upload rules retrospectively.
- Author images stay private until publication. Private-file access remains scoped to owner, authorized staff or assigned review/version; public previews must not expose unpublished files.

## Existing code to reconcile

- `backend/src/server/media.ts` stores immutable files and shared media rows; the legacy CMS exposes public-only48-row lists and upload/metadata/delete routes.
- `backend/src/app/v1/me/media/route.ts` supplies the contributor picker; file access is separately checked by its `[id]/file` route.
- Page, taxonomy, newsroom and ad handlers already have specialized scan/format/reference guards. Retain those checks while adopting shared controls.
- CMS page revisions, manuscript versions, live publications and private author/reviewer previews retain media references. Replacement must preserve stable logical references while keeping old version bytes available to historical snapshots. Do not overwrite a file cached as immutable or rewrite original archive bodies/files.
- Deletion checks currently span page drafts/publications/revisions, taxonomy, submission details/versions, newsroom and post live/revision records. A complete reference inventory and transaction locks are required before replacement/deletion can be accepted.

## Work and verification order

1. Reconcile every media consumer and reference before changing storage; implement reusable bounded image-validation/crop rules and fresh authorization after processing.
2. Add versioned media metadata/immutable replacement storage and explicit current-versus-retained usage projections; additive migration only. Existing media IDs/URLs and archive files must remain usable.
3. Integrate the Admin library and contributor picker, then field-specific cropping and presentation controls. Retire superseded controls only after reference checks.
4. Exercise malformed/oversized/decompression/animated/SVG files, scanner outage, ownership/MFA/CSRF, private-document and research anonymity, copied URLs, lost responses/stale changes, concurrent use/delete/replace and in-flight revocation.
5. Verify rendering and metadata after crop/replace, old snapshots and current references, cached URLs, desktop/phone/short-screen/keyboard interactions and real drag/drop. Re-run dependent content/page/research/public-freshness suites and all four typechecks/builds; retain the421-row archive checksum.

Profile photos/role-specific fields and invitation flows remain I01/I02 dependencies; richer editor blocks remain E01. No release, provider activation, production database reset, indexing change or new retention decision is authorized by this plan.
