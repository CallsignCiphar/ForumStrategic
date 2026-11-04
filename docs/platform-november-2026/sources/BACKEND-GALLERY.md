# Gallery module: backend build spec

> Audience: a backend developer working with an AI coding assistant. Paste this file into the assistant's context and build in the order given in **Build plan**. Everything here is additive: do not change existing article, report, research or user flows.

## 0. Context

Pakistan Strategic Forum (forumstrategic.com) is adding a photographer gallery, similar to airliners.net:

1. A person signs up as a **Photographer**. No institution or ID checks; instead they give 1 to 4 social links. Admins approve the application.
2. An approved photographer uploads **one photo at a time** from the portal (**My Contributions**), with title, caption, category, tags, location, date taken, alt text, meta title and meta description.
3. An editor reviews each photo in the admin dashboard: approve, request changes or reject. Editors can correct details first.
4. On approval the server adds the **Pakistan Strategic Forum frame** (a dark green strip below the photo), makes web copies and publishes it.
5. Readers browse `/gallery` by **gallery category** (Air, Land, Sea, Others; admin-managed, separate from article topics), open a full view, download the framed copy, and visit photographer profiles. The homepage shows a gallery band.

The Next.js front end already exists (repo `CallsignCiphar/psf-prototype`, sample data in `lib/gallery.ts`). Match its field names.

### Fixed decisions

| Topic | Decision |
| --- | --- |
| Runtime | Node.js 20 LTS, TypeScript |
| Framework | NestJS or Express, whichever the existing API uses. Examples below are framework-neutral |
| Database | PostgreSQL 15+ |
| Images | `sharp` (libvips) |
| Type sniffing | `file-type` (magic bytes) |
| EXIF | `exifr` |
| Perceptual hash | `sharp-phash` or a 64-bit dHash implemented with sharp |
| Jobs | `pg-boss` on the same Postgres. No Redis |
| Storage | `StorageDriver` interface with `LocalDiskDriver` now and `S3Driver` (any S3-compatible) later |
| CDN | Not yet. All public URLs are built from `MEDIA_BASE_URL`, so a CDN is a config change |
| Upload limit | 10 MB. JPEG, PNG, WebP. Long side 1,200 to 8,000 px. Short side at least 800 px. Ratio at most 3:1. 10 uploads per photographer per PKT day |
| Published copy | 2048 px long side, framed, JPEG q86 and WebP q82 |
| Thumbnails | 1200, 800, 400 px, unframed, WebP and JPEG |
| Time | Store UTC (`timestamptz`). "Day" for limits and stats is Asia/Karachi |
| Copy | British English. Never write the abbreviation of the organisation in user-facing text; use "Pakistan Strategic Forum" |

### Environment variables

```
DATABASE_URL=postgres://...
STORAGE_DRIVER=local            # local | s3
STORAGE_LOCAL_ROOT=/var/psf/media
S3_ENDPOINT= S3_REGION= S3_BUCKET_PUBLIC= S3_BUCKET_PRIVATE= S3_ACCESS_KEY= S3_SECRET_KEY=
MEDIA_BASE_URL=https://forumstrategic.com/media   # later: https://cdn.forumstrategic.com
SITE_URL=https://forumstrategic.com
SIGNED_URL_TTL_SECONDS=900
CLAMAV_HOST=                    # optional
```

## 1. Database

### 1.1 Enums

```sql
CREATE TYPE photo_status AS ENUM ('draft','pending_review','changes_requested','approved','published','rejected','withdrawn','unpublished');
CREATE TYPE photo_variant AS ENUM ('original','display_2048','thumb_1200','thumb_800','thumb_400');
CREATE TYPE review_decision AS ENUM ('approved','changes_requested','rejected','unpublished');
CREATE TYPE social_platform AS ENUM ('instagram','facebook','x','other');
```

### 1.2 Tables

