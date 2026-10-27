# Pakistan Strategic Forum

Start with [AGENTS.md](AGENTS.md), then [docs/STATUS.md](docs/STATUS.md). The `Yaseen/platform-v1` branch rebuilds PSF from the supplied FRD, Figma and prototype while preserving the existing publication database and article archive. **It is not yet release-ready.** Production deployment history is tracked separately in the H rows of STATUS.

## Project structure

| Directory | Responsibility | Local URL |
|---|---|---|
| `frontend/` | Public publication, research, new contributor Portal and Admin workspace | `http://www.localhost:3001` |
| `backend/` | Next.js API, PostgreSQL/Drizzle, authentication, editorial workflow, archive loader, private files and publication projections | `http://localhost:4000` |
| `portal/` | Existing Portal retained until its replacement passes full acceptance | `http://localhost:3002` |
| `cms/` | Existing CMS retained until the replacement covers its functions | `http://localhost:3003` |
| `packages/editor/` | Shared Tiptap editor | — |
| `backend/contracts/` | Shared type-only API contracts | — |
| `articles/` | Scraper-owned source data and assets; never rewritten by the website | — |
| `deploy/` | Four app Dockerfiles and deployment helpers | — |
| `docs/platform-v1/` | Supplied sources,93 requirements, owner decisions and verification receipts | — |
| `videos/` | Separate launch-film project | — |

## Development

Use the existing private local configuration and a dedicated development database. The rebuild was tested against `psf_platform_v1` on127.0.0.1:5433; additive migrations0008–0027 were applied there only.

```bash
pnpm install
docker compose --env-file .env up -d postgres mailpit clamav
pnpm dev
```

Set each app's configuration using its `.env.example` and the deployment documentation. For an already configured local database, run `pnpm --dir backend db:migrate` to apply pending migrations. **Never seed or reset production.** The seed creates fictional preview content and is not part of the v1 release/import procedure. Mailpit captures local email; ClamAV checks uploaded documents/images.

The full source archive is under `articles/scraped_articles/`; `ARTICLES_DIR` selects the loader root. The loader also supports the earlier `posts/` and `catalog/` layout. Do not move, restructure or edit scraper output. Follow [ARCHIVE-IMPORT.md](docs/ARCHIVE-IMPORT.md) for transfer/import and original date/image preservation. The verified local dataset contains421 original full-text article records; folder counts include non-public recovery material.

## Current routes and APIs

Public: `/`, `/latest`, `/topics`, `/reports`, `/research`, `/research/papers`, `/newsroom`, `/global-watch`, `/search`, author/article/publication pages and the existing information/policy pages. Identity uses `/join`, `/sign-in` and MFA/security routes. New workspaces use `/portal` and `/admin` with API-enforced permissions. Legacy Atlas/research/contribution URLs redirect to current routes. Superseded concept, tracker, OSINT, knowledge and phone-preview mock pages have been removed.

The website reads through `/v1` API contracts. Key public endpoints include `/v1/home`, `/v1/articles`, `/v1/browse`, `/v1/search`, `/v1/topics`, `/v1/taxonomy`, `/v1/newsroom`, `/v1/globe` and `/v1/health`. Private operations enforce sessions, permissions, rank, CSRF, MFA and workflow separation of duties.

## Verification and release

See [QA-2026-10-18.md](docs/platform-v1/QA-2026-10-18.md) for the current scope and limitations:21 API suites/2,111 assertions,421 original article pages,885 archive asset/PDF URLs, four app production builds/typechecks and scoped browser user stories. These results do not certify unbuilt modules or every Figma state. Historical Lighthouse scores describe the old website and are not a performance baseline for this rebuild.

```bash
pnpm typecheck
pnpm --dir frontend exec next build --webpack
# Isolated local QA database only; suites create and clean up disposable fixtures:
pnpm --dir backend exec tsx --env-file=.env.local ../tests/platform-search-api.mts
```

Other acceptance scripts are in `tests/platform-*-api.mts`; read their database guard and environment requirements before running them. Build each app with the same Next.js webpack command from its directory. Browser checks must include desktop,375px, short dialogs and narrow320px layouts.

Keep `ALLOW_INDEXING=false` and `NEXT_PUBLIC_SHOW_PREVIEW=false`. Canonical RSS, sitemaps, Markdown and LLM exports exclude unpublished/deleted/future content. No production migration, source import or deployment is authorized by a passing local build alone: complete the remaining acceptance gates, then follow [DEPLOYMENT.md](docs/DEPLOYMENT.md). Email delivery, owner decisions, incomplete modules and staging are tracked in STATUS and [OWNER-DECISIONS.md](docs/platform-v1/OWNER-DECISIONS.md).
