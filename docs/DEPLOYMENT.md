# Deploying PSF on Coolify

**8November H42:** production controls/offline image recovery are implemented for fixed native services, with source acceptance and staging-only rehearsal tracked separately. No production operation permit, application rollout, launch or indexing change is made. Current operator paths and safety requirements: [production-controls-2026-11-08/OPERATIONS.md](production-controls-2026-11-08/OPERATIONS.md). H41 subsequently advanced actual staging to5ff32f1; the following migration snapshot preserves its7November date.

**Production origin migration · 7 November 2026 (H39).** Production `07aeb9a` runs on `103.73.102.156` in native Coolify service `ladkkcaxy1sopnxczr7fl9yv`. All six production A records point to the new VPS. Staging has subsequently moved to the same VPS in its own environment and service under H40. The old VPS retains cached/legacy hostname forwarding and the isolated CI worker; its old production and staging writers are stopped. See [VPS-MIGRATION-2026-11-07.md](VPS-MIGRATION-2026-11-07.md) for production storage, recovery and safe rollback. Historical standalone resource mappings require a guarded update before future source deployment. Coming soon, noindex and disabled automatic releases remain required.

**Staging origin migration · 7 November 2026 (H40).** `staging.forumstrategic.com` resolves to `103.73.102.156`. Native Coolify staging environment `2`, service `yvfjwt6ulrbgp22zzae3z2jg`, contains seven healthy independent resources, database `psf_staging` and staging-only volumes/secrets. Exact `ca00a1d` images and the 116-table/1,646-file snapshot are preserved; backups restore successfully and production remains unchanged. See [STAGING-VPS-MIGRATION-2026-11-07.md](STAGING-VPS-MIGRATION-2026-11-07.md) for budgets, access, recovery, legacy bridges and the pending guarded-controller update before a future source deployment. Automatic deployment and indexing remain off.

**25 October repository policy:** the sole owner explicitly approved removing second-person GitHub PR review while retaining protected PRs and required CI. H20 and the current `RELEASE.md` govern merges. Staging/production acceptance, disabled automation and indexing-off remain required; older dated deployment notes are historical.

This document retains the existing infrastructure and October 8–9 deployment procedure. **Platform v1 must first follow [RELEASE.md](RELEASE.md)**: separate staging, exact-commit deployment, protected promotion and the replacement acceptance gates. Do not apply an old branch-push instruction to the unfinished replacement.

**25 October email checkpoint:** Resend is verified and connected to the existing production API; the approved outbox test reached Gmail Inbox with SPF/DKIM/DMARC PASS. The PSF Editorial inbox receives through one Namecheap forward. This supersedes historical “no email provider” notes below; no v1 rollout occurred. See §18 and `production-email-verification-2026-10-25.json`.

The new website contains `/research`, `/portal` and `/admin`; the legacy research hostname redirects to `/research`. The separate Portal and CMS apps stay available until compatibility and cutover are verified. The old host/account descriptions below explain the currently deployed generation, not a requirement to rebuild those screens twice. Keep `ALLOW_INDEXING=false` and `NEXT_PUBLIC_SHOW_PREVIEW=false`.

**30 October pre-launch preparation (H35):** `PRELAUNCH-STAGING.md` governs the owner-requested custom test hostname and public Coming soon mode. Reuse environment8; never point it at the production database. Host-only production cookies and invalidated legacy sessions are prerequisites for the custom same-parent staging hostname. Current local evidence is `prelaunch-verification-2026-10-30.json`; DNS/routing/live completion must be recorded separately. The current H31 Free/manual CI policy supersedes older native-protection descriptions.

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

**Historical30October custom pre-launch checkpoint (superseded by H36 below):** main `2b698044` serves the owner-supplied film; the existing isolated four-app environment8 runs `52a71612`. The full testing website is `https://staging.forumstrategic.com`, with its existing private gate, separate `psf_staging` database/volumes/accounts/session secrets and private SMTP catcher. API/Portal/CMS retain their TLS sslip.io hosts. Only the new A staging→103.73.102.158 record was saved; the ten prior records and mail forwarding SPF are unchanged. Website `SITE_URL`/`NEXT_PUBLIC_SITE_URL`, API `SITE_URL`/`PORTAL_URL`/explicit `APP_ORIGINS`/`CORS_ORIGINS` and Portal/CMS `NEXT_PUBLIC_SITE_URL` now use the staging canonical host; the staging-only Turnstile public key is included at build/runtime. Production origins/keys/data are not shared; both authentication cookie domains are empty. Full environment fingerprint, valid-TLS/Basic gate, real staging challenge/Siteverify and opposite-origin403 checks pass. The initial TLS check stopped during certificate issuance; later verification passed without a bypass. Indexing, preview, external Coolify API and automatic deployments remain off. At that checkpoint the current-host performance gate remained pending after the recorded LCP misses; use `PRELAUNCH-STAGING.md` and `prelaunch-film-rollout-2026-10-30.json`, not older preparation notes, for the current launch state.

**31 October current pre-launch runtime (H36):** main `07aeb9a` now serves the supplied HTML announcement; isolated staging `9f38031` keeps the full test platform privately open at `https://staging.forumstrategic.com`. Identical source trees, current six-job CI/manual guards, four-app ordered native deployments, all12 unchanged custom-host Lighthouse audits/payload budgets and full archive/media/access tests pass. The new encrypted scratch-restored checkpoint and post-deployment comparisons preserve the production database,421 originals,3,222 files, accounts/MFA/provider/configuration settings and66 migrations. Indexing, preview, direct/automatic releases and external Coolify API remain disabled. No DNS/provider or password change is part of H36. Earlier film/performance checkpoints remain dated evidence; current details are in `prelaunch-html-rollout-2026-10-31.json`.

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

Coolify 4.3.23 runs `pg_dump --format=custom --no-acl --no-owner`. A dump contains the data and schema but does **not** preserve PSF ownership, app grants or the audit, inbox, CMS and media-history privilege restrictions. Restoring as `postgres` alone is insufficient.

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

