# Platform v1 implementation

Updated 19 October 2026. Branch `Yaseen/platform-v1`, baseline `d41b1b5`.

## Source authority

The supplied FRD/flows define the product. Figma and the prototype Tokens board define its appearance. All five source files are retained here, verified by `sources.json` hashes. 105 prototype boards were captured in the original task workspace under reviews/platform-redesign-2026-10-17/source. `REQUIREMENTS.md` tracks every brief requirement.

The user's direct instructions override conflicting draft requirements:

- Preserve existing PostgreSQL, accounts, article IDs/slugs, original dates, images, PDFs and review records. Never reset or re-seed production or rewrite scraper output.
- Keep Coolify, established Drizzle/auth/security controls and the working globe renderer. Evolve the schema additively. The draft's proposed Neon/Vercel/Prisma stack is not a reason to replace working infrastructure.
- New public routes follow the FRD. Retain legacy redirects and session boundaries. Do not retire a service until its replacement passes end-to-end checks.
- No public Archive/recovered/migrated labels or banners (overrides FRD 7.6, 16.3, 26.5, A.2.12). Dates and genuine correction notes remain.
- Keep ALLOW_INDEXING=false and NEXT_PUBLIC_SHOW_PREVIEW=false. No fictional people, news, papers, statistics or artificial editorial photographs.
- Reader accounts, bookmarks, comments and newsletter UI are outside new v1. Preserve existing account/subscriber data.
- Existing policy promises must remain true. Integrations are pending until configured and verified; no fake success screens.

## Visual rules

Tokens board supersedes the FRD placeholder palette: primary #04411F; dark #022C15; paper #FFFFFF; ivory #FBF9F4/#F5F1E8/#E9E3D5; ink #14171A/#2E3338/#5A6169; rules #E4E2DC. Source Serif 4 editorial and Inter UI. Gold only within the existing supplied crest. Buttons/inputs 2px radius; cards/dialogs 4px; images square. Minimum touch targets 44px; phone gutters 16px; section gaps 80px desktop/48px mobile; prose max720px. Honor reduced motion and retain current-angle pause behavior.

## Current architecture and acceptance

Updated 19 October 2026. All 43 functional M/I/E/R/P work packages have local implementation evidence. This is **not** whole-platform launch approval. Eight Q packages retain the acceptance and operational gates. The authoritative package ledger is [IMPLEMENTATION-PROGRESS.json](IMPLEMENTATION-PROGRESS.json), with individual receipts; [REQUIREMENTS.md](REQUIREMENTS.md) maps all 93 original requirements.

- `frontend/`: public pages, research, contributor/reviewer Portal and staff Admin under one website origin. Same-origin proxies preserve cookie/CSRF boundaries. The old research host redirects into `/research`.
- `backend/`: permission-checked API, transactional editorial/research workflow, fixed-template page CMS, private scanned media, mail/notification workers, consent-gated measurement, append-only audit and operational health. Authentication and authorization are enforced server-side, including copied direct URLs.
- `portal/` and `cms/`: legacy compatibility apps kept until staged cutover confirms old sessions, links and workflows. Keeping these services is deliberate; unreachable v1 preview modules have separate dependency/hash retirement evidence.
- PostgreSQL remains the source for identity, workflow and managed content. The 421 original archive publications retain their IDs, slugs and dates; body/media/PDF recovery files remain in the existing article volume. The media volume holds managed uploads and private documents.
- Additive migrations 0000–0065 (66 in total) are applied in the isolated local database. Applied migration files are immutable. No v1 production migration/deployment has been performed.

| Scope | Local evidence | Remaining acceptance |
|---|---|---|
| Source/design foundation | Five source hashes, 93 mappings, 131 named Figma frames and 105 prototype boards | Exact frame/state visual acceptance is tracked separately from implemented functionality |
| Identity/RBAC | OTP, invitations, mandatory MFA, 55 permissions, profile unions, account recovery, user/application management and direct-URL denial | New-credential UI handoff, production mail/challenge and final cross-browser stories |
| Editorial/research | Article/report/research editing, scanned files, co-author consent, versions, review rounds, scheduling, updates, final PDFs/retractions | Full release story reconciliation and verified production configuration |
| Public/platform management | Real public templates, CMS/inbox/ads/cards, taxonomy, coverage, videos/social, search, SEO, analytics, notifications and settings | Owner-approved content/integrations; individual reference states; staging |
| Security/data integrity | Current route/CSRF/rank/private-media/cache tests, zero known production dependency advisories, archive checksums | Final current-build suite and live HTTPS/configuration acceptance |
| Performance/accessibility | Four mobile audits: automated accessibility 100, CLS 0, passing FCP/TBT and JS/geometry payload budgets | LCP remains above 2.5s; three-run staging gate and wider manual/device acceptance |
| Operations/release | Repeated encrypted restore, migration/least-privilege tests, capture watchdog fault suite, CI/release controller | Offsite/PITR/alerts, real GitHub/container/staging execution, protected promotion and cutover |

See [OWNER-DECISIONS.md](OWNER-DECISIONS.md) for product/legal/provider decisions. Unconfigured integrations fail closed or stay hidden; their absence is not represented as success. Required production mail, spam protection and operational controls are launch gates. Optional institutional facts, badges and social channels may remain unpublished until approved.

No production changes have been made for this branch. Indexing and previews remain disabled. Historical module/browser receipts remain available, but a module receipt does not certify all source frames or an entire release.
