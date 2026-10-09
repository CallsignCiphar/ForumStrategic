# Getting the article archive onto the live server

> Tracked in [`docs/STATUS.md`](STATUS.md) as **C1–C8 and H8**. Update those rows when you complete a step. Read [`AGENTS.md`](../AGENTS.md) first.

This guide covers moving the ~525 recovered PakStrategic articles (text, images, PDFs) from the owner's Mac onto the live site and registering them in the database.

**Do this after the first deployment** (`docs/DEPLOYMENT.md`). Read §1 first: some data problems should be fixed before a public launch.

Tested on 8 Oct 2026: the bundle was packaged, validated and imported into a fresh Postgres 17, and a second run was a safe no-op.

---

## How archive articles are stored

| Part | Where it lives | Why |
|---|---|---|
| Article text, structure, image files, PDFs | Files on the API's persistent volume `psf-articles`, mounted at `/app/articles` | Keeps the scraper's original records unchanged and avoids 300 MB in git or Docker images |
| One row per article (status, topic, byline, moderation, edits) | PostgreSQL `posts` table, `source = 'archive'` | Editors can hide, restore and correct archive articles in the Portal like any other post |

- **How the API combines them:** it reads the files, merges in the database rows (moderation and edits win), and serves the result.
- **Articles published in the Portal are different:** their full text is stored in the database itself, not in files.

Layout of the volume (the same layout the bundle unpacks into):
```
/app/articles/
  posts/<YYYY-MM-DD>__<slug>/article.json   ← full article (blocks, metadata, provenance)
  posts/<YYYY-MM-DD>__<slug>/assets/…        ← recovered images (served at api.…/media/posts/…)
  posts/<YYYY-MM-DD>__<slug>/article.pdf     ← archival PDF (served at api.…/media/pdf/<folder>)
  catalog/catalog.json, catalog/images/      ← listing data for articles without recovered full text
```

---

## 1. What's in the source folder, and what to fix first

**Source:** `articles/scraped_articles/` on the owner's Mac. It is written by the archive-recovery agent, and its manifest says `scope_status: recovery_in_progress`.

| Finding (8 Oct 2026) | Count | Effect today | Fix | Who |
|---|---|---|---|---|
| Article folders | 525 | — | — | — |
| **Unique articles** after merging duplicate slugs | **421** | — | — | — |
| Duplicate captures of one slug (e.g. `…__wp585` folders) | 104 slugs | The loader keeps the most complete copy and ignores the rest | Recovery agent confirms which copy is canonical, or deletes the extras | Recovery agent |
| `recovery_status = partial_missing_assets` | 362 | Text is fine; some images were never recovered | Accept, or keep recovering from other Wayback captures | Recovery agent |
| No featured image | 246 | Cards show no picture | Use the first inline image as a fallback, or pick images in the Portal | Me (code) |
| No author recorded | 95 | Shown as **PSF Desk** | Owner decides the byline policy | Owner |
| Byline "Admin PSF" | most of the rest | Shown as **PSF Desk** (mapping pending approval) | Owner approves the mapping or gives real names | Owner |
| No categories, or categories that don't map to a PSF topic | ~200 | They all land in **National affairs** | Review the category → topic map (`backend/src/lib/taxonomy.ts`); editors re-file articles in the Portal | Me + editors |
| Headings, lists, image galleries, tables, quotes, embeds | ~1,190 blocks | ✅ **Fixed 8 Oct 2026:** all rendered on article pages and included in Markdown and LLM text. Embeds (old video files) link to their archived copy | — | Done |
| Page-chrome text captured as a paragraph ("Admin PSF … 2 months ago") | 118 articles | ✅ **Fixed:** removed by the loader | — | Done |
| Old-site addresses (pakstrategic.com, web.archive.org) in links and text: ~1,100 links, plus URLs printed in about 30 paragraphs | 128 articles | ✅ **Fixed 8 Oct 2026:** links to old articles now point to their new `/articles/…` pages; tag, category, upload and missing-page links are removed (their words kept); printed URLs are removed. The article page no longer links to any archived copy. Scan result: 0 old URLs in 425 articles | — | Done |
| WordPress boilerplate paragraphs (hashtag lines, "Follow us on…" social plugs, "Categories/Tags" footers, placeholders) | ~700 lines | ✅ **Fixed:** removed by the loader (hashtags are kept separately in the data) | — | Done |
| PDFs | ~520 | ✅ **Fixed:** served at `api.…/media/pdf/<folder>`, with a "download the archival PDF" link on each article | — | Done |

