# Deploying PSF on Coolify

This is a runbook for the person or AI agent doing the deployment. Follow it top to bottom. Every step says what to do and how to check it worked.

> **Agents:** read [`AGENTS.md`](../AGENTS.md) first. Record your progress in the **H rows** of [`docs/STATUS.md`](STATUS.md) (✅ Implemented / 🟡 Partial / ❌ Not implemented / 👤 Needs owner) as each step's check passes. If a step here turns out to be wrong, fix this document too.

- **Domain:** `forumstrategic.com` (registered at **Namecheap**)
- **Server:** a VPS running **Coolify v4**
- **Code:** the private Git repository containing this file

What was tested before handover (8 Oct 2026):
- All four application Docker images built and ran.
- Migrations ran on a fresh Postgres 17. The roles script, the admin CLI and the append-only audit log were checked.
- Signing in through the Portal proxy set the shared cookie.
- Research-host routing and the bare-domain → www redirect worked.
- The archive bundle imported into a fresh database, and a second run was a safe no-op.

---

## 0. The big picture

| Address | What it is | Served by (Coolify resource) |
|---|---|---|
| `https://www.forumstrategic.com` | Public website: news, analysis, Atlas, trackers, research showcase | **website** (`frontend/`) |
| `https://forumstrategic.com` | Redirects to `www.` (the app does this itself) | **website** |
| `https://research.forumstrategic.com` | **PSF Research**: the journal site (papers, library, calls, author guidelines, scholars) | **website** (same app, different host; see §6) |
| `https://portal.forumstrategic.com` | **PSF Portal**: sign-up and sign-in for everyone; submissions, peer review, moderation, admin | **portal** (`portal/`) |
| `https://cms.forumstrategic.com` | **PSF CMS**: staff write, edit and publish articles; media library (see `docs/CMS-PLAN.md`) | **cms** (`cms/`) |
| `https://api.forumstrategic.com` | The API: data for all sites, article images, future mobile app | **api** (`backend/`) |
| *(no address)* | **PostgreSQL 17** database, only reachable inside the server | **postgres** (Coolify database) |

```
                ┌──────────────── VPS (Coolify + Traefik, ports 80/443) ────────────────┐
Browser ──────► │ website   (www. + research. + bare domain) ──/api/v1 proxy──┐          │
Browser ──────► │ portal    (portal.)                         ──/api/v1 proxy──┼─► api ──► postgres
Browser ──────► │ api       (api.: images, search, newsletter) ◄──────────────┘    │      (private)
                │ api ──POST /api/revalidate──► website (refreshes pages after publishing)       │
                │ api ── volume psf-articles (/app/articles: archive text, images, PDFs)        │
                └───────────────────────────────────────────────────────────────────────────────┘
```

**Key facts:**
- **The repo is a pnpm 10 monorepo on Node 22.** Every Docker build uses the **repository root** as its context.
- **One login everywhere.** With `COOKIE_DOMAIN=.forumstrategic.com`, signing in on the Portal also signs you in on `www.` and `research.`.
- **`NEXT_PUBLIC_*` variables are compiled in at build time.** In Coolify, tick **"Is Build Variable?"** for them. Changing one needs a **redeploy (rebuild)**, not just a restart.
- **The website build reads from the live API.** **Deploy order:** ① Postgres → ② API → ③ Portal and CMS → ④ website.
- **Run one container per app.** Don't scale horizontally yet: caches and rate limits are per process.

---

## 1. Server (VPS) requirements

| | Minimum | Recommended |
|---|---|---|
| CPU / RAM | 2 vCPU / 4 GB **+ 4 GB swap** | 4 vCPU / 8 GB |
| Disk | 40 GB | 80 GB SSD |
| OS | Ubuntu 22.04 / 24.04 LTS with Coolify v4 installed | |

