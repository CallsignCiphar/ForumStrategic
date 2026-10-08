# Deploying PSF on Coolify

This is a runbook for the person or AI agent doing the deployment. Follow it top to bottom. Every step says what to do and how to check it worked.

> **Agents:** read [`AGENTS.md`](../AGENTS.md) first. Record your progress in the **H rows** of [`docs/STATUS.md`](STATUS.md) (✅ Implemented / 🟡 Partial / ❌ Not implemented / 👤 Needs owner) as each step's check passes. If a step here turns out to be wrong, fix this document too.

- **Domain:** `forumstrategic.com` (registered at **Namecheap**)
- **Server:** a VPS running **Coolify v4**
- **Code:** the private Git repository containing this file

What was tested before handover (8 Oct 2026):
- All three Docker images built and ran.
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
- Coolify domain routing, HTTPS certificates, database creation, archive/media volumes and app deployment are pending. Do not treat DNS readiness as successful deployment.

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
   1. Coolify → **S3 Storages** → add a bucket. Backblaze B2, Cloudflare R2, Wasabi and AWS all work.
   2. Database resource → **Backups** → daily schedule, **keep 30 backups** (the Privacy Policy says backups are kept up to 30 days, then overwritten), destination = that bucket.
   3. Run one backup now, and **test a restore** into a scratch database once.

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
| Health check (Healthcheck tab) | path `/v1/health`, port `4000` |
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
| Health check | path `/login`, port `3002` |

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
| Health check | path `/login`, port `3003` |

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
| Health check | path `/`, port `3001` |

| Variable | Build? | Value |
|---|---|---|
| `API_URL` | ✅ build + runtime | `https://api.forumstrategic.com`. Must be reachable during the build, so use the public URL |
| `NEXT_PUBLIC_API_URL` | ✅ build | `https://api.forumstrategic.com` |
| `NEXT_PUBLIC_PORTAL_URL` | ✅ build | `https://portal.forumstrategic.com` |
| `NEXT_PUBLIC_RESEARCH_URL` | ✅ build | `https://research.forumstrategic.com` |
| `SITE_URL` | ✅ build + runtime | `https://www.forumstrategic.com` |
| `ALLOW_INDEXING` | ✅ build + runtime | `false` until launch day (§9) |
| `NEXT_PUBLIC_SHOW_PREVIEW` | ✅ build | **`false`**. Hides sections that still contain fictional preview content (research papers, trackers, OSINT, knowledge base, editorial board, design concepts); the research site shows an "opening soon" page with working submissions. Never set it to `true` in production |
| `REVALIDATE_SECRET` | runtime | Same as the API |

How the research host works:
- **One app, two hosts.** `research.forumstrategic.com/library` is served from the app's `/research/library` page.
- **Old research URLs:** `www.forumstrategic.com/research/...` permanently redirects (308) to `research.`.
- **Main-site pages are not duplicated:** asking for a main-site page on `research.` (e.g. `/latest`) redirects to `www.`.
- **Its own search files:** the research host has its own `robots.txt` and `sitemap.xml`.

**Check:**
- `https://forumstrategic.com` → 308 to `https://www.forumstrategic.com/`.
- The homepage loads with articles; `/atlas` shows the globe.
- `https://research.forumstrategic.com/` shows PSF Research; `/library` and a paper page load.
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

- [ ] All five hostnames have valid HTTPS certificates (padlock, no warnings).
- [ ] `https://api.forumstrategic.com/v1/health` → 200.
- [ ] `forumstrategic.com` → `www.`; `www.…/research` → `research.`; `research.…/latest` → `www.`.
- [ ] Article pages load with images (images come from `api.`).
- [ ] The site search box returns results. If not, check `CORS_ORIGINS` and `NEXT_PUBLIC_API_URL`.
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
- [ ] `curl -sI https://www.forumstrategic.com` shows `X-Frame-Options` and `Referrer-Policy`. The session cookie is `__Secure-psf_session; HttpOnly; Secure; SameSite=Lax; Domain=.forumstrategic.com`.
- [ ] CSRF: `curl -s -o /dev/null -w '%{http_code}' -X POST https://portal.forumstrategic.com/api/v1/auth/login -H 'Origin: https://evil.test' -H 'content-type: application/json' -d '{}'` → `403`.
- [ ] Postgres is not reachable from outside: `nc -vz <vps-ip> 5432` fails.
- [ ] A database backup ran, and a restore was tested once.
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
- **Security hardening still pending** (`docs/GAP-ANALYSIS.md`): CSP/HSTS headers, a neutral sign-up response, lockout abuse protection, mandatory staff 2FA, clean-up jobs.
- **Single instance per app.**

## Files referenced

| Path | Purpose |
|---|---|
| `deploy/backend.Dockerfile`, `deploy/frontend.Dockerfile`, `deploy/portal.Dockerfile`, `deploy/cms.Dockerfile` | Images (build context = repo root) |
| `deploy/postgres-roles.sql` | Database users, database and extensions (same SQL as §5) |
| `deploy/archive/package-archive.sh` | Builds the archive bundle on the owner's Mac |
| `backend/src/db/import-archive.ts` | Registers archive articles in the database |
| `backend/.env.example`, `frontend/.env.example`, `portal/.env.example` | Every variable, explained |
| `docs/ARCHIVE-IMPORT.md` | Getting the ~525 archive articles onto the live server |
| `docs/EMAIL-SETUP.md` | Free email sending and receiving, DNS records, anti-spam checklist |
| `docs/STATUS.md` | Master work list: what's implemented, partial or missing (update it as you go) |
| `docs/LEGAL-COMPLIANCE.md` | Every promise in the public policies and what makes it true |
| `AGENTS.md` | Rules for AI agents working on this repo |
