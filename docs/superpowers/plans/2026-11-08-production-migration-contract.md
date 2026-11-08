# Follow-up: first production data transition

Discovered during H42 integration, after the original controls review. The offline full78-table66→90 rehearsal preserves accounts, assignments,17 cards,421 articles and75 original tables exactly, but intentionally changes platform_roles/taxonomy_categories/taxonomy_aliases. A schema hash alone cannot authorize those changes. This is a distinct new control boundary; obtain a fresh focused review rather than treating the original review as coverage.

Owner scope remains staging/scratch only: no production execution permit, app/permission/data activation, launch or indexing change.

- [x] Watch RED tests for a schema-changing production permit lacking a data contract; fixed-table/source/schema/projection tampering; intended catalogue change versus unexpected private/content or catalogue edit.
- [x] Add a fixed66→90 contract bound to the exact runtime migration SQL/migrator/dependency inventory; forbid arbitrary excluded tables.
- [x] Keep the full checkpoint digest. Separately protect all original non-catalogue tables/columns and compare expected catalogue semantics using original identities, alias targets, rank/permissions/content/version/creation data. Normalize only migration-created UUIDs and nondeterministic catalogue timestamps. New role/category identities and referential paths must normalize deterministically; originals cannot disappear, cycles fail closed.
- [x] Fresh independent review of this new boundary and controller integration, then correct important findings with failed-first tests.
- [x] Full source binding/CI/manual expected-head acceptance, trusted-main installation, read-only production preflight and repeat isolated migration/semantic certification. No production mutation.
- [ ] Final staging source reconciliation and runtime acceptance; record exact scope, H42 and production approval/remaining owner decisions.

Review focus: a valid migration must never become an arbitrary role/taxonomy exception. Original IDs, authorisations, aliases and data remain protected. New random UUID/timestamp variation must not cause false rejection. The pre-API state uses full preservation; after API only exact independently rehearsed semantic output plus all other original records may pass. Rollback always preserves the complete current data with no migration exemptions. Missing/stale/context-swapped proof rejects before checkpoint/import. No candidate can supply controller authority.