```sql
CREATE TABLE gallery_categories (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  slug            text NOT NULL UNIQUE,
  description     text,
  sort_order      int  NOT NULL DEFAULT 0,
  is_visible      boolean NOT NULL DEFAULT true,
  accepts_uploads boolean NOT NULL DEFAULT true,
  seo_title       text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);
CREATE UNIQUE INDEX gallery_categories_name_live ON gallery_categories (lower(name)) WHERE deleted_at IS NULL;

CREATE SEQUENCE photo_public_seq;

CREATE TABLE photos (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_id        text NOT NULL UNIQUE,              -- 'GAL-2026-00231', see 1.4
  user_id          uuid NOT NULL REFERENCES users(id),
  category_id      uuid REFERENCES gallery_categories(id),
  status           photo_status NOT NULL DEFAULT 'draft',
  title            text CHECK (char_length(title) BETWEEN 1 AND 100),
  slug             text UNIQUE,
  caption          text CHECK (char_length(caption) <= 500),
  location         text CHECK (char_length(location) <= 120),
  taken_on         date,
  alt_text         text CHECK (char_length(alt_text) <= 160),
  meta_title       text CHECK (char_length(meta_title) <= 60),
  meta_description text CHECK (char_length(meta_description) <= 160),
  width            int NOT NULL,
  height           int NOT NULL,
  original_bytes   int NOT NULL CHECK (original_bytes <= 10485760),
  sha256           char(64) NOT NULL,
  phash            bigint,
  featured_home    boolean NOT NULL DEFAULT false,
  allow_download   boolean NOT NULL DEFAULT true,
  views_count      int NOT NULL DEFAULT 0,
  downloads_count  int NOT NULL DEFAULT 0,
  editor_id        uuid REFERENCES users(id),
  declarations     jsonb,                              -- {ownWork, noRestricted, licence, acceptedAt}
  submitted_at     timestamptz,
  reviewed_at      timestamptz,
  published_at     timestamptz,
  last_error       text,                               -- publish job failure, shown to editors
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  search           tsvector GENERATED ALWAYS AS (
                     setweight(to_tsvector('english', coalesce(title,'')), 'A') ||
                     setweight(to_tsvector('english', coalesce(caption,'')), 'B') ||
                     setweight(to_tsvector('english', coalesce(location,'')), 'C')) STORED
);
CREATE UNIQUE INDEX photos_sha256_user ON photos (user_id, sha256) WHERE status NOT IN ('withdrawn','rejected');
CREATE INDEX photos_public_list ON photos (status, published_at DESC);
CREATE INDEX photos_category_list ON photos (category_id, status, published_at DESC);
CREATE INDEX photos_user_list ON photos (user_id, status, created_at DESC);
CREATE INDEX photos_featured ON photos (published_at DESC) WHERE status = 'published' AND featured_home;
CREATE INDEX photos_search ON photos USING gin (search);

CREATE TABLE photo_files (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id    uuid NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  variant     photo_variant NOT NULL,
  format      text NOT NULL CHECK (format IN ('jpeg','png','webp')),
  storage_key text NOT NULL,
  is_public   boolean NOT NULL,
  width       int NOT NULL,
  height      int NOT NULL,
  bytes       int NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (photo_id, variant, format),
  CHECK (variant <> 'original' OR is_public = false)
);

CREATE TABLE photo_exif (
  photo_id        uuid PRIMARY KEY REFERENCES photos(id) ON DELETE CASCADE,
  camera_make     text, camera_model text, lens text,
  focal_length_mm numeric, aperture numeric, shutter text, iso int,
  taken_at        timestamptz,
  gps_lat         numeric, gps_lng numeric,   -- private, never returned by public endpoints
  raw             jsonb
);

CREATE TABLE photo_reviews (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id    uuid NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES users(id),
  decision    review_decision NOT NULL,
  reason_code text CHECK (reason_code IN ('not_own_work','restricted_detail','low_quality','duplicate','out_of_scope','other')),
  note        text,
  edits       jsonb,                          -- {field: {from, to}} for editor corrections
  created_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (decision = 'approved' OR note IS NOT NULL)
);
CREATE INDEX photo_reviews_photo ON photo_reviews (photo_id, created_at DESC);

CREATE TABLE photo_tags (
  photo_id uuid NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  tag_id   uuid NOT NULL REFERENCES tags(id),
  PRIMARY KEY (photo_id, tag_id)
);

CREATE TABLE user_social_links (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform   social_platform NOT NULL,
  url        text NOT NULL CHECK (url ~ '^https?://'),
  handle     text,
  position   smallint NOT NULL CHECK (position BETWEEN 1 AND 4),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, position),
  UNIQUE (user_id, url)
);

CREATE TABLE photo_stats_daily (
  photo_id  uuid NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  day       date NOT NULL,
  views     int NOT NULL DEFAULT 0,
  downloads int NOT NULL DEFAULT 0,
  PRIMARY KEY (photo_id, day)
);
```