Compare archive, flashpoint, user and audit row counts with the snapshot, and check the SQL file's privilege result is `t / f / f / f / f`. Check that database and table ownership are `psf_owner`. The restore helper corrects a bootstrap-owned database and conditionally restores the history restrictions present in that backup: application reply DELETE/TRUNCATE; inbox thread DELETE; inbox entry UPDATE/DELETE; CMS revision UPDATE/DELETE; and media-version INSERT/UPDATE/DELETE/TRUNCATE must be denied to `psf_app`. Preserve the sole `inbox_entries.delivery_state` column UPDATE grant. Restore the migration-defined PUBLIC function EXECUTE revokes and the intended app-only analytics-partition/custom-page-purge grants; media trigger functions remain inaccessible to direct app calls. Rerun migrations as `psf_owner` and confirm the migration ledger remains unchanged. Verify that the non-root API can read the restored archive directory and write its media directory; matching file hashes alone do not prove runtime permissions. Delete **only the scratch database** after verification, and remove the copied temporary dump. On a replacement server, bootstrap the roles first with new credentials and set the API connection strings accordingly. For a real recovery, restore the matching file-volume backup as well, then validate before redirecting the API to the restored database.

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

- **Email connection enabled25October2026 on the existing API.** Domain-restricted Resend runtime key and one real outbox/Gmail authentication test passed (§18). Platform-v1 source-form identities, signed feedback and complete production account journeys remain unaccepted. See `docs/EMAIL-SETUP.md`.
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

## 18. Production email connection — 25 October 2026

This changed only email configuration of the existing live API `ctj9wg3yas0wrrlvdzswzk6y`, image source `5fde3829c56512c83964147d65074e7d2805b892`, image ID `sha256:f683f0e4ff9005934d0d43c3c7d9b0900c4c7593c685db95b6d94cad025cb4f1`. Website source remains `5aadc24`. It is **not a platform-v1 deployment**.

Resend domain/DNS and the sending-only domain key were owner-authorised and verified. `RESEND_API_KEY` is encrypted in Coolify, runtime only, not buildtime or preview. Existing `MAIL_FROM` and `MAIL_REPLY_TO` were already correct. The private persisted runtime `.env` is mode0600. Temporary credential handoffs were removed from Mac and VPS; no credential appears in Git or this receipt.

The installed Coolify4.3.23 external API remains disabled. Scoped application-model access preserved encryption. New variable creation normally mirrors to preview; production-only `saveQuietly()` avoided this and no preview key was verified. The installed Dockerfile deployment job can force `restart_only` false and fetch/build source. To avoid deploying unreviewed source, maintenance used the existing persisted Compose file, `config --quiet`, then `up -d --no-deps --no-build --pull never` for only the API service. The exact image, non-mail environment, mounts and ports were compared before/after; no queue/deployment was active. This is an exceptional configuration-only receipt, not a substitute for the protected release path.

All five PSF resources were healthy after reload. The complete421-row posts checksum stayed `96e6fcf8ee0266609455249e75acbc96`, using `md5(string_agg(row_to_json(p)::text, '|' order by p.id))`; article/media volumes were unchanged. Two expired pending emails were not sent. Exactly one explicitly approved `provider_connection_check_20261025` row was created and sent at16:59:31UTC. Gmail placed that message in Inbox with SPF/DKIM/DMARC PASS. The first separate manual editorial reply went to Spam despite authentication PASS; no placement guarantee is claimed.

At17:09UTC, API health, website, robots and legacy Portal/CMS `/login` returned200; robots retains `Disallow: /`, noindex headers remain and both launch flags are false. The new `/admin/id-cards` returns404 because v1 is undeployed. PR1/PR2 independent reviews, supported protected promotion, HTTPS staging and outstanding browser/provider/operations gates remain. No protections or automatic-release flags were changed. Evidence: `production-email-verification-2026-10-25.json`; inbox/DNS routing: `EMAIL-SETUP.md`.

## Files referenced

| Path | Purpose |
|---|---|
| `deploy/backend.Dockerfile`, `deploy/frontend.Dockerfile`, `deploy/portal.Dockerfile`, `deploy/cms.Dockerfile` | Images (build context = repo root) |
| `deploy/postgres-roles.sql` | Database users, database and extensions (same SQL as §5) |
| `deploy/backup-volumes.sh` | Root-only article/media backup; weekly capture and daily age pruning configured on VPS |
| `deploy/postgres-restore-grants.sql` | Reapply database/schema ownership and app privileges after a Coolify dump restore; preserves audit and newer immutable history restrictions |
| `deploy/archive/package-archive.sh` | Builds the archive bundle on the owner's Mac |
| `backend/src/db/import-archive.ts` | Registers archive articles in the database |
| `backend/.env.example`, `frontend/.env.example`, `portal/.env.example` | Every variable, explained |
| `docs/ARCHIVE-IMPORT.md` | Getting the ~525 archive articles onto the live server |
| `docs/EMAIL-SETUP.md` | Free email sending and receiving, DNS records, anti-spam checklist |
| `docs/STATUS.md` | Master work list: what's implemented, partial or missing (update it as you go) |
| `docs/LEGAL-COMPLIANCE.md` | Every promise in the public policies and what makes it true |
| `AGENTS.md` | Rules for AI agents working on this repo |


## Platform v1 branch prerequisites (not deployed)

The `Yaseen/platform-v1` rebuild is in progress. Do not deploy it until K1–K8 acceptance is complete. The existing production database, article/media volumes and site remain intact. Migrations 0008–0021 are additive and have been applied only to the isolated local clone. Preserve the existing migration history.

- API: configure `TURNSTILE_SECRET_KEY`; production signup, forgot-password and repeated-failure sign-in verification fail closed when missing. `APP_ORIGINS` must include the actual main-site hostname used for Turnstile. `CHECK_BREACHED_PASSWORDS=true` is an opt-in for local testing only; production always performs the padded HIBP prefix check.
- Website: configure `NEXT_PUBLIC_TURNSTILE_SITE_KEY` at build time. Use matching keys and registered production hostnames. Retain `API_URL`, shared cookie/domain settings and the main `SITE_URL` so invitation/reset links work.
- Verify real email delivery before opening registration/invitations. Mailpit is local only; provider activation is still an owner prerequisite.
- Public routes now live under the source-only `(publication)` route group; their URLs do not change. Main-site `/sign-in`, `/join`, `/portal` and `/admin` share the existing API. Portal and CMS services remain available until their replacement and compatibility gates pass.
- Keep `ALLOW_INDEXING=false` and `NEXT_PUBLIC_SHOW_PREVIEW=false` throughout testing and deployment.

