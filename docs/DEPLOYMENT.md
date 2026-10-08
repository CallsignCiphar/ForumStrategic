# Deploying PSF on Coolify

This is a runbook for the person or AI agent doing the deployment. Follow it top to bottom. Each step lists what to do and how to check it worked.

The repository was tested on 8 Oct 2026:
- all three Docker images built and ran locally
- migrations ran on a fresh Postgres 17
- the database roles script, the admin CLI and the append-only audit log were checked
- login through the Portal proxy set the shared cookie

---

## 0. What you are deploying

| Service | Folder | Port | Public domain (example) | Dockerfile |
|---|---|---|---|---|
| **PostgreSQL 17** | — | 5432 | none (internal only) | Coolify database resource |
| **API** | `backend/` (Next.js route handlers) | 4000 | `api.forumstrategic.com` | `deploy/backend.Dockerfile` |
| **Website** | `frontend/` (Next.js) | 3001 | `www.forumstrategic.com` (+ apex redirect) | `deploy/frontend.Dockerfile` |
| **Portal** (accounts, submissions, review, moderation, admin) | `portal/` (Next.js) | 3002 | `portal.forumstrategic.com` | `deploy/portal.Dockerfile` |

The production domain is **forumstrategic.com**. The canonical site is `https://www.forumstrategic.com`; the bare domain redirects to it.

How the pieces talk to each other:

```
Browser ──► www.forumstrategic.com (website) ──/api/v1/* proxy──► API ──► Postgres
        ──► portal.forumstrategic.com (Portal) ─/api/v1/* proxy──► API
        ──► api.forumstrategic.com (images, search box, newsletter, future mobile app)
API ──POST /api/revalidate (Bearer secret)──► website   (refreshes pages after publish/moderation)
```

- The site and Portal talk to the API through their own `/api/v1/*` proxy, so the login cookie is first-party.
- With `COOKIE_DOMAIN=.forumstrategic.com`, one login works on both `www.` and `portal.`.

**Key facts:**
- It is a **pnpm 10 monorepo** on Node 22. Every Docker build uses the **repository root** as its context.
- **Article archive:** the website's article archive is the `articles/` folder (scraper output). It is **baked into the API image**. To update it, commit it and redeploy the API. `articles/scraped_articles/` (raw scrape, 280 MB) is excluded by `.dockerignore`.
- **The website build needs the API live.** It pre-renders pages from the API while building, so **deploy order matters: Postgres → API → Portal and website.**
- **`NEXT_PUBLIC_*` variables are baked in at build time.** In Coolify, tick **"Is Build Variable?"** for them. Changing one means a rebuild, not a restart.
- **Run one container per app.** Do not scale the API or website horizontally yet: page caches and rate limits are per process.

---

## 1. Prerequisites (owner)

1. **Push the code to a private GitHub repository.** The project is already a git repository (branch `main`, initial commit made). Secrets (`.env`, `.env*.local`, `*.local.md`), video renders and the raw scrape (`articles/scraped_articles/`) are git-ignored on purpose.
   ```bash
   cd ~/dev_work/ForumStrategic
   git remote add origin git@github.com:<org>/psf.git   # create it as PRIVATE first
   git push -u origin main
   ```
2. **Connect Coolify to the repo.** In Coolify, add a **GitHub App** source (Sources → GitHub App) with access to the private repo.
3. **Point DNS at the Coolify server.** At the registrar or DNS host for forumstrategic.com, create these records (TTL 300 while testing):

   | Type | Name | Value |
   |---|---|---|
   | A | `@` | VPS IPv4 |
   | A | `www` | VPS IPv4 |
   | A | `api` | VPS IPv4 |
   | A | `portal` | VPS IPv4 |
   | AAAA (optional) | same four names | VPS IPv6 |

   If the DNS is on Cloudflare, start with the proxy **off** (grey cloud) so Let's Encrypt can issue certificates. If you turn the proxy on later, set `CLIENT_IP_HEADER=cf-connecting-ip` on the API and SSL mode "Full (strict)". Coolify/Traefik issues the certificates automatically once the records resolve.