### 1.3 Changes to existing tables

```sql
-- Profile fields (use user_profiles instead if that is where profile data lives)
ALTER TABLE users ADD COLUMN city text, ADD COLUMN photographer_bio text;

-- New portal role
INSERT INTO roles (key, name, type) VALUES ('photographer', 'Photographer', 'system') ON CONFLICT DO NOTHING;

-- Applications accept the new role; research-only fields stay nullable
ALTER TABLE applications DROP CONSTRAINT IF EXISTS applications_role_check;
ALTER TABLE applications ADD CONSTRAINT applications_role_check CHECK (role IN ('article_writer','research_writer','photographer'));

-- Permission module for the roles matrix
INSERT INTO permission_modules (key, name) VALUES ('gallery', 'Gallery') ON CONFLICT DO NOTHING;
-- Grant view, create, edit, approve, delete on 'gallery' to Super Admin, Admin, Editor.

-- Settings (key/value table)
INSERT INTO site_settings (key, value) VALUES
 ('gallery.max_bytes', '10485760'), ('gallery.formats', '["jpeg","png","webp"]'),
 ('gallery.min_long', '1200'), ('gallery.max_long', '8000'), ('gallery.min_short', '800'),
 ('gallery.max_ratio', '3'), ('gallery.per_day', '10'), ('gallery.display_long', '2048'),
 ('gallery.strip_gps', 'true'), ('gallery.allow_downloads', 'true')
ON CONFLICT (key) DO NOTHING;

-- Seed categories
INSERT INTO gallery_categories (name, slug, description, sort_order) VALUES
 ('Air','air','Aircraft, helicopters and flying displays',1),
 ('Land','land','Armour, exercises and formations on the ground',2),
 ('Sea','sea','Ships, submarines and harbours',3),
 ('Others','others','Ceremonies, landmarks and everything else',4);
```

Adjust table and column names (`roles`, `permission_modules`, `site_settings`, `applications.role`) to the existing schema; the intent is what matters.

### 1.4 Identifiers and slugs

- `public_id` = `'GAL-' || to_char(now() AT TIME ZONE 'Asia/Karachi','YYYY') || '-' || lpad(nextval('photo_public_seq')::text, 5, '0')`. Reset the sequence each 1 January if yearly numbering matters; otherwise let it run.
- `slug` = kebab-case of the title, ASCII only, max 80 chars; on clash append `-2`, `-3`. Set at submit, frozen at publish.
- Storage keys: `gallery/originals/{photoId}/{uuid}.{ext}` (private) and `gallery/published/{photoId}/{sha8}-{variant}.{ext}` (public), where `sha8` is the first 8 hex chars of the output file's sha256. Content-hashed keys make every public file immutable and cache-safe.

## 2. Status machine

```
draft ──submit──▶ pending_review ──approve──▶ approved ──publish job──▶ published ──unpublish──▶ unpublished
                    │   ▲      │                  │ (3 failures)
     request changes│   │resubmit                 └──────────▶ pending_review (last_error set)
                    ▼   │      └──reject──▶ rejected
              changes_requested
pending_review ──withdraw (photographer)──▶ withdrawn
```