### Private document scanner and geography (branch prerequisites)

- Run a ClamAV service on the private Coolify application network before enabling document uploads. The tested image is pinned in `docker-compose.yml`; use `deploy/clamd.conf`, a persistent definitions volume, and sufficient RAM (the local test uses a 3 GB limit). Never publish port 3310 to the Internet. Definitions must update successfully and the scanner must report ready before rollout.
- Set API `CLAMD_HOST` to the private service name and `CLAMD_PORT=3310`. Locally the optional `documents` compose profile binds 3311 on loopback only. Missing or unavailable scanner leaves uploads unreadable, retries with backoff and ultimately rejects; do not disable scanning to clear a queue.
- Private originals and processed files are under `/app/media/documents/<id>/`; retain the `psf-media` volume and include it in the existing private backup/retention policy. Do not proxy this folder as public static files. `/v1/files/:id/content` performs authentication and version/identity checks.
- Website proxies permit up to 52 MB; API enforces purpose-specific limits (50 MB reports, 20 MB manuscripts/supplements/annotations, 10 MB title pages). Verify the reverse proxy permits this request size and sufficient upload time without exposing the scanner.
- Docker builds now include the shared `packages/editor` workspace manifest. Do not build a single app from a subdirectory context; use repository root as before.
- Import the checked-in public geography dataset with `backend/src/db/import-locations.ts` after the additive migrations; it upserts standard location IDs without touching archive content. Source checksums/licences live in `backend/data/geography/`. Verify expected country/city counts and API search before exposing new forms.
- After rebuilding a staging database, restore this reference catalogue before accepting publication and contributor flows. On 30 November 2026 the staging import populated 183,363 locations and 245 countries. The API verified Pakistan and Karachi. Confirmed article-to-location links are editorial records and need separate verification.
- Local evidence: 100 document checks, 91 editorial checks and 25 publication HTTP checks, all archive checksums unchanged. Production scanner, migrations and these flows are not deployed. K1–K8 and deployment prerequisites remain open.

- Public document downloads must pass through `/media/documents/:id`; this resolves the published snapshot and purpose allowlist. Never expose the underlying directory. Smoke-test unpublish revocation and denial for private working files after deployment. Verify `/api/revalidate` accepts the configured secret without a canonical-host redirect, rejects unauthenticated requests, and refreshes article/research/newsroom tags.

- Email changes require working delivery to the new address and an old-address security notification. Verify OTP expiry/replay denial and other-session/reset-link revocation. Migration 0016 is local only; account-security-verification.json records 65 checks. Include the new pending-email-change table in existing private DB backups and daily cleanup.

- Migration0017 adds the login attempt window; migration0018 adds identity-document deletion deadlines. Before launch, verify a real production login challenge (local tests mock vendor responses), optional application-ID processing, reviewer denial, 30-day access expiry and physical cleanup. Application IDs share the private media volume and must never be served statically. Scanner outage must keep them unreadable. Identity76, account-security65, login56, application-file50 and manuscript-document100 checks currently pass locally.

- Migration0021 adds account-ban states and a private authorship index. Keep removed records out of public feeds and preserve their tombstones. All publishing/moderation workers must use the shared account/post locks. Check permanent restrictions, repeated co-author bans, legacy restore denial and the public410 page in staging; the frontend's uncached availability gate requires a reachable internal `API_URL` and fails with503 when publication state cannot be verified. No new external provider or production configuration was activated.

Research workflow additions (local, not deployed): migrations0028–0029 add reversible draft deletion, explicit editorial return states, screening and structured review records. Apply additively after backup/restore rehearsal. The single API process runs an idempotent five-minute research deadline job. Keep indexing and previews false.

Local0030 adds notification/preferences/outbox linkage and versioned platform settings. Apply it only after the same backup/restore rehearsal as0028–0029. The legacy Portal authoring screens now redirect/link to the unified website editor; deploy the matching website before enabling those Portal links. Portal/CMS services are not yet retired. Notifications and review jobs run in the single API worker; local Mailpit evidence is not production delivery acceptance.

Local0031 adds research publication metadata only. The backend bundle now includes `backend/assets/pdf` (existing PSF logo, licensed Inter/Source Serif fonts) and PDF-LIB font support. Keep those assets with the backend Docker context. Derived publisher editions live under the existing media volume, beside their private source documents, and are regenerated after30day cache cleanup. This migration and PDF path are not deployed until the whole-platform release gates pass.

- Local0032 adds a nullable research-retraction notice and an UPDATE trigger that prevents changing or clearing an existing notice. Rehearse on staging before deployment; preserve this notice when importing/restoring data. Runtime watermarking uses the same PDF assets and media volume as0031. Indexing remains disabled.

- Local0033 adds article/report co-author invitations and authenticated byline consent. Deploy matching API and website together after acceptance. Old Portal authoring links must continue to resolve to the unified editor; direct API submissions with invitations require the current byline state token. Existing published/archive records are not rewritten. Verify private invitation/media routes, N17 delivery and current-role checks on staging. No new service or volume.

- Local0034 adds staff ID cards, country-only scans and daily scan totals. Apply this additive migration with the matching API/website; never rewrite archive rows. Public `/verify/[token]` is unlinked, noindex/nofollow/noarchive, uncached, and has no public navigation or cookie provider. GET counts one verification; HEAD probes do not. Verify30requests/minute/IP through the actual public proxy, not only direct API. Both services must use the same `CLIENT_IP_HEADER`; do not expose an API bypass that accepts forged forwarding headers. Traefik must overwrite those headers, or Cloudflare must be the sole source of its named header.
- Optional `GEOIP_COUNTRY_DB` on API points to a **licensed local Country MMDB**, mounted read-only outside the application image and updated by the operator. The reader checks for file updates every30seconds. It sends no visitor IP to a third party. Missing/unreadable lookup is shown to cards staff and records `unknown`; this remains an explicit country-reporting deployment gate. Never deploy the synthetic MaxMind test database. No owner service credentials or paid licence is fabricated.
- Card scan details expire after90days only once represented in daily country/count audit totals. Daily aggregation is idempotent and checks every15minutes; retention runs daily. Total counts and append-only audit remain intact (O18). Back up card tokens with the database, exclude verification paths from access-log exports/third-party telemetry, and never regenerate tokens or reuse card IDs during migration. Admin edits/activation require current permission and MFA; ID/designation lock in both API and database after first scan.