**Minimum before a public launch:** the owner's byline decision. The rendering fixes are done; topics and images can improve after launch.

To see the current numbers at any time, run this on the Mac:
```bash
cd ~/dev_work/ForumStrategic/backend
ARTICLES_DIR=../articles/scraped_articles ./node_modules/.bin/tsx src/db/import-archive.ts --dry-run
```

---

## 2. Package the archive (owner's Mac)

```bash
cd ~/dev_work/ForumStrategic
deploy/archive/package-archive.sh            # with PDFs (~165 MB)
# or: deploy/archive/package-archive.sh --no-pdfs   (~75 MB)
```

What the script does:
1. Copies `article.json`, `assets/` and `article.pdf` for every folder in `articles/scraped_articles/posts/`. Raw captures (`source.html` etc.) stay on the Mac.
2. Adds anything already promoted into `articles/posts/` (which wins), plus `articles/catalog/`.
3. **Validates the bundle with the API's own loader** and prints a report. It stops if no articles load.
4. Writes `dist/psf-archive-YYYYMMDD.tar.gz` and a portable `.sha256` checksum file next to it (the checksum names the bundle basename, not the Mac’s absolute path). `dist/` is git-ignored.

---

## 3. Upload to the VPS

```bash
scp dist/psf-archive-YYYYMMDD.tar.gz dist/psf-archive-YYYYMMDD.tar.gz.sha256 root@<vps-ip>:/tmp/
ssh root@<vps-ip>
cd /tmp && sha256sum -c psf-archive-YYYYMMDD.tar.gz.sha256      # must print: OK
```

---

## 4. Unpack into the API's volume and import (on the VPS)

1. **Find the API container.** Its name starts with the API resource's UUID, which is shown in the Coolify URL of that resource:
   ```bash
   API=$(docker ps --format '{{.Names}}' | grep '<api-resource-uuid>' | head -1); echo "$API"
   ```
2. **Copy the bundle in and unpack it** as the app user. The old `posts/` and `catalog/` are replaced, so deleted articles disappear too:
   ```bash
   docker cp /tmp/psf-archive-YYYYMMDD.tar.gz "$API":/tmp/archive.tar.gz
   docker exec -u 0 "$API" chown node:node /tmp/archive.tar.gz
   docker exec -u node "$API" sh -c '
     set -e; cd /app/articles
     rm -rf posts.new catalog.new && mkdir posts.new catalog.new
     tar -xzf /tmp/archive.tar.gz --strip-components=1 -C posts.new posts
     tar -xzf /tmp/archive.tar.gz --strip-components=1 -C catalog.new catalog
     rm -rf posts.old catalog.old
     [ -d posts ] && mv posts posts.old; [ -d catalog ] && mv catalog catalog.old
     mv posts.new posts && mv catalog.new catalog
     rm -f /tmp/archive.tar.gz; ls posts | wc -l'
   ```
   `posts.old` and `catalog.old` hold the previous version until the next import, for rollback.
3. **Validate, then import.** This creates one database row per new article and asks the website to refresh:
   ```bash
   docker exec -u node "$API" sh -c 'cd /app/backend && ./node_modules/.bin/tsx src/db/import-archive.ts --dry-run'
   docker exec -u node "$API" sh -c 'cd /app/backend && ./node_modules/.bin/tsx src/db/import-archive.ts'
   ```
   Expected output: `✓ 421 new article rows created (0 already registered).` Running it again prints `0 new … (421 already registered)`. Existing rows and any moderation on them are never overwritten.
4. **Check:**
   - `curl -s https://api.forumstrategic.com/v1/health` shows `"articles":421` (or more), `"full":421`.
   - `https://www.forumstrategic.com/latest` lists archive articles, and an article page shows its images.
   - Portal → Moderation → Posts lists the archive articles (source: Archive).
   - The API caches the archive for 60 seconds and the website for up to 5 minutes. If something looks stale, wait 5 minutes or redeploy the website.

---

## 5. Updating later