| From | Action | Actor | To | Side effects |
| --- | --- | --- | --- | --- |
| draft | submit | photographer | pending_review | Validate required fields and declarations, check daily limit, set `submitted_at`, audit `gallery.photo_submitted` |
| changes_requested | submit | photographer | pending_review | Same as above |
| pending_review | approve | editor | approved | Insert review row, apply `edits`, enqueue `gallery.publish`, email photographer after publish |
| pending_review | request_changes | editor | changes_requested | Review row with note (required), email |
| pending_review | reject | editor | rejected | Review row with `reason_code` and note, email |
| pending_review | withdraw | photographer | withdrawn | Optional reason, audit |
| approved | publish job ok | system | published | Write photo_files, set `published_at`, revalidate pages and sitemap |
| approved | publish job fails 3 times | system | pending_review | Set `last_error`, notify editors |
| published | unpublish | editor | unpublished | Review row, public endpoints return 410 for the slug |
| draft | delete | photographer | (deleted) | Remove files |

Implement transitions in one service (`PhotoStateService.transition(photo, action, actor, payload)`) inside a DB transaction with `SELECT ... FOR UPDATE`. Reject any transition not in the table with 409 `invalid_transition`.

## 3. Storage

```ts
export interface StorageDriver {
  put(key: string, body: Buffer | NodeJS.ReadableStream, opts: { contentType: string; isPublic: boolean; cacheControl?: string }): Promise<void>;
  get(key: string): Promise<NodeJS.ReadableStream>;
  delete(key: string): Promise<void>;
  signedUrl(key: string, ttlSeconds: number): Promise<string>;  // private files only
}
export const publicUrl = (key: string) => `${process.env.MEDIA_BASE_URL}/${key}`;
```

- `LocalDiskDriver`: writes under `STORAGE_LOCAL_ROOT`; the app (or nginx) serves `/media/gallery/published/**` with `Cache-Control: public, max-age=31536000, immutable`. Originals live under a path nginx never serves. `signedUrl` returns an app route with an HMAC token and expiry.
- `S3Driver`: two buckets (public, private) or one bucket with private ACL by prefix. Use `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`.
- Never store a full URL in the database. Always store `storage_key` and build URLs with `publicUrl()`.

**Moving to a CDN later:** set `MEDIA_BASE_URL` to the CDN host and point the CDN origin at `/media` or the public bucket. No code or data change.

## 4. Upload and validation

`POST /api/me/uploads` (multipart, field `file`):

1. Auth: role `photographer`, account active.
2. Quota: count photos for this user with `created_at` in the current PKT day. If `>= gallery.per_day`, return 429 `daily_limit` with `resetsAt` (next PKT midnight in UTC).
3. Stream the file with `busboy` (`limits.fileSize = max_bytes`, `files = 1`). If the limit is hit, abort and return 413 `file_too_large`.
4. Sniff the first 4100 bytes with `file-type`. Allow only `image/jpeg`, `image/png`, `image/webp`; else 415 `unsupported_type`.
5. `sharp(buffer, { limitInputPixels: 8000 * 8000 }).metadata()` for width and height (apply EXIF orientation when comparing). Check `min_long`, `max_long`, `min_short`, `max_ratio`; on failure 422 with `{ field, value, limit }`.
6. `sha256`. If the same user has a live (not withdrawn or rejected) photo with the same hash, 409 `duplicate` with its `publicId`.
7. Perceptual hash. Do not block; store it. The admin detail computes near-duplicates (Hamming distance 6 or less against published photos).
8. `exifr.parse(buffer, { gps: true })` into `photo_exif`.
9. Optional ClamAV scan.
10. Store original (private), insert `photos` row as `draft` with `width`, `height`, `original_bytes`, `sha256`, `phash`, and the `photo_files` original row.
11. Respond `201` with `{ photoId, publicId, width, height, bytes, checks: [{ key, ok, detail }] }`.