### M06 security-notice release checks

- Apply additive0035 (`sessions.browser_key_hash` and its lookup index) before the updated API. The marker cookie uses the session cookie's domain and Secure-prefix rules. Preserve **both** Set-Cookie headers through the website/Coolify proxy. It is not an authentication credential, has no analytics use and must never exempt a login from password/MFA/CSRF or rate checks. Existing sessions remain compatible.
- Verify a successful new-browser sign-in, same-browser re-sign-in, MFA enabling and recovery-code regeneration deliver mandatory security mail. Enabling MFA must end every other session. Test the local Country MMDB only if licensed/configured; unavailable country remains explicit. Production email delivery remains Q05 and needs the owner's provider.

### Public forms and staff inbox release checks (M02)

Apply additive migrations0036–0037; preserve the original421 archive rows. Confirm all four source mailboxes and the configured outbound provider, and verify Reply-To reaches the staffed inbox. Set the four `MAIL_FORM_*_FROM` variables from approved real identities, never the local test addresses. Check Turnstile site/secret keys together, allowed hostnames and actions `form-contact`, `form-corrections`, `form-advertise`, `form-copyright`. Production fails closed if verification is unavailable. Existing ClamAV private-document worker and persistent media volume are required for supporting files; no attachment is readable before scanning. The proxy must overwrite trusted client-IP headers; network/email block keys are HMACs. Licensed local country MMDB is optional; absence displays country unavailable.

Test anonymous, viewer-only, manager, MFA-pending, revoked-role and copied attachment-link access. Signed attachment links are session-bound and expire in five minutes. Verify real provider outage/retry, visible queued/failed states, scan rejection, staff assignment and published-only correction history. Confirm originals remain immutable and staff history is append-only for `psf_app`; only delivery-state updates are granted on entries. Source enquiry/notes/replies have no automatic destructive purge until retention is approved. Source mailboxes (O5), budget ranges/media kit (O13), campaign conversion (M03) and final cross-browser/release acceptance remain separately tracked.

### Advertising foundation release checks (M03, in progress)

Apply additive0038–0039 after0037. Keep `MEDIA_DIR` on the existing private persistent volume and ClamAV reachable; do not publish `advertising/` as a static directory. API public creative routes check the current booking on each uncached request. Leave `ADS_TOPIC_TARGETING` blank until owner decisionO17 is approved; only explicit `all_topics` enables topic placements. Test two concurrent overlapping bookings, paused/expired public revocation and private contact isolation before release. Draft and paused campaigns reserve their windows; only archiving frees them. Unreferenced uploads expire after7 days while saved references are retained. Campaign reporting, public rendering and release acceptance remain in progress.


Advertising measurement (0039): preserve the monthly-partitioned analytics_events, analytics_receipts and ad_daily_stats tables. The narrowly scoped psf_ensure_analytics_partitions function is owned by psf_owner and executable by psf_app only; it maintains the previous/current/next two PKT months and can move fallback rows transactionally. The application still has no general DDL permission. Daily cleanup first aggregates older event days idempotently, then truncates IPs older than90days and removes raw events older than13months. Keep daily aggregates and append-only staff audit records. The single-instance API retention scheduler also maintains future partitions. Confirm the production proxy overwrites forwarded-IP headers; unknown/unparseable addresses are not measured. Only current Analytics consent permits ad collection; no new persistent visitor cookie is set. Private campaign exports require ads.view and MFA; raw reader IPs/hashes are excluded. Reports show measured consenting traffic only. Geography stays Unknown unless a licensed local country MMDB is configured. Verify consent rejection, actual visible impressions, pause/expiry, CSV/PDF exports and fail-closed permissions in staging before release.

### Readership measurement (M05)

Mount a licensed GeoLite2 City database read-only and set GEOIP_CITY_DB to its absolute path. Country/region/city stay unknown when unavailable; no visitor IP is sent to an external lookup. Refresh licensed files atomically at least weekly through the operator’s configured job. Optionally set ANALYTICS_CRAWLER_CIDRS_FILE to an operator-maintained JSON array of verified crawler CIDRs; user-agent/prefetch exclusions remain active without it. The existing daily retention worker rolls reader aggregates up before90-day IP masking and13-month raw deletion. Verify the worker and optional-cookie behaviour in staging. Analytics consent is mandatory; do not invent historical counts or expose raw public counts. Keep ALLOW_INDEXING=false and NEXT_PUBLIC_SHOW_PREVIEW=false.


### Private application document previews (platform v1)
The API image installs `poppler-utils`; `pdftoppm` rasterises one requested page of an already scanned application ID PDF. `PDFTOPPM_BIN` optionally selects an absolute local executable path. No external rendering service is used. The route requires current file/application access before and after rendering, limits each user to60 requests/minute and the process to2 concurrent renders, with20second/1800px bounds. Source downloads additionally require `users.edit` for staff. Check an image and a multipage PDF in staging before release. Institution-domain review indicators use the owner-curated `platform_settings` record `institution_domains` (array of `{institution, domains}`); an absent mapping stays explicitly unknown. The full settings editor is tracked under M09.

### Platform v1 optional video integration

Configure `YOUTUBE_API_KEY` only in the API environment, restricted to YouTube Data API v3 and the API server as appropriate. Enter the owner's verified UC channel ID in Settings → Integrations. CMS → Videos reports the actual sync state; empty configuration performs no provider requests. Synchronization runs every6hours with a cross-process advisory lock; recent good data survives failures. Check successful sync, channel ownership, quota and provider playback before launch. Optional official social accounts and post URLs are managed under Social channels, with a separate per-provider embed enablement in Integrations and per-reader consent. Credentials never belong in frontend build args.

