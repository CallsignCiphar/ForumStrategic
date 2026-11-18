# Source frontend parity on staging

Use the team lead's UI commit `16142e7` (the subsequent `b7aae12` changes documents only). The prior comparison PDF is the baseline failure evidence. Compare like-for-like data and conditions to identify styling differences.

1. Port the source search overlay directly. Keep its controls, dimensions, grouping, icons and motion. Use the live search and gallery endpoints through existing frontend routing. Keep keyboard and modal accessibility, research visibility and error handling. Assert the adapter's route and category behavior, then compare browser captures.
2. Port the authentication and signup presentation, including the source chooser, shell, cards, inputs, step indicator and visible application states. Keep the verified account session, application draft, provider, rate limits and server checks.
3. Port the source public shell and pages, then contributor, reviewer and administrator screens. Connect them to the current permission-checked data and action paths. The source's fixture data and preview mode must stay local to the visual reference. Preserve the owner-specified globe and mapping policy.
4. Review each source route and responsive or interactive state with same-size rendered captures. Compare stable regions, typography, colors, icons, hover, focus and motion separately from API content. Track mismatches in STATUS and avoid replacing the existing source evidence tests with a visual assertion.
5. Run local builds and type checks, exact-source push and pull-request CI, manual merge guard and staging-only release with confirmed data preservation. Recompare the actual staging deployment before visual acceptance.

## Staging visual correction after the 161-entry audit

Use the paired screenshot report linked from H44 to check the source and deployed views. Compare matching routes, content types, responsive widths, and state. Retain the actual content and every current permission, role, legal, media, and workflow contract.

- [x] Port the public shell, homepage, and shared public page presentation. Connect managed copy and published data through the existing adapters.
- [x] Use original layouts and interaction components for full search, topics, reports, newsroom and videos. Preserve advanced discovery, empty and failure states.
- [x] Port auth and contributor/reviewer layouts using the source cards, fields and navigation. Check drafts, preview, permission denials and dependent states with existing disposable fixtures.
- [x] Port the source workspace shell and Admin/CMS surfaces. Preserve per-role navigation, real data, current revision and approval requirements, and backend actions.
- [ ] Review each component diff and compare desktop (1440 × 1000) and phone (375 × 900) browser states. Source-derived components own the visual presentation. Record configured and data-driven differences against equivalent reference states.
- [ ] Run typecheck, four optimized builds and targeted UI/workflow checks. Then verify the exact-source push/PR CI, unchanged merge guard and staging deployment guards before staging delivery. Confirm Coming Soon and noindex on production separately.