4. **Size the server.** Next.js builds need about **3–4 GB RAM** each. Use at least 4 GB RAM plus swap, or build one app at a time.

---

## 2. Generate secrets

Generate these once and store them in a password manager:

```bash
openssl rand -base64 48   # SESSION_SECRET      (API only — never change after users enable 2FA)
openssl rand -base64 48   # REVALIDATE_SECRET   (same value on API and website)
openssl rand -base64 32   # psf_owner DB password
openssl rand -base64 32   # psf_app DB password
```

**Avoid `/`, `@` and `:` in the database passwords.** They go inside connection URLs. Use `openssl rand -hex 32`, or URL-encode them.

---

## 3. PostgreSQL

1. In Coolify, go to your Project → **New Resource → Databases → PostgreSQL**.
   - Image: `postgres:17-alpine`.
   - Leave **"Make it publicly available" OFF**.
2. Start it. Note the **internal hostname** shown in "Postgres URL (internal)", e.g. `postgresql://postgres:…@<uuid>:5432/postgres`. The `<uuid>` is the hostname.
3. **Create the roles and database.** Open the database resource → **Terminal** (or any shell that can reach it) and run `deploy/postgres-roles.sql` as the `postgres` superuser. Paste the file's contents into `psql`, or copy it into the container:
   ```bash
   psql -U postgres -v ON_ERROR_STOP=1 \
        -v owner_pw="'<owner-password>'" -v app_pw="'<app-password>'" \
        -f postgres-roles.sql
   ```
   This creates:
   - `psf_owner`: owns the schema and runs migrations
   - `psf_app`: used by the API; rows only
   - database `psf`
   - extensions `citext` and `pg_trgm`
4. **Turn on scheduled backups.** Database resource → **Backups**: daily, with an S3-compatible destination (Coolify → S3 Storages). Keep at least 14 days. **Test a restore once.**

The two connection strings you need next:
```
DATABASE_URL=postgres://psf_app:<app-password>@<uuid>:5432/psf
DATABASE_OWNER_URL=postgres://psf_owner:<owner-password>@<uuid>:5432/psf
```

---

## 4. API (`backend`)

**Create the resource:**
- New Resource → **Private Repository (GitHub App)** → the repo, branch `main`.
- Build pack: **Dockerfile**.
- Base directory: `/`.
- Dockerfile location: `/deploy/backend.Dockerfile`.
- Ports exposes: `4000`.
- Domain: `https://api.forumstrategic.com`.
- Health check: path `/v1/health`, port 4000. The image also has its own `HEALTHCHECK`.

**Environment variables** (runtime; none are build variables):

| Variable | Value | Notes |
|---|---|---|
| `DATABASE_URL` | `postgres://psf_app:…@<db-uuid>:5432/psf` | Least-privilege role |
| `DATABASE_OWNER_URL` | `postgres://psf_owner:…@<db-uuid>:5432/psf` | Used only for migrations |
| `RUN_MIGRATIONS` | `true` | Applies pending migrations on start; a failure stops the container |
| `SESSION_SECRET` | from step 2 | Derives the 2FA encryption key. **Never rotate casually** |
| `SITE_URL` | `https://www.forumstrategic.com` | |
| `PORTAL_URL` | `https://portal.forumstrategic.com` | Used in email links |
| `API_PUBLIC_URL` | `https://api.forumstrategic.com` | Absolute image URLs |
| `APP_ORIGINS` | `https://www.forumstrategic.com,https://portal.forumstrategic.com` | CSRF allow-list. **Must match exactly** (scheme, no trailing slash) |
| `CORS_ORIGINS` | `https://www.forumstrategic.com` | The website's search box and newsletter form call the API cross-origin |
| `COOKIE_DOMAIN` | `.forumstrategic.com` | One login across `www.` and `portal.`. Leave empty to keep them separate |
| `REVALIDATE_SECRET` | from step 2 | Same as the website's |
| `FRONTEND_INTERNAL_URL` | `https://www.forumstrategic.com` | Where the API sends cache-refresh calls. The public URL is simplest |
| `ARTICLES_DIR` | `/app/articles` | Already the image default |
| `CLIENT_IP_HEADER` | *(empty)* | Set to `cf-connecting-ip` **only** if Cloudflare proxies the domain |
| `NEWSLETTER_ENDPOINT`, `NEWSLETTER_API_KEY` | *(empty)* | Optional. Subscribers are stored in the DB regardless |