### Owner-confirmed official YouTube channel (platform v1, not deployed)

The verified, non-secret channel record is `backend/src/db/official-channels.json`. After platform-v1 migrations and before public verification, run `tsx src/db/configure-official-channels.ts --apply` in the API environment. It adds the owner-approved YouTube channel/profile only when absent, retains unrelated settings, audits changes and refuses to replace a different channel. Repeating it is a no-op. Configure the YouTube Data API key privately using the existing `YOUTUBE_API_KEY` server variable, then synchronize and verify the real catalogue; never place the key in the browser. Local configuration is complete, but production activation is still pending.

- 19 October2026 — I06 worker: API instrumentation prepares queued account exports every minute and clears expired encrypted snapshots/link hashes. Downloads always enforce24-hour expiry and current owner/account access. Export metadata expires after90days. Uses existing SESSION_SECRET field encryption and existing outbox; no new volume/provider. Production email provider and O9 remain gates.

### Platform v1 content recovery (0054–0055; not deployed)

Apply the additive migrations before the new API. Preserve the existing archive and media volumes. The daily retention job now purges editorial payloads after the fixed 30-day recovery period; it keeps URL tombstones so archive imports cannot resurrect removed publications. It never purges bans/retractions, immutable audit, the original archive source folders or reusable library media. Unreferenced private attachments retain their existing cleanup.

Before release, inspect legacy deleted records that lack `deleted_at` or `deleted_from_status`. They intentionally remain excluded from automatic purge/recovery: do not invent deletion dates or previous states. Reconcile those records against reliable audit history, with an explicit migration only when evidence supports it. Verify the retention schedule, backup restore and public410 checks in staging. Keep `ALLOW_INDEXING=false` and `NEXT_PUBLIC_SHOW_PREVIEW=false`.

### Platform v1 update-request migration (not deployed)

Apply additive0056 with the other pending migrations. Publication update requests and append-only response history use existingPostgres; private evidence uses the API media volume and existing scanner. Request evidence is excluded from the general library and cleaned only by editorial retention. No new external provider is required. Mail delivery still requires verified production configuration.

### Platform v1 release additions — discovery and redirects

Apply additive migration0062 after the existing migrations. After archive import, dry-run/review/apply `src/db/import-redirects.ts` using the API's configured article volume. Review conflicts without overwriting source rows. Run `src/db/audit-archive.ts` and retain its report with release evidence. Sitemaps are indexed by family at `/sitemap.xml`, with `/sitemaps/news.xml` limited to recent original publication dates; RSS is available at `/rss.xml` and `/rss/<topic>.xml`. Private/unpublished records are excluded at request time. Keep `ALLOW_INDEXING=false` and `NEXT_PUBLIC_SHOW_PREVIEW=false`; generating feeds does not authorize indexing. Test legacy-host TLS, canonical301 destinations, archived article dates/media, disabled redirects and new-publication source protection in staging before release.

### Platform v1 security release gates (Q04/Q07; local implementation)

Apply additive migration0063 before deploying the new API. It caps existing staff session settings at8hours; existing sessions are rechecked on every request. Nonce-bearing HTML is dynamically rendered and must not be cached at an upstream CDN. Keep API/HTML private routes uncached and preserve CSP headers through Traefik.

All four Docker build contexts must include `shared/`. The main site's `SITE_URL`, browser API origin and legacy apps' public site URL must be the real HTTPS origins. They enable HSTS (`max-age=63072000; includeSubDomains; preload`); verify all subdomains use valid TLS before release. Header support does not mean the domain has been submitted to a preload list. TLS policy, old-domain routing and external header checks remain staging gates.

Set website `SECURITY_CONTACT` only to an owner-confirmed monitored `mailto:` inbox or HTTPS disclosure form. The RFC9116 route `/.well-known/security.txt` returns503 while unconfigured, including during maintenance. Verify contact receipt before launch. Reference: https://www.rfc-editor.org/rfc/rfc9116 . No domain/mailbox is fabricated.

Indexing and preview content remain disabled: `ALLOW_INDEXING=false`, `NEXT_PUBLIC_SHOW_PREVIEW=false`.

### Platform v1 mail feedback (0064; not deployed)
Apply0064 additively and set API-only `RESEND_WEBHOOK_SECRET` from the PSF Resend webhook. Keep the session secret stable: suppression identifiers use a purpose-separated keyed hash. Coordinate any session-secret rotation with suppression migration/provider reconciliation. See EMAIL-SETUP.md for exact endpoint/events and live validation. Never install the local synthetic test secret on staging or production. Do not replay old verification links. Provider feedback and queue summaries are private to current Super Admin settings access; account holders see only their own issue.

## Platform v1 operations gate (19 October2026)

Use [OPERATIONS.md](OPERATIONS.md) for authenticated job health, encrypted capture, new-database restore and incident handover. Local66-migration recovery passed; offsite storage, continuous WAL/PITR, external alert delivery and production pause supervision remain release gates. Do not equate a successful database backup job with verified recovery.

Platform v1 CI/staging/promotion preparation: [RELEASE.md](RELEASE.md). Both automation flags remain disabled. The current local rebuild must complete its acceptance gates before any merge/deployment.

## 19. Isolated live platform testing (H21 technical deployment complete)

The owner requested a live Admin and full platform for testing on25October. Use the separately isolated staging resources from RELEASE.md before production promotion. SSH identity is pinned to the owner-confirmed ED25519 fingerprint. The installed Coolify management host is HTTPS, but its external API is disabled; use its installed local administration helpers over verified SSH rather than enabling a public API or adding a broad permanent token. Preserve the exact-source, all-resource preflight and ordered deployment checks and record native deployment IDs. No automatic release flag or indexing setting changes.

The website Dockerfile now explicitly accepts `NEXT_PUBLIC_TURNSTILE_SITE_KEY` as a build argument, matching the documented client requirement. Keep it at build time as well as runtime when configuring a real environment. This does not supply keys, waive challenge verification, or approve registration/provider acceptance.

