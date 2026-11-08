# Staging launch-readiness follow-up — 8 November 2026

Owner authority: finish all remaining work that does not require owner input; deployment-controller and Lighthouse changes are explicitly approved. Deploy only to staging. Preserve every original record/file/card and production Coming soon. Keep indexing, previews and automatic releases disabled. The owner explicitly requests autonomous execution; no additional design-question pause is needed within this scope.

## Design

Retain Next.js, Drizzle/PostgreSQL, isolated runner21 and native Coolify. Add a narrowly scoped service deployment adapter beside the existing application adapter. Share fixed non-secret resource identities between offline release/Lighthouse planning and the host adapter. Do not give the CI worker production/Coolify credentials or root Docker access, enable the external Coolify API, or broaden automatic-release permissions.

The installed Coolify4.6 StartService action force-recreates every container. Instead, save configuration through the native Service model and execute a tracked native remote-process activity for one application using its generated Compose, with `--no-deps --no-build --pull never`. Validate all resources before any mutation; stop at the first failure; deploy API, Portal, CMS and website in order. PostgreSQL, scanner, catcher, volumes, secrets, network isolation, access middleware and resource limits must remain unchanged.

Only the current staging service/environment/database/volumes are writable by the new adapter. Production can be inspected for preservation/cookie isolation; production deployment remains unavailable in this follow-up. Exact source, immutable image IDs and a separate trusted-operator CI acceptance record must agree before import/deployment. Candidate artifacts cannot authorize themselves. Preserve existing source/merge gates and the old adapter's negative tests; reject retired-resource execution.

Build environment-correct staging images using the isolated builder, never inside the live production Docker engine. Inspect every image and archive before use. Where necessary, add new-IP sslip.io compatibility routes with the same staging access restrictions so new builds stop relying on retired-IP backend URLs; retain old routes until verified replacement. No new provider secret or DNS-account login is required for those aliases.

Upgrade only the approved Lighthouse pin from LHCI0.15.1 to0.16.0, with a compatible Node runtime. Keep all four URLs, three samples each, throttling, payload limits and audit thresholds. Authenticate the actual private staging origin without leaking gate credentials into artifacts or forwarding them to other origins. Verify compatibility against Lighthouse13.6.0; an absent/changed assertion must be resolved faithfully, not removed. Failed historical cohorts remain failures.

Complete meaningful API/browser/role and accessibility regressions using disposable staging/local actors and Mailpit only. Audit archive assets/credits/categories/locations without fabricating editorial facts. Inspect new-host backup/log policies and repair authorized, reversible staging issues; prepare any production-only change without deploying it. Rehearse production-shape migrations in disposable private scratch resources; never restore production data into the public staging application. No external test email, real account/MFA change, legal acceptance, paid service, guessed alert recipient or invented institutional claim is authorized.

## Completion

Passing exact-source CI/merge checks precede staging rollout. Final acceptance includes current-source API/browser/payload/Lighthouse checks, native tracked deployment evidence, original staging and production fingerprints, noindex and Coming soon. Record H41 progress and explicit owner-dependent work. An incomplete/blocked acceptance stays partial.
