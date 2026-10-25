# M01 Page CMS implementation

Source: FRD12.16, the supplied Figma/prototype and current verified public copy. In progress; no production change.

- One fixed registry of supported public templates and typed fields. No arbitrary routes, layouts, HTML or script injection. Dynamic editorial listings and protected form/security behavior stay in code; their presentation copy is editable through explicit fields.
- Saved draft and published content are separate. Editors need current cms.edit and staff MFA; publishing additionally requires cms.publish. Mutations recheck permissions after transaction locks, require a reason and expected version, and append audit evidence.
- Previews use short-lived signatures bound to the page, draft revision and current staff session. The preview request still checks current account/MFA/permission. Copying a URL does not grant another reader access. Preview responses are private/no-store/noindex and omit reader measurement.
- Publish stores a revision and revalidates relevant pages. Restore creates a draft; it does not directly publish. Discard removes only the draft. No deletion of original articles or media.
- Navigation/footer fields use validated internal or approved HTTPS links. Existing settings/social/taxonomy remain their existing authoritative stores. Branding artwork uses verified uploaded assets; missing owner-supplied variants stay absent.
- Policy publishing requires recorded review of claims, updates visible date/legal-version handling and reprompts cookie choices when the cookie policy changes. Never use CMS wording to disable consent, auth or workflow constraints.
- M01 image fields reference the shared media catalogue. Full crop/replace/filter UI remains linked to E02, with usage checks including CMS drafts, published content and revision history.

Acceptance covers unknown fields/routes, malformed links/markup, CSRF/MFA/direct URL, cross-user/expired/stale preview tokens, concurrent edits/publish/restore/discard, freshly revoked roles, hidden drafts, public refresh, noindex, layouts/focus/recovery, and complete archive checksums. All remain open until receipts are recorded.

First checkpoint: additive migration0047 applied only to psf_platform_v1. Eleven initial templates (eight policies, About, Videos, Where We Are), typed shared registry, versioned CRUD/revision/media API, editor, metadata/public rendering and real session-bound previews implemented. Remaining FRD templates, navigation/footer/global artwork, full browser QA and release gates remain open. Policies share a preserved baseline package rather than duplicate bodies; dynamic acceptance versions are now wired through intake paths. No production change.