**Deploy, then check:**
- `curl https://api.forumstrategic.com/v1/health` returns `{"ok":true,"articles":…}`.
- The logs show `✓ migrations applied`.

**Create the first super admin.** This is the **only** way to create one: the UI can grant at most moderator. In the API resource's **Terminal**, run:
```bash
cd /app/backend && ./node_modules/.bin/tsx src/db/create-admin.ts you@forumstrategic.com "Your Name"
```
- It prints a **one-time password**. Sign in at the Portal, change the password, and turn on 2FA under Account.
- Run the same command with an existing email to promote that account instead.

**⚠ Never run `db:seed` or `db:reset` in production.** The seed refuses to run when `NODE_ENV=production`. It creates the fictional preview content and test accounts used locally.

---

## 5. Portal (`portal`)

**Create the resource:**
- Same repository and branch.
- Build pack: **Dockerfile**, base directory `/`, Dockerfile location `/deploy/portal.Dockerfile`.
- Ports exposes: `3002`.
- Domain: `https://portal.forumstrategic.com`.
- Health check path: `/login`.

| Variable | Build variable? | Value |
|---|---|---|
| `API_URL` | ✅ and runtime | `https://api.forumstrategic.com`. An internal URL like `http://<api-container>:4000` also works at runtime |
| `NEXT_PUBLIC_SITE_URL` | ✅ | `https://www.forumstrategic.com` |

**Check:**
- `https://portal.forumstrategic.com/login` loads.
- Sign in with the super admin. The dashboard shows the Admin section.
- The response headers include `X-Robots-Tag: noindex` and `X-Frame-Options: DENY`.

---

## 6. Website (`frontend`)

Deploy this **after** the API is healthy, because the build reads from it.

**Create the resource:**
- Build pack: **Dockerfile**, base directory `/`, Dockerfile location `/deploy/frontend.Dockerfile`.
- Ports exposes: `3001`.
- Domains: `https://www.forumstrategic.com`, plus the apex `https://forumstrategic.com`. Make the apex **redirect to www** (Coolify → Domains → redirect setting).

| Variable | Build variable? | Value |
|---|---|---|
| `API_URL` | ✅ and runtime | `https://api.forumstrategic.com`. It **must** be reachable from the build container, so use the public URL |
| `NEXT_PUBLIC_API_URL` | ✅ | `https://api.forumstrategic.com` |
| `NEXT_PUBLIC_PORTAL_URL` | ✅ | `https://portal.forumstrategic.com` |
| `SITE_URL` | ✅ and runtime | `https://www.forumstrategic.com` |
| `ALLOW_INDEXING` | ✅ and runtime | `false` until launch day (see §8) |
| `REVALIDATE_SECRET` | runtime only | Same as the API's |

**Check:**
- The homepage loads with articles.
- `/atlas` shows the globe with flashpoints.
- `/api/v1/health` (through the proxy) returns ok.
- `/robots.txt` disallows everything while `ALLOW_INDEXING=false`.

---

## 7. Post-deploy verification checklist

Run every item and record the results.

- [ ] `https://api.forumstrategic.com/v1/health` → 200.
- [ ] `https://www.forumstrategic.com` loads; article pages load; images display (images are served by `api.`).
- [ ] The search box on the site returns results. If not, check `CORS_ORIGINS` and `NEXT_PUBLIC_API_URL`.
- [ ] Portal: sign in as the super admin, change the password, enable 2FA, sign out, then sign in again with a code.
- [ ] With `COOKIE_DOMAIN` set: after signing in on the Portal, the site header shows **"My account"**.
- [ ] Sign up a new reader account in the Portal. ⚠ It cannot verify its email until email is connected (see the wiring checklist, item A1).
- [ ] Workflow end to end:
  1. Grant a test user the contributor role (Admin → Users).
  2. Submit.
  3. As editor: claim → send to review → assign 2 reviewers.
  4. Reviewers submit.
  5. A different editor approves → publish.
  6. The article appears on the site within seconds (revalidation works).
