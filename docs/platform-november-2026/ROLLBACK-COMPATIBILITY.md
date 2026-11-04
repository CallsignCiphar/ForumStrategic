# November rollback compatibility

Status: implementation constraint; not a deployed rollback certification.

The archived final V1 source and retained images remain recovery artifacts. Earlier API images do not understand the new inactive/deleted record states, research confidentiality models or trusted-device lifecycle. Switching only to those images after the new states are used could make inactive content visible or bypass current policy.

For the first November acceptance, keep the current compatible API/database and use the existing Coming soon gate as the safe public fallback. Do not automatically select an older API merely because its health endpoint returns200. Before promotion, record the accepted API/schema contract floor and test each proposed paired rollback against inactive/deleted records, existing manuscript confidentiality, accounts/MFA and ID-card verification.

Staging and production remain separate. Production is unchanged and stays Coming soon. A staging rollback plan must preserve the same confidentiality/availability behavior after tests have created new states. Additive migration backup restoration is an emergency recovery procedure, not a routine release switch; restoring a production backup would need explicit authorization and a plan for intervening writes.

A future controller guard must reject incompatible API/image combinations. Controller/workflow edits remain subject to the repository's specific authorization rule and exact-source release gates. No such controller change is made by this document.

New authoring records additionally require an API that understands the server-owned authoring marker, short/PDF-only reports, event attestations and registered add-and-notify bylines without treating a missing recipient response as consent. Old images may reject valid new reports, expose private coauthor contacts or incorrectly convert the workflow. Registered attribution must stay distinguishable from historical invitations in private exports and UI. These are additional paired-rollback tests, not a certification of any existing image.

Additive0084 introduces an explicitly saved Stable assessment, optional legacy headlines and server-recorded review timestamps. Any proposed November rollback pair must understand all four level keys and preserve the distinction between a current review action and unknown historical review data. Older map/admin renderers are not certified for the new level. Retain the compatible API/schema and Coming soon fallback until paired image compatibility, exact-source CI and staging acceptance are actually recorded. No controller guard or deployment is changed by this note.

Additive0087 adds default-off monthly-read preferences and bounded processing metadata. After actual opt-in, a paired API/UI rollback must understand this category, preserve legacy-client saves, keep current own-publication/required-MFA/access/preference checks and recompute counts before delivery. Do not regress to an image that sends an old queued snapshot or exposes its notice after own-submission access is revoked. The compatible current API/Coming soon fallback remains the safety floor until paired images, additional account-policy approval and exact-source CI/staging acceptance are recorded. No controller guard is changed here.
