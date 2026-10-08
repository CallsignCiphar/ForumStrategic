# Forum Strategic — Pakistan Strategic Forum website

> **AI agents and new developers: start with [`AGENTS.md`](AGENTS.md).**

Three clearly separated parts:

| Folder | What it is | Runs on |
| --- | --- | --- |
| `frontend/` | Next.js website (UI, SEO, structured data). Talks to the backend only through its API. | http://localhost:3001 |
| `backend/` | Next.js API (`/v1/...`) + PostgreSQL. Accounts, roles, submissions, peer review, moderation, audit log, Atlas flashpoints; merges the scraped archive with editorial state. A future mobile app uses the same API. Typed contract in `backend/contracts/`. | http://localhost:4000 |
| `portal/` | PSF Portal — sign-in, accounts and the whole editorial workflow on real data. Private, never indexed. | http://localhost:3002 |
| `videos/psf-launch/` | The launch film (HyperFrames project) and its render. | — |
| `docs/` | **`STATUS.md` (master work list)**, `LEGAL-COMPLIANCE.md` (policy promises → code), `DEPLOYMENT.md` (Coolify runbook), `ARCHIVE-IMPORT.md` (archive to live server), `EMAIL-SETUP.md` (email), `GAP-ANALYSIS.md`, `backend-architecture.md`, `research-hub-plan.md`, `OVERNIGHT-REPORT.md`. | — |
| `deploy/` | Dockerfiles for the three apps and the production database roles script. | — |
| `articles/` | Article data only, no code. The scraper writes here. | — |

## Run it

```bash
pnpm install
docker compose up -d postgres          # PostgreSQL on 127.0.0.1:5433 (secrets in .env)
pnpm --dir backend db:migrate          # apply schema
pnpm --dir backend db:seed             # preview data + accounts → backend/dev-accounts.local.md
pnpm dev
```

Then open http://localhost:3001 (website), http://localhost:3002 (Portal), http://localhost:3001/app-preview (iPhone app).
`pnpm --dir backend db:reset` wipes data (keeps schema); `pnpm --dir backend db:create-admin you@example.com "Name"` creates a super admin.

## Articles folder

```
articles/
  posts/<YYYY-MM-DD>__<slug>/article.json   full scraped article (+ assets/ images)
  catalog/catalog.json                       listing metadata for articles not yet fully scraped
  catalog/images/                            listing images
```

The backend picks up new posts automatically (within a minute). A full post in
`posts/` takes precedence over its catalog entry. Point a scraper at
`articles/posts/` and keep the `article.json` schema used by the pilot post.

## API (v1)

`GET /v1/home` · `GET /v1/articles` · `GET /v1/articles/{slug}` · `GET /v1/topics` ·
`GET /v1/search?q=` · `POST /v1/newsletter` · `GET /v1/health`

Brand reference material (palette, brief, research) remains in the original
planning pack.

## Pages

Home · Articles (`/articles/{slug}`, plus a Markdown twin at `/articles/{slug}.md`) · Sections (`/topics/{topic}` and
`/topics/{topic}/{section}`) · Latest (`/latest`, filterable by format) · Search (`/search`) · Authors (`/authors/{slug}`) ·
About · policy pages (placeholders until the editors approve copy).

## SEO and AI indexing

- Server-rendered HTML for every page; canonical URLs; Open Graph and Twitter cards with generated share images.
- Structured data: `NewsMediaOrganization`, `WebSite` + `SearchAction`, `CollectionPage`, `NewsArticle`/`AnalysisNewsArticle`,
  `BreadcrumbList`, `Person`.
- `sitemap.xml`, `robots.txt` (explicitly welcomes GPTBot, ClaudeBot, PerplexityBot, Google-Extended and others), `feed.xml`,
  `llms.txt`, `llms-full.txt`, and a Markdown version of each article.
- Indexing is **off** until `ALLOW_INDEXING=true` is set on the confirmed production domain. Search results and
  not-yet-restored articles always stay `noindex`.

## Quality baseline (Lighthouse 13, production build)

| Page | Mobile (perf / a11y / best practice / SEO) | Desktop |
| --- | --- | --- |
| Home | 92 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |
| Article | 96 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |
| Section | 93 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |
| Latest | 91 / 100 / 100 / 100 | — |

Layout shift is effectively zero everywhere. All motion respects the reader's reduced-motion setting.

## Demo screens (mock data)

Public site: `/trackers`, `/trackers/{slug}`, `/research`, `/research/{slug}`, `/osint`, `/osint/{slug}`, `/knowledge`,
`/knowledge/{slug}`, `/editorial-board`, `/write`, `/account`. Trackers and knowledge pages are built only from real archive
articles; research papers, people and the OSINT sample are labelled **Demo**. Mock data lives in `frontend/src/mock`.

PSF Portal: `/login` (pick a demo persona), `/apply`, `/contributor` (dashboard, submissions, editor, submission detail
with reviews and version diff, publications, profile), `/reviewer` (invitations, review workspace), `/editor` (pipeline,
desk check and reviewer assignment, tracker composer), `/admin` (final approval, users and roles).