- **Builds run on the server.** A Next.js build needs about 3 GB RAM. On a 4 GB server, deploy the apps **one at a time**.
- **Log rotation (required by the Privacy Policy).** First inspect the existing configuration and active containers. On the current VPS, `max-size=10m`, `max-file=3` and disabled Traefik access logs were verified on 8 October 2026; no restart was necessary. For a server without rotation, create `/etc/docker/daemon.json` with the content below, then run `systemctl restart docker` (or reboot) **before** deploying. This caps every container's logs, so old entries are overwritten:
  ```json
  { "log-driver": "json-file", "log-opts": { "max-size": "10m", "max-file": "3" } }
  ```
  Leave Traefik access logs **off** (Coolify's default). If you turn them on for debugging, turn them off again.
- **Firewall:**
  - Open only `22` (SSH), `80` and `443`.
  - Coolify's dashboard port `8000`: restrict it to your IP, or give Coolify its own domain (optional DNS record in §2) and close 8000.
  - **Never** open `5432`.

---

## 2. DNS at Namecheap

Namecheap → **Domain List** → `forumstrategic.com` → **Manage** → **Advanced DNS**.

1. **Nameservers:** keep **Namecheap BasicDNS** (Domain tab). If you move to Cloudflare later, see the note below.
2. **Delete Namecheap's default parking records** under *Host Records*. They break the site:
   - `CNAME  www  → parkingpage.namecheap.com`
   - `URL Redirect Record  @  → http://www.forumstrategic.com/`
3. **Add these records.** The current VPS public IPv4 is `103.73.102.158`. Use the address below.

   | Type | Host | Value | TTL |
   |---|---|---|---|
   | A Record | `@` | `103.73.102.158` | Automatic |
   | A Record | `www` | `103.73.102.158` | Automatic |
   | A Record | `research` | `103.73.102.158` | Automatic |
   | A Record | `portal` | `103.73.102.158` | Automatic |
   | A Record | `api` | `103.73.102.158` | Automatic |
   | A Record | `cms` | `103.73.102.158` | Automatic |
   | A Record *(optional)* | `coolify` | `103.73.102.158` | Automatic, if Coolify's dashboard gets its own domain |
   | AAAA Record *(optional)* | same hosts | VPS IPv6 | Automatic, only if the VPS has IPv6 **and** Coolify listens on it |

4. **Email records** (sending via Resend, receiving via Namecheap forwarding, plus SPF, DKIM and DMARC) are listed step by step in **`docs/EMAIL-SETUP.md`**. Add them in the same Advanced DNS screen.
5. **Check propagation** before deploying. Certificates can only be issued once DNS resolves. Each command should print the VPS IP:
   ```bash
   for h in forumstrategic.com www.forumstrategic.com research.forumstrategic.com portal.forumstrategic.com cms.forumstrategic.com api.forumstrategic.com; do echo "$h $(dig +short $h A)"; done
   ```
   You can also use https://dnschecker.org.

- **SSL certificates:** Coolify's proxy (Traefik) issues Let's Encrypt certificates automatically for every domain you add to a resource. Nothing needs buying at Namecheap.
- **Cloudflare (optional, later):**
  1. Switch the nameservers to Cloudflare and recreate the same A records.
  2. Keep the proxy **off (grey cloud)** until the certificates are issued.
  3. Then you may turn it on with SSL mode **Full (strict)**, and set `CLIENT_IP_HEADER=cf-connecting-ip` on the API.

---

### DNS preparation record — 8 October 2026

- Namecheap BasicDNS retained (`dns1.registrar-servers.com`, `dns2.registrar-servers.com`).
- Saved six A records (`@`, `www`, `research`, `portal`, `api`, `cms`) at `103.73.102.158`, each with Automatic TTL.
- Verified at **18:48 PKT on 8 October 2026**: all six hostnames return `103.73.102.158` from both Namecheap authoritative nameservers and public resolvers `1.1.1.1` and `8.8.8.8`. Detailed answers: [`dns-verification-2026-10-08.json`](dns-verification-2026-10-08.json).
- Replaced the `www` parking CNAME with an A record. Namecheap disabled its parking page and removed the default bare-domain URL redirect as part of that change.
- `cms.forumstrategic.com` is included because the newer `docs/CMS-PLAN.md` specifies a separate staff CMS application. Its deployment is tracked separately in H4; DNS alone does not deploy it.
- Existing Namecheap email-forwarding MX records and the root SPF TXT record were retained. The owner confirmed that no email provider is configured yet, so no provider-specific DKIM, sending MX/SPF, or DMARC-report destination was invented. Finish `docs/EMAIL-SETUP.md` when the provider's exact verification values are available.
- Optional `coolify` and IPv6 records were not added: they are not required for the application endpoints.
- DNS readiness was verified separately from deployment. The completed Coolify deployment and live checks are recorded in §12 below.

## 3. Code access

The project is a git repository on branch `main`. The production source is the **private** GitHub repository `yaseenayub97/ForumStrategic`, created on 8 October 2026. The current local checkout is `/Users/yaseenayub/dev_work/ForumStrategic`. For a new installation, the owner pushes `main`:
```bash
git remote add origin git@github.com:<org>/<repo>.git
git push -u origin main
```

In Coolify, use a GitHub App with access to that repository, or a dedicated **read-only deploy key**. This installation uses the key named **PSF GitHub read-only** because no private GitHub App was installed. The key is restricted to this repository. Auto-deploy and preview deployments are disabled so API/schema changes and the other apps can be deployed in the documented order. Coolify’s external API remains disabled; deployment setup uses authenticated temporary requests inside its container, without saving API settings or retaining API tokens.

What is **not** in git, on purpose:
- **Secrets:** `.env`, `*.env.local`, `*.local.md`.
- **Video renders.**
- **The raw scrape** `articles/scraped_articles/` (280 MB). It reaches the server separately as an archive bundle; see `docs/ARCHIVE-IMPORT.md`.
- **Runtime CMS uploads:** the Git ignore rule is `/media/` (root only). Do not use an unanchored `media/` rule: it would also exclude CMS media components/pages and backend upload routes. These source files must ship in Git.

---

## 4. Secrets

Generate these once on any machine and keep them in a password manager:

```bash
openssl rand -base64 48   # SESSION_SECRET     API only. Never change it after users enable 2FA
openssl rand -base64 48   # REVALIDATE_SECRET  Same value on API and website
openssl rand -hex 32      # PSF_OWNER_PW       Database owner (migrations)
openssl rand -hex 32      # PSF_APP_PW         Database app user (the API)
```

Database passwords use `-hex` because they go inside connection URLs.

---

## 5. Database (PostgreSQL 17)

### How the database works

- **One database, `psf`, with two users:**
  - **`psf_owner`** owns the tables. It is used **only** to apply migrations, automatically when the API starts.
  - **`psf_app`** is what the API uses day to day. It can read and write rows, but cannot change or drop tables, and cannot edit or delete the audit log.
- **Postgres stores:**
  - accounts, roles, sessions, 2FA (encrypted)
  - applications, submissions and every version, reviews, the editorial event history
  - published Portal articles
  - one row per archive article: moderation state, edits, hide/restore
  - reports, newsletter subscribers, saved items, Atlas flashpoints
  - the audit log and the email outbox
- **Files on a volume:** the **archive article text, images and PDFs** live on the API's persistent volume (`/app/articles`). The database holds one row per article that points to them. See `docs/ARCHIVE-IMPORT.md`.
- **Schema changes ship as migrations** in `backend/src/db/migrations/`. They apply on API start (`RUN_MIGRATIONS=true`) and are idempotent.
- **Never run `db:seed` or `db:reset` in production.** The seed creates the fictional preview content and test accounts used in development, and refuses to run in production anyway.

### Steps

1. **Create the database resource.** Coolify → Project → Environment → **+ New → Databases → PostgreSQL**.
   - Image `postgres:17-alpine`.
   - Leave **"Make it publicly available" OFF**.
   - Start it.
2. **Note the internal hostname.** On the database page, copy the **internal** URL (`postgres://postgres:…@<db-host>:5432/postgres`). `<db-host>` (a long id) is the hostname the API uses.
3. **Create the users and the database.**
   1. Open the database resource → **Terminal** and run `psql -U postgres`.
   2. Paste the block below. Replace both passwords first. It's the same as `deploy/postgres-roles.sql`.
   ```sql
   CREATE ROLE psf_owner LOGIN PASSWORD 'PSF_OWNER_PW';
   CREATE ROLE psf_app   LOGIN PASSWORD 'PSF_APP_PW';
   CREATE DATABASE psf OWNER psf_owner;
   \connect psf
   ALTER SCHEMA public OWNER TO psf_owner;
   REVOKE ALL ON SCHEMA public FROM PUBLIC;
   GRANT USAGE ON SCHEMA public TO psf_app;
   ALTER DEFAULT PRIVILEGES FOR ROLE psf_owner IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO psf_app;
   ALTER DEFAULT PRIVILEGES FOR ROLE psf_owner IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO psf_app;
   CREATE EXTENSION IF NOT EXISTS citext;
   CREATE EXTENSION IF NOT EXISTS pg_trgm;
   \q
   ```
4. **Set up backups.**
   1. Database resource → **Backups** → daily schedule; back up database `psf`, keep **30 copies and no more than 30 days**. Enable local backups immediately.
   2. For offsite protection, Coolify → **S3 Storages** → add the owner's bucket, then select it as the backup destination. The current installation has no supplied bucket, so local backups run while I4 remains pending. Do not describe them as offsite backups.
   3. Run a backup now and **test a restore into a separate scratch database**. Never restore over production to test a backup.

### Restoring a Coolify dump safely

Coolify 4.3.23 runs `pg_dump --format=custom --no-acl --no-owner`. A dump contains the data and schema but does **not** preserve PSF ownership, app grants or the audit-log privilege restrictions. Restoring as `postgres` alone is insufficient.

On the same server, with `psf_owner` and `psf_app` already present:

```bash
# DB_CONTAINER is the private Postgres container; DUMP is the chosen successful dump.
# Use a new scratch name. Do not reuse a database containing data.
docker exec "$DB_CONTAINER" psql -U postgres -v ON_ERROR_STOP=1 -d postgres \
  -c 'CREATE DATABASE psf_restore_verify OWNER psf_owner TEMPLATE template0;'
docker cp "$DUMP" "$DB_CONTAINER":/tmp/psf-restore-verify.dmp
docker exec "$DB_CONTAINER" pg_restore -U postgres --role=psf_owner \
  --exit-on-error --single-transaction -d psf_restore_verify /tmp/psf-restore-verify.dmp
docker exec -i "$DB_CONTAINER" psql -U postgres -v ON_ERROR_STOP=1 \
  -d psf_restore_verify < deploy/postgres-restore-grants.sql
```

Compare archive, flashpoint, user and audit row counts with the snapshot, and check the SQL file's privilege result is `t / f / f / f / f`. Check that table ownership is `psf_owner`. Delete **only the scratch database** after verification, and remove the copied temporary dump. On a replacement server, bootstrap the roles first with new credentials and set the API connection strings accordingly. For a real recovery, restore the matching file-volume backup as well, then validate before redirecting the API to the restored database.

The 9 October 2026 scratch restore passed with 421 archive rows, 17 flashpoints, 1 user and 11 audit rows; audit UPDATE/DELETE/TRUNCATE and app schema CREATE were denied. Evidence: [`deployment-verification-2026-10-09.json`](deployment-verification-2026-10-09.json).

The connection strings for the API:
```
DATABASE_URL=postgres://psf_app:PSF_APP_PW@<db-host>:5432/psf
DATABASE_OWNER_URL=postgres://psf_owner:PSF_OWNER_PW@<db-host>:5432/psf
```

---

## 6. Applications in Coolify

For each app: **+ New → Private Repository (with Deploy Key)** → choose the PSF read-only key, repository `git@github.com:yaseenayub97/ForumStrategic.git`, branch `main`. A GitHub App is also supported if installed later. Then on the app's **Configuration** page:
- **Build Pack:** `Dockerfile`
- **Base Directory:** `/`
- **Dockerfile Location:** as listed below
- **Ports Exposes:** as listed below
- **Domains:** comma-separated, with `https://`
- **Environment Variables:** tick **Build Variable?** where the table says ✅ build.
- **Healthcheck type: Command.** Coolify 4.3.23's default HTTP check overrides the Dockerfile check and needs `curl`/`wget`; the `node:22-slim` runtime has neither. Keep checks enabled and use:
  ```sh
  node /app/deploy/healthcheck.mjs
  ```
  The shared script selects `/v1/health` for API (`PORT=4000`), `/login` for Portal/CMS (`3002`/`3003`), and `/` for website (`3001`). Coolify’s command validator rejects quoted JavaScript, so use the script path above. Interval 15 s, timeout 5 s, retries 5, start period 60 s. The Dockerfiles already contain Node checks; do not disable health checks to work around missing utilities.

### 6.1 API (deploy first)

| Setting | Value |
|---|---|
| Dockerfile Location | `/deploy/backend.Dockerfile` |
| Ports Exposes | `4000` |
| Domains | `https://api.forumstrategic.com` |
| Health check (Healthcheck tab) | Command: `node /app/deploy/healthcheck.mjs` (`PORT=4000`) |
| **Persistent Storage** | **+ Add → Volume Mount**: name `psf-articles`, destination **`/app/articles`** |

Add a **second volume**: name `psf-media`, destination **`/app/media`**. It holds images uploaded in the CMS. **Back it up** together with the archive volume (`docs/ARCHIVE-IMPORT.md` §6); Coolify's database backups don't include volumes.

The first volume keeps the article archive across redeploys. On first start Docker fills it with the starter archive from the image. The full archive is imported later (`docs/ARCHIVE-IMPORT.md`).

| Variable | Value | Notes |
|---|---|---|
| `DATABASE_URL` | `postgres://psf_app:…@<db-host>:5432/psf` | |
| `DATABASE_OWNER_URL` | `postgres://psf_owner:…@<db-host>:5432/psf` | Migrations only |
| `RUN_MIGRATIONS` | `true` | Migrations apply on start; a failure stops the container |
| `SESSION_SECRET` | from §4 | |
| `REVALIDATE_SECRET` | from §4 | Same on the website |
| `SITE_URL` | `https://www.forumstrategic.com` | |
| `PORTAL_URL` | `https://portal.forumstrategic.com` | Links in emails |
| `API_PUBLIC_URL` | `https://api.forumstrategic.com` | Absolute image URLs |
| `APP_ORIGINS` | `https://www.forumstrategic.com,https://research.forumstrategic.com,https://portal.forumstrategic.com,https://cms.forumstrategic.com` | CSRF allow-list. Exact match: no trailing slash |
| `MEDIA_DIR` | `/app/media` | CMS uploads (the `psf-media` volume; image default) |
| `CORS_ORIGINS` | `https://www.forumstrategic.com,https://research.forumstrategic.com` | Search box and newsletter call the API directly |
| `COOKIE_DOMAIN` | `.forumstrategic.com` | One login across all subdomains |
| `FRONTEND_INTERNAL_URL` | `https://www.forumstrategic.com` | Where cache-refresh calls go |
| `ARTICLES_DIR` | `/app/articles` | The volume (image default) |
| `CLIENT_IP_HEADER` | *(empty)* | `cf-connecting-ip` **only** behind Cloudflare's proxy |
| `RESEND_API_KEY` | from Resend | Turns on email. See `docs/EMAIL-SETUP.md`. Without it nothing is sent |
| `MAIL_FROM` | `Pakistan Strategic Forum <noreply@forumstrategic.com>` | |
| `MAIL_REPLY_TO` | `editor@forumstrategic.com` | |
| `NEWSLETTER_ENDPOINT`, `NEWSLETTER_API_KEY` | *(empty)* | Leave empty: PSF runs its own double opt-in list |

**Deploy, then check:**
- `curl https://api.forumstrategic.com/v1/health` → `{"ok":true,…}`
- The logs show `✓ migrations applied`.

**Create the first super admin.** This is the only way to create one. API resource → **Terminal**:
```bash
cd /app/backend && ./node_modules/.bin/tsx src/db/create-admin.ts admin@forumstrategic.com "Full Name"
```
- It prints a **one-time password**, shown once.
- Sign in at the Portal, change the password, and turn on 2FA (Account page).

### 6.2 Portal

| Setting | Value |
|---|---|
| Dockerfile Location | `/deploy/portal.Dockerfile` |
| Ports Exposes | `3002` |
| Domains | `https://portal.forumstrategic.com` |
| Health check | Command: `node /app/deploy/healthcheck.mjs` (`PORT=3002`) |

| Variable | Build? | Value |
|---|---|---|
| `API_URL` | ✅ build + runtime | `https://api.forumstrategic.com` |
| `NEXT_PUBLIC_SITE_URL` | ✅ build | `https://www.forumstrategic.com` |

**Check:**
- `https://portal.forumstrategic.com/login` loads.
- Sign in as the super admin.
- Response headers include `X-Robots-Tag: noindex`.

### 6.3 CMS

| Setting | Value |
|---|---|
| Dockerfile Location | `/deploy/cms.Dockerfile` |
| Ports Exposes | `3003` |
| Domains | `https://cms.forumstrategic.com` |
| Health check | Command: `node /app/deploy/healthcheck.mjs` (`PORT=3003`) |

| Variable | Build? | Value |
|---|---|---|
| `API_URL` | ✅ build + runtime | `https://api.forumstrategic.com` |
| `NEXT_PUBLIC_SITE_URL` | ✅ build | `https://www.forumstrategic.com` |
| `NEXT_PUBLIC_PORTAL_URL` | ✅ build | `https://portal.forumstrategic.com` |

On the **Portal**, also add `NEXT_PUBLIC_CMS_URL=https://cms.forumstrategic.com` (build variable) so staff get an "Open the CMS" link.

**Check:**
- Sign in at `https://cms.forumstrategic.com/login` with a staff account. A reader account sees "No CMS access".
- Create a draft, upload an image (check it shows), publish, and confirm the article appears on `www.`.

**Optional hardening:** in Coolify you can restrict the CMS domain to office or VPN IP addresses (Traefik IP allow-list middleware). The API enforces staff permissions either way.

### 6.4 Website (`www.`, bare domain **and** `research.`)

**Deploy only after the API is healthy.** The build pre-renders pages from it.

| Setting | Value |
|---|---|
| Dockerfile Location | `/deploy/frontend.Dockerfile` |
| Ports Exposes | `3001` |
| Domains | `https://www.forumstrategic.com,https://forumstrategic.com,https://research.forumstrategic.com` |
| Domain redirect setting | **Allow www & non-www** (no Coolify redirect). The app itself sends `forumstrategic.com` → `www.` and keeps `research.` separate |
| Health check | Command: `node /app/deploy/healthcheck.mjs` (`PORT=3001`) |

| Variable | Build? | Value |
|---|---|---|
| `API_URL` | ✅ build + runtime | `https://api.forumstrategic.com`. Must be reachable during the build, so use the public URL |
| `NEXT_PUBLIC_API_URL` | ✅ build | `https://api.forumstrategic.com` |
| `NEXT_PUBLIC_PORTAL_URL` | ✅ build | `https://portal.forumstrategic.com` |
| `NEXT_PUBLIC_RESEARCH_URL` | ✅ build | `https://research.forumstrategic.com` |
| `SITE_URL` | ✅ build + runtime | `https://www.forumstrategic.com` |
| `ALLOW_INDEXING` | ✅ build + runtime | `false` until launch day (§9) |
| `NEXT_PUBLIC_SHOW_PREVIEW` | ✅ build + runtime | **`false`**. Hides sections that still contain fictional preview content (research papers, trackers, OSINT, knowledge base, editorial board, design concepts); the research site shows an "opening soon" page with working submissions. Never set it to `true` in production |
| `REVALIDATE_SECRET` | runtime | Same as the API |

How the research host works:
- **One app, two hosts.** `research.forumstrategic.com/library` is served from the app's `/research/library` page.
- **Old research URLs:** `www.forumstrategic.com/research/...` permanently redirects (308) to `research.`.
- **Main-site pages are not duplicated:** asking for a main-site page on `research.` (e.g. `/latest`) redirects to `www.`.
- **Its own search files:** the research host has its own `robots.txt` and `sitemap.xml`.

**Check:**
- `https://forumstrategic.com` → 308 to `https://www.forumstrategic.com/`.
- The homepage loads with articles; `/atlas` shows the globe.
- `https://research.forumstrategic.com/` shows the opening-soon page and the Portal submission link. Bundled papers/library must remain hidden while `NEXT_PUBLIC_SHOW_PREVIEW=false`.
- `https://www.forumstrategic.com/research/library` → 308 to `https://research.forumstrategic.com/library`.
- `https://research.forumstrategic.com/latest` → 308 to `https://www.forumstrategic.com/latest`.
- `/robots.txt` on both hosts disallows everything while `ALLOW_INDEXING=false`.

---

## 7. Load content (after the first deploy)

**Atlas flashpoints.** Production starts with none, so the Atlas globe is empty. Load the 17 prepared flashpoints as **unpublished drafts** (API terminal):
```bash
cd /app/backend && ./node_modules/.bin/tsx src/db/import-flashpoints.ts
```
They have not been fact-checked. An editor reviews each one in **Portal → Atlas flashpoints**, corrects it, and ticks *Published*.

**Article archive:** see below.

**What is in the archive:** the ~525 recovered PakStrategic articles (421 unique after duplicates are merged), with their images and PDFs.

**How it reaches the server:** it is **not** in git. The owner builds a bundle on their Mac and uploads it to the API's volume. A command then registers every article in the database.

The full procedure, including the data issues to fix first, is in **`docs/ARCHIVE-IMPORT.md`**. In short:
```bash
# on the Mac
deploy/archive/package-archive.sh                  # → dist/psf-archive-YYYYMMDD.tar.gz (~165 MB)
scp dist/psf-archive-*.tar.gz root@<vps>:/tmp/
# on the VPS: copy it into the API container, unpack it into /app/articles, run the import
```

---

## 8. Post-deploy verification checklist

- [x] All six hostnames have valid HTTPS certificates (padlock, no warnings).
- [x] `https://api.forumstrategic.com/v1/health` → 200.
- [x] `forumstrategic.com` → `www.`; `www.…/research` → `research.`; `research.…/latest` → `www.`.
- [x] Article pages load with images (images come from `api.`).
- [x] The site search box returns results. If not, check `CORS_ORIGINS` and `NEXT_PUBLIC_API_URL`.
- [ ] Portal: super admin signs in, changes the password, enables 2FA, signs out, then signs in with a code.
- [ ] After signing in on the Portal, the header on `www.` shows **"My account"** (shared cookie).
- [ ] On `research.`, **Submit a paper** opens the Portal form with *Research paper* pre-selected.
- [ ] Workflow end to end:
  1. Grant a test user the contributor role.
  2. Submit.
  3. Editor claims → sends to review → assigns 2 reviewers.
  4. Reviewers submit.
  5. A **different** editor approves → publish.
  6. The article appears on `www.` within seconds.
- [ ] Moderation: hide that post → 404 on the site; restore it → it's back.
- [x] `curl -sI https://www.forumstrategic.com` shows `X-Frame-Options` and `Referrer-Policy`. The session cookie is `__Secure-psf_session; HttpOnly; Secure; SameSite=Lax; Domain=.forumstrategic.com`.
- [x] CSRF: `curl -s -o /dev/null -w '%{http_code}' -X POST https://portal.forumstrategic.com/api/v1/auth/login -H 'Origin: https://evil.test' -H 'content-type: application/json' -d '{}'` → `403`.
- [x] Postgres is not reachable from outside: `nc -vz <vps-ip> 5432` fails.
- [x] A database backup ran, and a restore was tested once.
- [ ] Uptime monitoring on `https://api.forumstrategic.com/v1/health` and `https://www.forumstrategic.com` (Coolify notifications, UptimeRobot or Better Stack).

---

## 9. Launch day: let search engines in

Only after the preview content is replaced or hidden and counsel has reviewed the policies (`docs/STATUS.md` H9, I3):

1. Website → `ALLOW_INDEXING=true` → **Redeploy**.
2. Google Search Console:
   - Add **Domain property** `forumstrategic.com`. It is verified with a **TXT record at Namecheap**.
   - Submit `https://www.forumstrategic.com/sitemap.xml` **and** `https://research.forumstrategic.com/sitemap.xml`.
3. Do the same in Bing Webmaster Tools.

---

## 10. Day-two operations

| Task | How |
|---|---|
| Deploy a change | Push to `main` → Coolify redeploys (enable auto-deploy, or press Deploy). Schema change? Deploy the API first |
| Change a `NEXT_PUBLIC_*` value | Edit it → **Redeploy** (rebuild). A restart is not enough |
| Add or update archive articles | `docs/ARCHIVE-IMPORT.md` (new bundle → unpack → import). No code deploy needed |
| Promote staff | Portal → Admin → Users (admins can grant up to moderator; super admin only via the CLI in §6.1) |
| Logs | Coolify → resource → Logs. Audit trail: Portal → Admin → Audit log |
| Rotate `REVALIDATE_SECRET` | Change it on API **and** website, then redeploy both |
| Rotate a DB password | `ALTER ROLE psf_app PASSWORD '…';` → update `DATABASE_URL` → restart the API |
| Back up the archive volume | Covered in `docs/ARCHIVE-IMPORT.md` §6. The volume is **not** included in Coolify's database backups |

---

## 11. Known limits at deployment time

- **Email needs its provider key.** Until `RESEND_API_KEY` (or `SMTP_URL`) is set, emails are queued but **not sent**. Unverified users can sign in but cannot submit. Setup: `docs/EMAIL-SETUP.md`.
- **Research, trackers, OSINT, knowledge base and editorial board still use bundled preview content.** Fix this before indexing (`docs/STATUS.md` B1–B13).
- **Eight policy pages are live** (`/privacy`, `/cookies`, `/terms`, `/disclaimer`, `/copyright`, `/contributor-agreement`, `/editorial-policy`, `/corrections`). Have Pakistani counsel review them before launch (STATUS I3). Their promises depend on deployment steps here: log rotation (§1) and 30-day backups (§5). See `docs/LEGAL-COMPLIANCE.md`.
- **Security hardening still pending** (`docs/STATUS.md` F2–F5): CSP/HSTS headers, a neutral sign-up response, lockout abuse protection and mandatory staff 2FA. The retention job is implemented (F6).
- **Single instance per app.**

## 12. Production deployment record — 9 October 2026

**Coolify 4.3.23**, VPS `103.73.102.158`, project **PSF / production** (`rqihbdkjihxc2f3opuixhgnb`). Deployed in order: Postgres → API → Portal/CMS → website. All five resources are healthy; all six HTTPS hostnames validate. Other running VPS workloads remained healthy and were not restarted.

| Resource | Coolify UUID | Successful deployment | Source |
|---|---|---|---|
| Postgres 17 | `gjdyw0mjswzgn2ddrx7rynw2` | private database, no host port binding | `postgres:17-alpine` |
| API | `ctj9wg3yas0wrrlvdzswzk6y` | `zbmhiy3uvugezabjqdco3nmk` | `7d72b4d` |
| Portal | `knfnf11jvvb1zjahqvfwraoh` | `1s0bpyidjafrve0gknwta66i` | `96c44a5` |
| CMS | `7q5upg6kbk7co30qwz1ufbvj` | `vmgan8dgywae5ep4r4txjjbx` | `7d72b4d` |
| Website + Research | `xmi5kr2gqlnho6cunn3antor` | `cg8i4q76ikrvdeyvk1pywjeq` | `7d72b4d` |

Portal app source is unchanged between those two commits. At this initial deployment, the newer frontend polish remained local; §13 records its subsequent release. Later documentation-only commits do not require rebuilding application images. Auto-deploy and preview deployments remain disabled.

- API volumes are exactly `psf-articles` → `/app/articles` and `psf-media` → `/app/media`, both writable by Node UID 1000.
- `ALLOW_INDEXING=false` and `NEXT_PUBLIC_SHOW_PREVIEW=false` remain set for **build and runtime**. Both public robots files disallow `/`; all application hosts carry `X-Robots-Tag: noindex, nofollow`. Preview sections return 404, and Research shows its opening-soon page.
- Archive import: 421 full articles, original dates **10 June 2020–30 May 2024**, recovered assets and archival PDFs. Second import added 0 rows. Atlas import: 17 **unpublished drafts**; second import added 0. Public Atlas has 0 published flashpoints pending editorial review.
- Verified Portal shared-cookie sign-in, CMS staff authorization, private draft create/save, media upload/public read/alt edit/delete, and draft cleanup. Temporary verification content was never published and was removed. Anonymous CMS access returns 401; hostile-origin login requests return 403 on API, Portal and CMS.
- Verified live article body/date, featured image and archival PDF, search results, host redirects, headers and valid TLS. Public read endpoints use non-credentialed `Access-Control-Allow-Origin: *` by design (`backend/src/lib/http.ts`). The live search UI was checked in Safari separately from API checks.
- Daily **local** DB backup at **02:00 UTC**; keep 30 copies and at most 30 days. Final snapshot `kvc0mfy8ibihyswyikgtqzaf` restored into a scratch database, counts and audit grants verified, then scratch removed.
- Weekly **local** backup of **both file volumes** at **Sunday 03:00 UTC**, via `/usr/local/sbin/psf-backup-volumes.sh` and `/etc/cron.d/psf-volumes`, retained up to 30 days under `/root/backups/psf`, with **daily 03:30 UTC pruning** at 29 complete days. The script source is `deploy/backup-volumes.sh`; the weekly cron sets `PSF_API_RESOURCE_UUID=ctj9wg3yas0wrrlvdzswzk6y`. Initial backup contains both articles and media; root-only mode 0600. For restoration instructions see `docs/ARCHIVE-IMPORT.md` §6.
- First super-admin uses the owner's supplied email. Its initial login details are in the git-ignored local file `deploy/production-access.local.md` (mode 0600). Service secrets remain private in Coolify/root storage; no service-secret bundle was exported. Coolify's external API remains disabled, with no retained deployment API tokens.

**Still pending:** email-provider setup (H7), owner's offsite bucket (I4/H5), owner uptime-alert destination/account (H10), owner password change and 2FA, and a complete multi-editor publish/moderation workflow (H11). Editorial approval of the imported flashpoints, archive bylines/topics and policy counsel review remain separate launch tasks. **Do not enable indexing.**

Machine-readable evidence (no credentials): [`deployment-verification-2026-10-09.json`](deployment-verification-2026-10-09.json). The H rows in `docs/STATUS.md` distinguish completed deployment checks from those remaining launch tasks.

## 13. Latest application release — 9 October 2026

All four application images now run **`d2fc97f9ee6bc268ae4030c6a92cf2c10eb6e38a`**, pushed to the private GitHub repository's `main` branch. The release includes the Topics heading alignment, homepage rotating globe, Research launch page and absolute navigation links, plus article photo fallback and designed placeholders.

Postgres was already healthy and remained unchanged. Coolify rebuilt **API → Portal → CMS → website**, pinning each deployment to that commit so all apps used the same source. Each deployment finished successfully and its running Docker image was confirmed healthy. After verification, the configured Git revision was restored to `HEAD` for future manual deployments; auto-deploy and preview deployments remain disabled.

| App | Successful Coolify deployment | Running source |
|---|---|---|
| API | `3fk5xl2m7ujpow5sqj4jchgt` | `d2fc97f` |
| Portal | `vattn7zh6kmyxrgt83hqzjth` | `d2fc97f` |
| CMS | `4fjkapbmfvs1u3dgo3ao07ar` | `d2fc97f` |
| Website + Research | `sy4vcbbihkr6l21aqe28s1dn` | `d2fc97f` |

- API app-role authentication as `psf_app` passed. Existing `psf-articles` and `psf-media` volumes remained mounted and writable. All **421 articles have full text**; the complete database posts-table checksum is identical before and after this release. No archive import, seed or reset was rerun, and the refreshed archive files and original publication dates remain intact.
- The deployed image fallback provides **263 card images**, with designed placeholders for the other 158 articles. All 17 previously verified recovered image placements and three sampled PDFs still return HTTP 200 with their expected SHA-256 checksums.
- Eleven public HTTP checks and six login/security checks passed, including anonymous CMS denial (401) and hostile-origin login rejection (403) on API, Portal and CMS. All five PSF resources are healthy. All 13 other pre-existing running VPS containers remained running, and those previously healthy remained healthy.
- Browser checks passed at desktop and **375 px** phone width with no horizontal overflow or broken loaded images. Topics headings share the same top position and height, the homepage globe changes pixels while rotating, and Research's logo returns to `www`; its footer links also point to `www`. Research `/library` displays the launch page with HTTP 200 because its layout hides the preview children; main-site design preview routes return 404.
- **`ALLOW_INDEXING=false` and `NEXT_PUBLIC_SHOW_PREVIEW=false` remain in effect.** Both public robots files disallow `/`, and public pages retain noindex headers. Coolify's external API remains disabled, with zero retained temporary deployment tokens.
- Preflight article/media backup: `/root/backups/psf/psf-files-20261009T014039Z.tar.gz` (357,882,470 bytes, root-only mode 0600), retained under the existing daily pruning. The temporary preflight database dump was removed after the unchanged-row check; scheduled database backups and retention remain unchanged.

Machine-readable evidence (no credentials): [`latest-release-verification-2026-10-09.json`](latest-release-verification-2026-10-09.json). **H13 is complete.** The remaining owner and launch tasks listed in §12 retain their status; indexing stays off.

## 14. UI and workflow release — 9 October 2026

The public UI, Portal and CMS fixes in `docs/UI-RELEASE-2026-10-09.md` were pushed and deployed in order. API, Portal and CMS run `5fde3829c56512c83964147d65074e7d2805b892`; website runs `04d37f408e5962549a687573f4009bdf54309063`, whose only application change preserves article heading anchors. API/Portal/CMS/deploy sources are identical between those commits.

| App | Successful Coolify deployment | Source |
|---|---|---|
| API | `dn9jh4xgadgckwar2hueagf3` | `5fde382` |
| Portal | `kcuupyelsxgxdvxilzp8tzyl` | `5fde382` |
| CMS | `ihqhmndvzbxtwihvskufbrih` | `5fde382` |
| Website + Research | `48zbsfhzzcgzytk5f6dyaqdh` | `04d37f4` |

All five PSF services are healthy. The complete posts-table checksum is unchanged, preserving all 421 published articles and original dates. Both named volumes and psf_app authentication passed; 13 other VPS containers retained their IDs and running/health states. No import, reset or seed was run. Pre-release DB backup `/root/backups/psf/ui-release-20261009-before.dump` is root-only and its restore catalog was verified.

Verification: all four builds/typechecks, six workflow tests, 43 local API assertions, 16 local HTTP checks, 48 live public checks, 12 additional live checks (including read-only authenticated CMS paging) and 20 recovered asset/PDF hashes. Safari layouts and workflows were inspected privately. Local rendered article anchors were checked; source articles with no headings correctly have no contents list. See [the verification receipt](ui-release-verification-2026-10-09.json).

`ALLOW_INDEXING=false` and `NEXT_PUBLIC_SHOW_PREVIEW=false` remain set for build/runtime; robots and noindex headers passed. Git revision settings were restored to HEAD after verified builds; auto-deploy and the external Coolify API remain disabled, with no retained temporary deployment tokens. H14 is complete. H15 tracks the subsequent bottom-action mobile menu refinement.

## 15. Mobile menu follow-up — 9 October 2026

Website + Research now run **`5e7f3453aebe9c7ba9ebc35503efe78844e3fa90`**, from successful Coolify deployment **`hfqvncqalikxqyjl0u5ixfto`**. This adds bottom Subscribe/Close controls, separate scrolling, touch-target spacing, safe-area padding and a consistent tablet breakpoint. API/Portal/CMS/deploy source is unchanged from §14, so those services were not rebuilt.

Safari checks passed at 320×568, 375×844, 812×375, 1100×768 and desktop widths. Expanded navigation scrolls above the actions; Close and Escape return focus to the menu toggle; Subscribe closes the menu and reaches the newsletter. Main-site links were checked from Research. The deployed 375 px menu, newsletter destination and desktop homepage were inspected privately. Home-indicator padding uses the platform safe-area value; no physical phone test was performed.

The website image is healthy and its Git revision setting is restored to HEAD. All five PSF resources remain healthy; all 421 posts and their complete checksum are unchanged, both named volumes are intact, psf_app authentication passes, and 13 other VPS containers are unchanged. All app typechecks and the website production build pass. Live verification passed 48 HTTP/security checks and all 14 homepage stylesheet/script requests, including the new menu stylesheet. Both indexing/preview flags remain false; auto-deploy remains off.

Evidence: [mobile-menu-verification-2026-10-09.json](mobile-menu-verification-2026-10-09.json). H15 is complete. Subsequent documentation-only commits need no application rebuild.

## 16. Reader interaction follow-up — 9 October 2026

Website + Research run **`8357b7d1ef112ce475635015069bfb8265431a8c`**, successful Coolify deployment **`junxixeguqs3larkhgv6zmhl`**. Scope and local verification are in [READER-DETAIL-2026-10-09.md](READER-DETAIL-2026-10-09.md): mobile article contents, search selection/retry/bottom controls, newsletter consent validation/order, touch targets, clipboard recovery and print layout.

API/Portal/CMS/deploy sources are unchanged from `5fde382`; only the website was rebuilt. All five PSF services remain healthy, psf_app authentication passes, both named volumes are unchanged, and the entire posts-table checksum still matches the pre-release record (421 published original articles). All 13 other VPS containers retained their IDs/running/health state. No imports, seeds or production editorial writes were performed.

All app typechecks and the website production build pass. Live checks passed 48 route/security assertions and all 14 homepage stylesheet/script requests. The new CSS and consent-before-submit markup were verified. Safari at 375×568 confirmed search results, visible keyboard selection, bottom Close and newsletter empty-email focus; desktop homepage also checked. No newsletter signup was sent. Screenshots are private. Local failure recovery used only the local API; the production API was not stopped.

Git revision was restored to HEAD after healthy verification. `ALLOW_INDEXING=false` and `NEXT_PUBLIC_SHOW_PREVIEW=false` remain in build/runtime; auto-deploy remains off. No persistent deployment token or external API access was enabled. Evidence: [reader-detail-verification-2026-10-09.json](reader-detail-verification-2026-10-09.json). H16 is complete; subsequent documentation-only commits do not require rebuilding application images.

## 17. Public template and globe detail audit — 9 October 2026

Website + Research run **`5aadc24df9036efe2c4c083c6c25d0d3b3a09591`**, successful Coolify deployment **`rive0spr22yaorlnpbmabzzv`**. Scope and local evidence are in [DETAIL-AUDIT-2026-10-09.md](DETAIL-AUDIT-2026-10-09.md): persistent globe orientation, responsive section/divider spacing, Research review steps, touch targets, contrast, animation scheduling and projection work, plus explicit noindex safeguards.

The first build of 73310ab failed in Turbopack's internal Google font resolver before replacing the website. Retrying the same source succeeded (`5kmsvuzf06jlryeudvyij7mc`). Live checks then found a 320 px Defence grid overflow with production headlines absent from the local seed. The final CSS follow-up was rebuilt and deployed; the freshly loaded production homepage now measures zero horizontal overflow at 320 px. The receipt retains the failed and superseded successful attempts.

API/Portal/CMS/deploy sources are unchanged from 5fde382; only the website was rebuilt. All five PSF resources are healthy. The full posts-table checksum is unchanged, preserving all 421 articles and original publication metadata; psf_app authentication and both named volumes pass. All 13 other VPS workloads retain their container IDs, running state and applicable health state. No import, seed, reset, production editorial write or newsletter signup was performed.

All four application typechecks, the final website build, numeric globe projection regression and 15 local HTTP checks passed. Final live verification passed 54 route/content/security/launch-guard checks and all 14 homepage script/style requests. Safari desktop and phone Research, Atlas and a complete article were inspected privately; final 320 px production homepage has one h1, no broken loaded images and no sampled standalone targets below 44 px. Cached/previous-page captures were excluded from accepted evidence. Full physical-device, cross-browser, Core Web Vitals and multi-editor workflow testing remain outside this pass.

Git revision is restored to HEAD. **ALLOW_INDEXING=false** and **NEXT_PUBLIC_SHOW_PREVIEW=false** remain in build/runtime, with robots disallowing all and noindex headers. Auto-deploy remains off; the existing internal deployment helper removes its temporary token after each request and external Coolify API access remains disabled. Evidence: [globe-spacing-verification-2026-10-09.json](globe-spacing-verification-2026-10-09.json). H17 is complete; the documentation-only follow-up needs no application rebuild.

## Files referenced

| Path | Purpose |
|---|---|
| `deploy/backend.Dockerfile`, `deploy/frontend.Dockerfile`, `deploy/portal.Dockerfile`, `deploy/cms.Dockerfile` | Images (build context = repo root) |
| `deploy/postgres-roles.sql` | Database users, database and extensions (same SQL as §5) |
| `deploy/backup-volumes.sh` | Root-only article/media backup; weekly capture and daily age pruning configured on VPS |
| `deploy/postgres-restore-grants.sql` | Reapply owner/app privileges after a Coolify dump restore; preserves append-only audit access |
| `deploy/archive/package-archive.sh` | Builds the archive bundle on the owner's Mac |
| `backend/src/db/import-archive.ts` | Registers archive articles in the database |
| `backend/.env.example`, `frontend/.env.example`, `portal/.env.example` | Every variable, explained |
| `docs/ARCHIVE-IMPORT.md` | Getting the ~525 archive articles onto the live server |
| `docs/EMAIL-SETUP.md` | Free email sending and receiving, DNS records, anti-spam checklist |
| `docs/STATUS.md` | Master work list: what's implemented, partial or missing (update it as you go) |
| `docs/LEGAL-COMPLIANCE.md` | Every promise in the public policies and what makes it true |
| `AGENTS.md` | Rules for AI agents working on this repo |