Proxy: `client_max_body_size 11m;`.

## 5. Publish job and frame

Job `gallery.publish` (`pg-boss`, `retryLimit: 3`, `retryBackoff: true`), payload `{ photoId }`:

```ts
const src = sharp(await readOriginal(photo)).rotate().toColourspace('srgb');
const display = await src.clone().resize({ width: 2048, height: 2048, fit: 'inside', withoutEnlargement: true }).toBuffer({ resolveWithObject: true });
const W = display.info.width, H = display.info.height, S = Math.round(W * 0.042);
const framed = sharp({ create: { width: W, height: H + S, channels: 3, background: '#022C15' } })
  .composite([{ input: display.data, top: 0, left: 0 }, { input: Buffer.from(stripSvg(W, S, photographerName)), top: H, left: 0 }]);
await put(`display_2048`, framed.clone().jpeg({ quality: 86, mozjpeg: true }).withMetadata({ exif: { IFD0: { Copyright: `© ${photographerName}` } } }));
await put(`display_2048`, framed.clone().webp({ quality: 82 }));
for (const w of [1200, 800, 400]) {
  const t = src.clone().resize({ width: w, height: w, fit: 'inside', withoutEnlargement: true });
  await put(`thumb_${w}`, t.clone().webp({ quality: 80 })); await put(`thumb_${w}`, t.clone().jpeg({ quality: 82, mozjpeg: true }));
}
```

`sharp` drops input metadata by default, which strips GPS. Only the copyright field is written back.

**Frame (strip below the photo):**

| Property | Value |
| --- | --- |
| Height `S` | `round(W * 0.042)` (86 px at 2048) |
| Background | `#022C15` |
| Padding `P` | `round(W * 0.018)` |
| Crest | `assets/psf-crest.png`, white circle behind it, diameter `S * 0.64`, vertically centred, at `x = P` |
| Name | "Pakistan Strategic Forum", Source Serif 4 SemiBold, size `S * 0.40`, white, at `x = P + crest + P * 0.9` |
| Credit | "© {Photographer name}", Inter Regular, size `S * 0.30`, white at 70% opacity, after the name with gap `P * 0.9` |
| Address | "forumstrategic.com", Inter SemiBold, size `S * 0.32`, `#9FE3BD`, right-aligned at `x = W - P` |

Build the strip as an SVG string with fonts embedded as base64 `@font-face` (bundle the font files with the service). The front-end component `components/gallery/FramedPhoto.tsx` and `components/gallery/download.ts` show the exact layout.

After writing files: insert `photo_files` rows, set `status = 'published'`, `published_at = now()`, `reviewed_at`, clear `last_error`, then call the front end's revalidate hook for `/gallery`, `/gallery/{slug}`, `/photographers/{slug}` and `/`, and email the photographer.

## 6. API contracts

Conventions: JSON; camelCase in JSON, snake_case in SQL; lists use `?cursor=<opaque>&limit=24` (max 60) and return `{ items, nextCursor }`; errors return `{ "error": { "code": "daily_limit", "message": "You can upload 10 photos a day.", "field": null, "details": {} } }`.

### 6.1 Public

`GET /api/gallery/categories` returns `[{ id, name, slug, description, count }]` (visible, not deleted, ordered by `sort_order`; `count` = published photos).

`GET /api/gallery/photos?category=air&photographer=hamza-qureshi&q=jf-17&tag=dawn&sort=newest|views|downloads` returns `{ items: PhotoCard[], nextCursor, total }`.