To refresh the archive or add newly recovered articles, repeat §2–§4. It's safe:
- Unchanged articles keep their database rows and moderation state.
- New ones get rows.
- Removed folders disappear from the site.

**Rollback:** in the container, run `cd /app/articles && rm -rf posts catalog && mv posts.old posts && mv catalog.old catalog`, then run the import again.

---

## 6. Backing up the archive volume

Coolify's database backups do **not** include the volume. Back it up whenever you import, or weekly:
```bash
docker exec "$API" tar -czf - -C /app articles > /root/backups/psf-articles-$(date +%F).tar.gz
```
Include **both** volumes once CMS uploads are enabled:
```bash
mkdir -p /root/backups/psf
umask 077
docker exec "$API" tar -czf - -C /app articles media > /root/backups/psf/psf-files-$(date -u +%Y%m%dT%H%M%SZ).tar.gz
```
The deployed root script `/usr/local/sbin/psf-backup-volumes.sh` validates the tar listing before replacing its temporary file, refuses to select multiple API containers, and deletes only its own matching backups at 29 complete days (`-mtime +28`). `/etc/cron.d/psf-volumes` captures a backup **Sunday 03:00 UTC**, setting `PSF_API_RESOURCE_UUID` to the PSF API resource, and runs `--prune` **daily 03:30 UTC**. Daily pruning bounds retention to at most 30 days; pruning only weekly could retain files for up to 35 days. Script source: `deploy/backup-volumes.sh`. The current backup location is `/root/backups/psf`; the first combined snapshot was verified on 9 October 2026.

Copy backups off the server to the owner's bucket once provided (I4). Until then these are **local** backups. The original bundle in `dist/` on the Mac is also a full copy of the imported archive, but does not contain future CMS uploads.

**Restore:** the upload bundle and the combined backup have different layouts. The upload bundle contains `posts/` and `catalog/` (§4); the combined backup contains `articles/` and `media/`. For the combined backup, copy it into the API container, make the temporary copy Node-owned, and extract it as `node` into **empty staging directories**, with `--strip-components=1` separately for `articles` and `media`. Validate the staged files before swapping their child directories/files into `/app/articles` and `/app/media`, retaining previous contents for rollback. Keep the mounted volume roots themselves in place; a mounted directory cannot be renamed. Restore the corresponding database snapshot as described in `docs/DEPLOYMENT.md` §5, run the idempotent archive import, and revalidate the site. Do not extract a combined backup directly over live uploads.

---

## 7. Moving archive text into the database (later, optional)

Right now archive text stays in files. When the Portal gets a full article editor (the "CMS phase" in `docs/GAP-ANALYSIS.md`), a one-off migration can copy each article's blocks into the database. Editors could then fix typos in archive articles directly, and the files would remain as the untouched historical record. This is not needed for launch.

---

## 8. Live import record — 9 October 2026

- Source bundle: `dist/psf-archive-20261008.tar.gz`, including PDFs; SHA-256 `5fed2985dccecdfea843c98aa00d5bb9f10e8a12f72ba98c047c4f1b91567b73` verified on the VPS before extraction.
- 525 source folders → **421 unique full-text articles**, no listing-only entries. Raw scraper records were not rewritten. Duplicate captures remain in the archive; the loader selects the best record for each slug.
- Uploaded separately from Git, unpacked into the persistent `psf-articles` volume as Node, and registered with `import-archive.ts`: **421 new rows**. Rerun: **0 new / 421 already registered**. Original publication dates range **2020-06-10–2024-05-30**.
- API health and article-list total both report 421; live article body/date, recovered featured image and archival PDF returned 200. Search and the refreshed homepage use the full archive. File caches were allowed to refresh before website revalidation.
- Source limitations remain: 246 articles have no featured image, and 407 currently display PSF Desk. Missing source assets, byline policy (C6/I2) and topic mapping (C7) are editorial/recovery tasks, not deployment errors.
- `import-flashpoints.ts`: **17 new drafts**, rerun **0 new / 17 already registered**. None published; editors must fact-check them first (H8b).
- Post-import local database snapshot and combined article/media snapshot completed. Scratch DB restore preserved all aggregate counts and append-only audit access. Offsite backup needs the owner's bucket.

Evidence: [`deployment-verification-2026-10-09.json`](deployment-verification-2026-10-09.json); status C2/H8/H8b.