### H21 private DNS correction (27October2026)

Installed Coolify4.3.23 puts timestamped container names on the destination network. When using `API_URL=http://<api-resource-uuid>:4000`, explicitly configure that API resource UUID in its `custom_network_aliases` field. Likewise, configure the website UUID when `FRONTEND_INTERNAL_URL` uses it for authenticated cache revalidation. `connect_to_docker_network=true` alone does not supply these stable names. Apply the setting through a normal pinned deployment, then inspect the real network aliases and test the API from the actual website image/network. Do not change API URLs to another environment or disable the homepage health check.

The27October probe reproduced the failed website with the accepted4a88e5a image: missing API DNS gave EAI_AGAIN, homepage503 and API proxy500; the same API over valid public HTTPS returned200. Only isolated environment8 API/website alias settings were changed. Verify actual anonymous API proxy responses from legacy Portal/CMS too: their login-page health checks alone do not prove backend connectivity. This is staging acceptance; full production promotion remains gated by RELEASE.md.

H21 technical acceptance completed27October: source4a88e5a is live on all four isolated testing apps. API deployment `zoxkwkj76jmqetozrimwe2zi`, Portal `9ycthgwdztsdymgfstsouxv6`, CMS `ievrj6i8svba8prdgagdmmgd`, website `gjijorldo14vpgqofs9effhm`. All real API proxies and website homepage/robots pass, and owner sign-in through the website preserves cookies and MFA/CSRF boundaries. Testing entry: https://psf-website-test.103.73.102.158.sslip.io/admin/id-cards . The testing access gate and app Admin are separate logins; private credentials stay in the ignored access file. The owner must enrol their authenticator and save recovery codes before staff tools open. No new production rollout, automatic-release flag or indexing change. Receipts: `staging-deployment-verification-2026-10-27.json`, `staging-admin-access-verification-2026-10-27.json`.

## 20. Owner-authorised production v1 cutover —27October2026 (H23)

Follow RELEASE.md and the dated production handoff. The owner explicitly requested this deployment; automatic release flags stay off. Existing project5/environment5, PostgreSQL17 resource gjdyw0mjswzgn2ddrx7rynw2/database psf and both original volumes are retained. The exact accepted main commit is898e5e4744c595d1cdfe4cdf48348ecf271140b2 (PR6, main CI40517217720).

| Application | Existing resource | Completed native deployment |
|---|---|---|
| API | ctj9wg3yas0wrrlvdzswzk6y | koxc3ztmquzojsirdfot5mq4 |
| Portal | knfnf11jvvb1zjahqvfwraoh | yeyxesutpq9zf3ixnmvq1i54 |
| CMS | 7q5upg6kbk7co30qwz1ufbvj | 3mgcuqok5men87kkofs1astu |
| Website / unified Admin | xmi5kr2gqlnho6cunn3antor | rekfuobbrtxz9rnchxedfjjt |

All-resource preflight used the unchanged release.mjs validator with fresh native Coolify model snapshots kept only in memory; no public management API/token was enabled. Each exact deployment and actual HTTPS/API proxy passed before the next app was queued. API/website have explicit stable resource-UUID aliases and private-network settings. Client apps use http://ctj9wg3yas0wrrlvdzswzk6y:4000 internally; revalidation uses http://xmi5kr2gqlnho6cunn3antor:3001. Public URLs retain their real HTTPS origins, and COOKIE_DOMAIN remains .forumstrategic.com. Private secrets stay runtime-only; public build arguments use the existing Docker ARG flow, with use_build_secrets=false. Both indexing/preview flags are false at build/runtime and robots disallows all.

Dedicated service e0alos12xuuzn91pzksdjbxg provides psf-production-clamav:3310 privately, with independent definitions storage,3GB memory limit and pinned actual digest638d90201ee7ee6a82d249a2fc23b132e578673b5f1f2766852b127676ca1ef6. Preserve the live bind file /data/coolify/psf-production/clamd.conf. It is not a temporary home-folder upload. No scanner or database port was published. API OPS_HEALTH_TOKEN was generated directly into encrypted runtime configuration; existing database, SESSION_SECRET, Resend and revalidation secrets were verified unchanged and matching runtime. All generated app .env files are0600.

Pre-release encrypted checkpoint pre-v1-20261027T135732Z.tar.gz.enc contains the custom DB dump plus both API volumes. It was captured under the bounded recovery guard after checking idle transactions; API resumption was verified. Scratch restore and additive8→66 migration/repeat passed before live migration. Both encrypted copies and all3223 payload-file hashes were verified. Previous local app images retain psf-recovery-<kind>:pre-v1-20261027 tags; these are recovery inputs, not permission to downgrade schema or skip compatibility acceptance. The existing daily03:30UTC prune script now includes dated encrypted checkpoints under the existing maximum30day policy, after syntax and six-case matching/symlink tests. Offsite/PITR remains unconfigured.

No archive overwrite, seed/reset or unnecessary flashpoint reimport ran. Read-only audit verifies421 registered originals and464 rendered image placements with no broken files. Geography183363/245 countries, owner-approved YouTube configuration and421 verified absent legacy redirects were added without changing original article fields/dates. Confirmed geography/credits and unrecovered source assets remain editorial gaps. All15 workers pass; aggregate private operations remains503 for two historical expired unsent messages (H24). No stale link was sent or evidence erased.

Full owner MFA/authenticated Admin/cards, production challenge/provider feedback, source-specific mail, legal, full Lighthouse/device/assistive and offsite/alerts acceptance remain separate. Technical receipt and handoff state these limits; no new launch-ready or indexing approval is inferred.

## 21. Production Turnstile activation —27–28 October2026 (H25)

The owner approved creating and connecting the PSF Production widget. Saved settings are Managed, www.forumstrategic.com only, and pre-clearance off. Apex and research-host forms redirect to www. No zone onboarding, nameserver/DNS change or paid service was required.