- [ ] Moderation: hide that post → the site returns 404 for it; restore it → it is back.
- [ ] Security headers: `curl -sI https://www.forumstrategic.com` shows `X-Frame-Options` and `Referrer-Policy`; the `__Secure-psf_session` / `__Host-psf_session` cookie is `HttpOnly; Secure; SameSite=Lax`.
- [ ] CSRF: `curl -X POST https://portal.forumstrategic.com/api/v1/auth/login -H 'Origin: https://evil.test' -H 'content-type: application/json' -d '{}'` → **403**.
- [ ] Postgres is **not** reachable from the internet: `nc -vz <server-ip> 5432` fails.
- [ ] A backup ran and a restore was tested.
- [ ] Uptime monitoring on `/v1/health` and the homepage (Coolify notifications, UptimeRobot or similar).

---

## 8. Launch day: switch on indexing

Do this only when the real domain is final, the legal pages are written and the preview content is removed (see `docs/WIRING-CHECKLIST.md`).

1. Website → `ALLOW_INDEXING=true` (build variable) → **redeploy**.
2. Submit `https://www.forumstrategic.com/sitemap.xml` to Google Search Console and Bing Webmaster Tools.
3. Check that `/robots.txt`, `/llms.txt` and an article's `.md` twin load.

---

## 9. Day-two operations

| Task | How |
|---|---|
| Deploy a change | Push to `main` → Coolify redeploys (enable auto-deploy, or press Deploy). Deploy the API first if the database schema changed |
| Schema change | Locally: edit `backend/src/db/schema.ts` → `pnpm --filter @psf/backend db:generate` → commit the new file in `backend/src/db/migrations/`. Production applies it on start (`RUN_MIGRATIONS=true`) |
| New archive articles | Commit the updated `articles/` → redeploy the API (and the website, for new static pages) |
| Promote staff | Portal → Admin → Users (admins can grant up to moderator; super admin only via the CLI in §4) |
| Logs | Coolify → resource → Logs. Audit trail: Portal → Admin → Audit log |
| Rotate `REVALIDATE_SECRET` | Change it on the API **and** the website, then redeploy both |
| Rotate DB passwords | `ALTER ROLE psf_app PASSWORD '…'` → update `DATABASE_URL` → restart the API |

---

## 10. Known limits at deployment time

These don't block deployment, but read them before inviting real users:

- **No email provider connected.**
  - Verification, password reset and review invitations are written to the `email_outbox` table and **not sent**.
  - Unverified users can sign in but **cannot submit**.
  - Fix: wiring checklist item A1.
- **Fictional preview content is not created in production.** The seed doesn't run there. However:
  - Research, trackers, OSINT, the knowledge base and the editorial board are still **bundled mock files** in the website and will appear publicly.
  - Fix this before indexing: wiring checklist section B.
- **Legal pages** (`/privacy`, `/terms`) are placeholders.
- **Security hardening still pending** (`docs/GAP-ANALYSIS.md`): CSP/HSTS headers, a neutral sign-up response, lockout abuse protection, mandatory staff 2FA, clean-up jobs.
- **Single instance only** (in-process caches).
- **Static pages after an archive update:** the website pre-renders article pages at build time. A newly added *archive* article appears after the API redeploys and the page cache expires (≤5 min) or the website rebuilds. Portal-published articles appear immediately.

## Files referenced

| Path | Purpose |
|---|---|
| `deploy/backend.Dockerfile`, `deploy/frontend.Dockerfile`, `deploy/portal.Dockerfile` | Images (build context = repo root) |
| `.dockerignore` | Keeps secrets, caches, videos and the raw scrape out of builds |
| `deploy/postgres-roles.sql` | One-time database roles, database and extensions |
| `backend/.env.example`, `frontend/.env.example`, `portal/.env.example` | Every variable, with an explanation |
| `backend/src/db/migrations/` | SQL migrations applied on API start |
| `docs/WIRING-CHECKLIST.md` | What is still static or not yet connected |