```json
{
  "slug": "jf17-dawn-patrol",
  "title": "JF-17 on a dawn patrol over the Margalla Hills",
  "category": { "slug": "air", "name": "Air" },
  "photographer": { "slug": "hamza-qureshi", "name": "Hamza Qureshi" },
  "alt": "JF-17 on a dawn patrol over the Margalla Hills, Islamabad",
  "width": 2048, "height": 1366,
  "images": { "thumb400": "https://.../400.webp", "thumb800": "...", "thumb1200": "...", "display": "...-2048.jpg", "displayWebp": "...-2048.webp" },
  "views": 4820, "downloads": 312, "publishedAt": "2026-10-14T05:00:00Z"
}
```

`GET /api/gallery/photos/:slug` returns `PhotoCard` plus `caption, location, takenOn, tags[], metaTitle, metaDescription, canonicalUrl, allowDownload, photographer { slug, name, initials, city, socials[] }, jsonLd`. Unknown slug: 404. Unpublished: 410.

`POST /api/gallery/photos/:slug/view`: increments once per IP hash per photo per PKT day (`INSERT ... ON CONFLICT` into a short-lived dedupe table or Postgres advisory key). 204.

`GET /api/gallery/photos/:slug/download`: if `allow_download` and setting are true, count once per IP per day, then `302` to `publicUrl(display_2048 jpeg)` with `Content-Disposition` set by the media route to `attachment; filename="{slug}-pakistan-strategic-forum.jpg"`. Else 403.

`GET /api/gallery/home` returns `{ lead: PhotoCard, recent: PhotoCard[4], categories }`. Lead = newest `featured_home`, else most viewed in 30 days.

`GET /api/photographers/:slug` returns `{ name, initials, city, bio, since, socials: [{ platform, url, handle }], totals: { photos, views, downloads }, photos: PhotoCard[] }`. Only users with the photographer role and at least one published photo, or an approved application.

`GET /sitemap-gallery.xml`: one `<url>` per published photo page with `<image:image><image:loc>display jpeg</image:loc><image:title>title</image:title><image:caption>caption</image:caption></image:image>`.

### 6.2 Signup (photographer track)

- `POST /api/auth/signup` body `{ track: "photographer", firstName, lastName, email, password, city?, avatarUploadId?, acceptTerms: true, turnstileToken }`. Skip `expertise`, `institution`, `designation` for this track. Creates a pending user and an application with `role = 'photographer'`.
- `POST /api/auth/verify-email` unchanged.
- `PUT /api/applications/:id/social-links` body `{ links: [{ platform: "instagram", url: "https://instagram.com/hamza.spots" }] }`. Rules: 1 to 4 links; https; host must match the platform (`instagram.com`, `facebook.com` or `fb.com`, `x.com` or `twitter.com`); `other` accepts any https host; no duplicate URLs. Store in `user_social_links` with `position` 1..4 and a derived `handle`.
- `POST /api/applications/:id/submit` body `{ ownWorkDeclaration: true }`. Returns `{ reference: "APP-2026-0331", status: "pending" }`. The front end shows the thank-you modal.
- Admin approval uses the existing applications endpoints. On approve: add role `photographer`, email "You can now upload from My Contributions".

### 6.3 Portal (role photographer)

| Endpoint | Body or query | Response |
| --- | --- | --- |
| `GET /api/me/photos?status=` | | `{ items: [{ id, publicId, slug, title, category, status, submittedAt, views, downloads, thumb, lastNote }], counts: { all, published, pending_review, changes_requested, rejected } }` |
| `POST /api/me/uploads` | multipart `file` | See section 4 |
| `GET /api/me/uploads/quota` | | `{ used: 3, limit: 10, resetsAt }` |
| `GET /api/me/photos/:id` | | Full photo, status history (reviews with notes, newest first), file info |
| `PATCH /api/me/photos/:id` | `{ title, caption, categoryId, tags: string[], location, takenOn, altText, metaTitle, metaDescription }` | Only in `draft` or `changes_requested`, else 409 |
| `POST /api/me/photos/:id/replace-file` | multipart `file` | Same checks as upload; only in `draft` or `changes_requested` |
| `POST /api/me/photos/:id/submit` | `{ declarations: { ownWork: true, noRestricted: true, licence: true } }` | Requires title, caption, category (accepting uploads), location, takenOn (not future), altText. Max 10 tags; tags are matched or created in `tags` |
| `POST /api/me/photos/:id/withdraw` | `{ reason? }` | Only from `pending_review` |
| `DELETE /api/me/photos/:id` | | Only drafts |
| `GET /api/me/social-links` / `PUT /api/me/social-links` | `{ links }` | Same rules as signup |

