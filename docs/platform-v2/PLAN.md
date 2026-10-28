# PSF V2 implementation and acceptance

Owner authority: 29 October 2026. Implement V2 on `Yaseen/v2-ui`, preserve V1 features and existing data, run and test locally, and leave production unchanged until owner review. Staging deployment is deferred by the owner's final local-first clarification. Both indexing and preview content remain off.

Baseline: accepted staging Git tree at `276b07a2fa9c7a1f25bc1351e0b5d75e3a9c3b5c`. The older scaffold in the chat workspace is not the maintained application.

## Source and scope

The supplied [V2 prototype](https://psf-prototype-git-next-redesign-ciphar1337.vercel.app/prototype) exposes 99 base screens and 45 variants. `COVERAGE.json` keeps all 144 stable V2 identifiers. Source screenshots and rendered DOM measurements are private, ignored files in `reviews/v2-ui-2026-10-29/`; desktop captures and their directory use the measured 1280px viewport. The in-app browser's viewport override did not apply, so phone QA uses the documented Chrome fallback and checks the actual viewport before accepting evidence.

Existing route templates and additional V1 capabilities are tracked separately in `V1-FEATURE-PARITY.json`. Mock names, statistics, credentials, simulated `state=` status controls and prototype navigation/debug widgets must not enter the application. Public card checks retain opaque, server-validated tokens. Production archive content, original publication dates, private data, API permissions, MFA, CSRF, rate limits and workflow restrictions are unchanged.

## Work and acceptance

1. Capture and map every source screen/state, including errors, empty states and protected views.
2. Replace the shared presentation system and public, auth, Portal and Admin layouts. Reuse real content and current APIs.
3. Retheme each module, editor, table, dialog, card, loading state and existing V1-only flow. Remove superseded presentation rather than retaining parallel V1 theme code.
4. Inspect local screenshots against source at identical actual viewport sizes. Check 320/375/390px phones, tablet, desktop and short/landscape layouts. Verify keyboard focus, reading size, reduced motion and touch targets.
5. Exercise local user stories with disposable QA fixtures and the existing API/HTTP regression suites; preserve a full archive digest before/after. All four apps must typecheck and build. Do not count an HTTP or build success as visual/interactive acceptance.
6. Commit and push only the feature branch after verified checkpoints. Source-matched CI remains required before any future merge. Do not merge, deploy, enable automation, change security settings or turn on indexing.

## Evidence rules

Implemented, visually checked, flow tested and accepted for rollout are separate states. A pending screen stays pending until its check passes. Historical V1 screenshots/provider observations are never relabelled as V2 proof. Human-only device, legal and real-provider acceptance remains explicitly separate. No new telemetry, third-party embeds, storage or policy promises are introduced by the visual migration.