Store TURNSTILE_SECRET_KEY in encrypted API runtime settings only: build=false, runtime=true, preview=false. Its public companion TURNSTILE_SITE_KEY supports private integration status. The website needs the same public key as NEXT_PUBLIC_TURNSTILE_SITE_KEY at build and runtime; a runtime restart alone cannot replace the compiled client key. Never put the secret in any client app, Docker build argument, preview environment, Git or diagnostic receipt. Keys were transferred with ephemeral RSA-OAEP/AES-GCM encryption and a private key held only in process memory; no plaintext credential transfer file was created. Existing database/session/mail/revalidation secrets remained unchanged.

The configuration-only rollout retained exact accepted source898e5e4: API deployment8117kjgkgoc5jfwsmun5ibh3, followed by forced website rebuilduwcetkkl1q4matb8ekitxkqd. Both are accepted; the website has a new image, both indexing/preview flags remain false and robots disallows all. Original421 archive rows match before/after. The actual validator rejects missing, invalid and official dummy tokens. Isolated mocked-provider contracts cover action/hostname/spent-response/outage guards; these do not prove a real valid-token replay. The owner reports widget Success in a clean private browser. On28October, native Chrome Incognito completes the real widget automatically and a reserved nonexistent-address POST shows the neutral backend confirmation. This proves positive browser-to-server verification, without sending mail or changing an account; the normal audit/rate rows are expected. The captured successful request was resent through native browser Network UI and returned400; no token/payload was exported. This supplies actual replay evidence in addition to the isolated contracts.

The shared client now measures its container and selects compact below300px, the documented minimum of flexible mode. The source change is locally checked at320/375/1440px, including resizing; its protected CI/promotion is separate from the already active configuration. Provider iframe success was not claimed from the interfering automated browser. Receipt: `turnstile-verification-2026-10-28.json`. Do not copy production keys into staging or substitute dummy keys in production. Staff MFA, CSRF, rate limits, permission checks and production failure behavior remain enforced. Turnstile protects the configured form actions; it is not evidence that DNS proxy/WAF or server-wide attack protection was enabled.

H25 source release accepted28October2026: PR17 head38a7d4d CI40646738650, staging40546520 push40647181019 and PR18 CI40647263708 each pass six jobs. All four native staging apps are accepted on40546520; protected mainfa499a86 has the identical tree and passes all six exact-main CI40649578485 jobs before production is queued. Production APIrrzqxklfcmuosfe8ak3p5zga, Portalftmkvhkcceppoosn8ys4rc0b, CMSvuksxisuvwzk01rzx13llhy1 and websiteqeamkrubfwkcitmruqpegji6 are all accepted. Existing encrypted settings and421 original rows match before/after; actual API runtime secrets match encrypted configuration, the private provider secret remains outside builds/preview/client apps, and website public-key digest matches the approved widget. Both flags remain false and robots disallows all. A temporary helper expectation was corrected to the verified existing staging contract (public API readiness200, anonymous Admin401, browser Basic401); no access setting changed. The successful native request/replay tests preceded the layout-only rollout; no fresh post-rollout reset POST is claimed.

Final cleanup removes only the eleven named handoff scripts/state files from /home/hmd5 after verifying accepted runtimes, archive and0600 managed env files. Sanitized records remain in /root/backups/psf/deployment-20261027. Both live scanner bind files, original data volumes, encrypted backups and recovery images are preserved. The recorded worker snapshot has15 healthy states; aggregate operations503 remains the two historical expired mail failures. Receipt: `turnstile-source-deployment-2026-10-28.json`. H25 is complete; H22/H24 and the full launch acceptance remain separate.

## 22. Signed Resend feedback activation —28October2026 (H27)

The owner-approved nine-event production webhook is enabled at `/v1/webhooks/resend`. `RESEND_WEBHOOK_SECRET` is encrypted in native Coolify settings and API-runtime-only, with no build/preview/shared copy; installed Coolify preview auto-copy was explicitly prevented while retaining its encryption mutator. Other environment rows and all four source pins are unchanged. API-only deployment `niaw5lava9mlzsj2vlyyewad` finished on existingfa499a86; managed env remains0600 root:root. Public Coolify API and automatic releases remain disabled.

Actual HTTPS checks accept a signed ignored canary200 and reject missing/wrong/tampered/stale/future signatures400, unsupported media415 and body over64KiB413. No email was sent or event stored. All421 full archive rows/fingerprint and4 accounts are preserved,15 workers were healthy, and H24 still reports two expired historical messages. Exact temporary plaintext handoffs/helper paths were removed; live data, scanner binds and backups remain. Actual provider-linked delivery/suppression acceptance stays Q05. Receipt: `production-email-feedback-verification-2026-10-28.json`. Indexing/preview remain false.

## 23. Launch-hardening isolated acceptance —28October2026 (H28)

Protected PR20 final4be0d31 and merged staging79325229 each pass six CI jobs. The unchanged controller preflight/order ran through a temporary native adapter over pinned SSH; the public Coolify API remains disabled. APIzx8a6c6haxo3p9cjlwoq9mjg, Portalq8asnstpprbg2tqbwvru9ug3, CMS3tvcavmm7dc1m7bdj0wmjatl and websitedyx9zrvve2vx2ea6e5gszxgo finished on the same source. All settings/access gates,421 archive digest and original staging account match before/after; production sourcefa499a86,421 rows andfour accounts are unchanged.18 additional HTTPS reads/denials/noindex and all12 configured mobile lab measurements pass. Native browser/device/full human/provider/operations and subsequent production promotion remain separate. No automation/indexing/preview enablement. Two temporary Coolify helpers andsix host helper/receipt handoffs removed; three sanitized receipts saved privately, all eight managed env files root-only0600. `staging-launch-hardening-verification-2026-10-28.json`; `platform-v1/LAUNCH-ACCEPTANCE-2026-10-28.md`.

## 28 October self-hosted CI preparation (H30)

The owner chose the existing VPS for a resource-limited rootless build worker. SELF-HOSTED-CI-PLAN.md records exact proposed host/workflow changes, shared-kernel limits, verification and rollback. Only five missing Ubuntu prerequisite packages and four private non-secret upload files are present. Automatic approval review rejected persistent provisioning and CI routing pending specific approval; no account, runner credential, new firewall/systemd service, workflow routing or production deployment changed. Local9 guard and8 release-control tests pass; actual isolation and CI remain unaccepted. All29 pre-existing containers were running, public API reports421 full articles, and robots still disallows all. Keep indexing, preview and automatic releases off.