Every `/api/me/photos/:id` route must check `photos.user_id = currentUser.id` (return 404, not 403, for others' photos).

### 6.4 Admin (permission module `gallery`)

| Endpoint | Permission | Notes |
| --- | --- | --- |
| `GET /api/admin/gallery/photos?status=&category=&photographer=&q=&sort=oldest` | view | Returns tab counts too |
| `GET /api/admin/gallery/photos/:id` | view | Includes `checks[]` (file, dimensions, EXIF present, near-duplicates with links, EXIF date vs form date), EXIF, photographer with socials and stats (uploads today, rejections in 90 days), review history, `originalUrl` (signed, 15 min) |
| `PATCH /api/admin/gallery/photos/:id` | edit | Editor corrections; keep a diff for the next review row's `edits` |
| `POST /api/admin/gallery/photos/:id/decision` | approve | `{ decision: "approved" \| "changes_requested" \| "rejected", note, reasonCode? }` |
| `PATCH /api/admin/gallery/photos/:id/placement` | edit | `{ featuredHome?, allowDownload? }` |
| `POST /api/admin/gallery/photos/:id/unpublish` | approve | `{ note }` |
| `GET /api/admin/gallery/categories` | view | Includes photo counts and deleted flag |
| `POST /api/admin/gallery/categories` | create | `{ name, slug?, description, isVisible, acceptsUploads, seoTitle }` |
| `PATCH /api/admin/gallery/categories/:id` | edit | Slug changes keep a redirect |
| `POST /api/admin/gallery/categories/reorder` | edit | `{ ids: [] }` in order |
| `DELETE /api/admin/gallery/categories/:id?moveTo=` | delete | 409 `category_in_use` with counts unless `moveTo` is given; then move and soft delete in one transaction |
| `GET /api/admin/settings/gallery` / `PUT` | settings | Super Admin only. Validate ranges (`max_bytes` 1 to 20 MB, `min_long` < `max_long`) |

## 7. SEO contract for the photo page

The Next.js page `/gallery/[slug]` renders server-side from `GET /api/gallery/photos/:slug`:

- `<title>`: `metaTitle` or `"{title} | Pakistan Strategic Forum"`.
- `<meta name="description">`: `metaDescription` or the caption, trimmed to 155 chars.
- `<link rel="canonical" href="{SITE_URL}/gallery/{slug}">`.
- Open Graph and Twitter: `og:type=article`, `og:image` = framed display JPEG with width and height, `og:image:alt` = alt text, `twitter:card=summary_large_image`.
- JSON-LD `ImageObject`: `name`, `description`, `contentUrl`, `caption`, `keywords`, `contentLocation`, `dateCreated`, `datePublished`, `creator {Person, name, url}`, `creditText "{name} / Pakistan Strategic Forum"`, `copyrightHolder`, `width`, `height`.
- Every `<img>` carries the alt text. Gallery listing pages use `?category=` with a canonical to the same URL.

## 8. Emails and audit

Emails (use the existing transactional template system): `photographer_application_received`, `photographer_application_approved`, `photographer_application_more_info`, `photographer_application_rejected`, `photo_published` (link to the photo), `photo_changes_requested` (note), `photo_rejected` (reason and note), `editor_gallery_digest` (daily at 09:00 PKT when photos are waiting).

Audit (`activity_logs`): `gallery.photo_uploaded`, `gallery.photo_submitted`, `gallery.photo_edited_by_editor`, `gallery.photo_approved`, `gallery.photo_changes_requested`, `gallery.photo_rejected`, `gallery.photo_withdrawn`, `gallery.photo_published`, `gallery.photo_publish_failed`, `gallery.photo_unpublished`, `gallery.placement_changed`, `gallery.category_created`, `gallery.category_updated`, `gallery.category_deleted`, `gallery.settings_updated`, `user.social_links_updated`. Store actor, target `public_id`, IP and a JSON diff.

## 9. Scheduled jobs

| Job | Schedule (PKT) | Does |
| --- | --- | --- |
| `gallery.cleanup` | 02:00 daily | Delete files of rejected photos older than 90 days and of withdrawn photos and drafts older than 30 days; keep DB rows with `storage_key` nulled |
| `gallery.stats_rollup` | 00:10 daily | Recompute `views_count`, `downloads_count` from `photo_stats_daily` |
| `gallery.editor_digest` | 09:00 daily | Email editors when `pending_review` count > 0 |

## 10. Security checklist

- [ ] Role and ownership checks on every portal route; admin routes check the `gallery` permission.
- [ ] File type from magic bytes; never trust `Content-Type` or the file name.
- [ ] `limitInputPixels` on every `sharp` call (decompression bombs).
- [ ] Re-encode everything served publicly; originals never public.
- [ ] Random storage keys; no user input in paths.
- [ ] Rate limits: 20 upload requests a minute per user, 120 public requests a minute per IP.
- [ ] Social link URLs rendered with `rel="noopener nofollow"`.
- [ ] GPS never leaves the server.
- [ ] Turnstile on photographer signup, as on other signups.

## 11. Acceptance tests

1. A 10.1 MB JPEG is refused with 413 before the whole body is read.
2. A PNG renamed `.jpg` is accepted as PNG; a GIF renamed `.jpg` is refused with 415.
3. A 1100 x 800 image is refused (long side); a 9000 x 6000 image is refused (long side); an 8000 x 2000 image is refused (ratio 4:1).
4. The 11th upload of the PKT day returns 429 with `resetsAt`.
5. Uploading the same file twice returns 409 `duplicate` with the first `publicId`.
6. Submitting without alt text returns 422 `field: "altText"`.
7. A photographer cannot read or edit another photographer's photo (404).
8. Approving queues the job; after it runs, `photo_files` has 1 private original and 8 public files (display JPEG and WebP, 3 thumbs x 2 formats), the display JPEG is 2048 px wide plus an 86 px strip, and it has no GPS EXIF.
9. A rejected photo never appears in any public endpoint or the sitemap.
10. Deleting a category with photos without `moveTo` returns 409; with `moveTo` it moves them and hides the category.
11. Social links: a 5th link is refused; `https://x.com/name` under platform `instagram` is refused.
12. Switching `MEDIA_BASE_URL` changes every image URL in API responses with no other change.
13. Unpublishing a photo makes `/api/gallery/photos/:slug` return 410.

## 12. Build plan (in order)

1. Migrations (section 1) and seeds.
2. `StorageDriver` with `LocalDiskDriver`, `publicUrl()`, `/media` route with cache headers and signed private route.
3. Settings reader with a 60 s cache for `gallery.*`.
4. Signup changes and social links endpoints (6.2), plus `GET/PUT /api/me/social-links`.
5. Upload endpoint with all checks (section 4) and quota.
6. Portal photo endpoints and the state service (section 2).
7. Admin queue, detail, edit, decision, placement, unpublish.
8. `pg-boss` setup and the publish job with the frame (section 5). Snapshot-test the strip layout at 2048 and 1200 widths.
9. Public endpoints, counters, download redirect, home band, photographer profile, image sitemap.
10. Categories admin with reorder and move-on-delete. Settings endpoints.
11. Emails, audit actions, scheduled jobs.
12. Acceptance tests (section 11), then swap the front end's sample data in `lib/gallery.ts` for these endpoints.