H30 scoped installation after specific owner approval: locked psf-ci/user1001 uses its own rootless Docker29.8.1 and socket, never the production daemon. The root-owned user manager applies2 CPU/4GiB/no-swap limits and an inherited read-only filesystem, with only private CI home/runtime/temp writes; other homes, Coolify data and production Docker paths are hidden. Account plus subordinate-container UIDs have private/link-local/production-host egress denial.39 real checks, image build/run, scratch Postgres and mapped-user positive/negative network controls pass. Only new CI services restarted for compatibility; all production resource settings remain unchanged. Repo-only runner21/psf-vps-rootless-01 is online. Actual required CI and protected-branch landing remain pending; the privileged release path is unchanged and automation/indexing remain off.

## 24. VPS CI routing acceptance —28October2026 (H29–H31)

The repository-only restricted worker now executes all six required jobs for final source1161251/83a1e86, with both push and PR events accepted before expected-head staging/main merges. Native GitHub Free branch enforcement is unavailable; the owner-approved manual guard checks actual job/step/source/base evidence. Main/bootstrap ancestry is reconciled into staging separately from the draft application promotion. The four production Coolify pins remainfa499a86, staging remains79325229, all eight direct auto-deploy settings arefalse and both repository automatic-release variables areabsent. No existing app/container/database/volume/credential setting was changed. Public health remains421 full articles and robots/noindex closed. SELF-HOSTED-CI-PLAN.md; platform-v1/self-hosted-ci-verification-2026-10-28.json. Target/later commits still require real CI.

## Owner-authorised V2 rollout —29 October 2026

The owner approved promoting V2 to main/live and preserving final V1 separately. H32/L16 and `platform-v2/RELEASE-2026-10-29.md` track this release. Use the current H31 manual CI/expected-head merge policy, isolated staging gate and guarded ordered native Coolify path; pushing main alone does not deploy while the existing flags remain off. Preserve production database/credentials, SESSION_SECRET, provider configuration and article/media volumes. Both indexing/preview flags and release automation remain off. Initial read-only SSH inspection confirms all eight current PSF app containers healthy; actual promotion and preservation checks remain in progress.

29October2026 H32 completed technical V2 release: exact-main ebb350b is live after same-tree isolated staging, unchanged12-run performance gate, six-job main CI and guarded four-app rollout. Accounts/SESSION_SECRET/MFA/provider settings, all421 original rows and exact article/media file bytes are preserved; encrypted recovery restores and V1 images/branches are retained. Indexing/preview/automation remain off, external Coolify API remains disabled, no production seed/reset/import/data restore or QA identities/messages were created. The two historical failed-email records and wider human/provider/device/legal/offsite readiness remain explicit. `platform-v2/RELEASE-VERIFICATION-2026-10-29.json`.

29October2026 H33 preparation: local navigation-only geometry fix verified under L18. Promote through current H31 source CI/manual guards and the unchanged four-app Coolify path, with fresh staging performance and recovery/source/configuration checks. H32 production ebb350b remains live until this correction passes its release gates. Indexing/preview/automation remain off.

29October2026 H33 completed: navigation correction is live on exact-main41e7c2e after same-tree staginga0baea7, actual six-job CI, unchanged12-run performance/payload gates and guarded API→Portal→CMS→website rollouts. Both environments retain their settings/access gates; exact production accounts/MFA/roles,421 originals and every article/media byte match the fresh scratch-restored checkpoint. Prior V2 images/checkpoint and earlier V1 recovery are retained; named temporary release helpers are removed. Native desktop/sticky/mobile geometry and public HTTPS boundaries pass. H24 remains two historical failed emails; noindex/preview/automation remain off. `platform-v2/NAVIGATION-RELEASE-VERIFICATION-2026-10-29.json`.

30 October 2026 H34 completed: detail/coverage release e3e1e370 is live after staging cd75d31 with identical tree d4fbec20, current-source six-job CI and exact-head manual merges (PR30/32/33/31). The unchanged controller used the fixed-resource native SSH/PHP adapter; the external Coolify API remains off. All four apps deploy API → Portal → CMS → website and pass exact-source/container/HTTPS health. Twelve cold mobile Lighthouse/payload gates and both 421-article/885-asset/441-page scans pass. Accounts, session/provider/MFA settings, database, 66 migrations and 3,222 original files are preserved. Fresh and earlier encrypted checkpoints, matching root-only keys and previous images remain on the VPS; the private owner guide records their paths. Temporary helpers/access copies are removed. No seed, reset, import, data restore or real-account/content/mail QA mutation occurred. Indexing, preview and deployment automation remain off. H24 historical mail failures still need deliberate review. platform-v2/DETAIL-RELEASE-VERIFICATION-2026-10-30.json.

30 October 2026 checkpoint name alignment: the two detail-release encrypted bundles now use the installed pre-v1 timestamp filename pattern, so they follow the existing age-based retention policy. Ciphertext checksums and modification times are identical; keys are preserved. The release receipt records the old/current path mapping and the private operator guide has the current locations. No pruning command or retention configuration change was executed.


## November enquiries configuration — pending staging acceptance

`MAIL_INBOX_REPLY_FROM` must name a verified, routed and monitored common staff identity; empty disables replies while preserving enquiry intake. The requested plural editors@ is not yet a configured receiving route. Do not replace per-form acknowledgement senders or copy local Mailpit identities into a remote environment. New optional Inbox IP/region/city values use existing trusted-proxy and local GEOIP_COUNTRY_DB/GEOIP_CITY_DB configuration, with no external lookup. Read-time expiry and bounded cleanup follow retention.rawIpDays (1–90); the new migration never fabricates old network/consent context. Recheck actual proxy header replacement and API isolation before staging acceptance. Anonymous correction uploads now permit10MB; the existing52MB Next proxy ceiling remains bounded for the larger report flow. All November migrations remain local-only until fresh remote backups, exact-source CI, additive rehearsal and ordered isolated staging rollout pass.
