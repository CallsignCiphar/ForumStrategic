import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { ArticleDetail, ArticleSummary, AuthorRef, Block, Format, Image } from "@psf/contracts";
import { blockText } from "./blocks";
import { getSubtopic, getTopic, LEGACY_CATEGORY_MAP } from "./taxonomy";
import { apiUrl, archiveUrlFor, bylineDisplay } from "./site";
import { archivePlainText } from '../../../shared/archive-text';
import reviewedArchiveImages from '../../data/archive-image-descriptions.json';

/**
 * All article data lives in the top-level `articles/` folder, separate from the code:
 *   articles/posts/<date>__<slug>/article.json  full scraped articles (+ assets/)
 *   articles/catalog/catalog.json               listing metadata for articles not yet fully scraped
 *   articles/catalog/images/                    listing images
 */
export const ARTICLES_DIR = path.resolve(/* turbopackIgnore: true */ process.env.ARTICLES_DIR || path.join(process.cwd(), "..", "articles"));
const POSTS_DIR = path.join(ARTICLES_DIR, "posts");
export const CATALOG_IMAGES_DIR = path.join(ARTICLES_DIR, "catalog", "images");
const CATALOG_FILE = path.join(ARTICLES_DIR, "catalog", "catalog.json");

type Internal = ArticleDetail & { bodyText: string };

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const readingMinutes = (words: number) => Math.max(1, Math.round(words / 230));

function author(raw: string | null | undefined): AuthorRef {
  // Some recovered posts have no byline; attribute them to the desk rather than inventing a name.
  const name = (raw && (bylineDisplay[raw] ?? raw)) || "PSF Desk";
  return { slug: slugify(name), name, kind: name in DESKS ? "desk" : "person" };
}
const DESKS: Record<string, true> = { "PSF Desk": true };

function topicRef(topic: string, subtopic?: string) {
  const t = getTopic(topic);
  const s = subtopic ? getSubtopic(topic, subtopic) : undefined;
  return { slug: topic, name: t?.name ?? topic, ...(s ? { subtopic: { slug: s.slug, name: s.name } } : {}) };
}

type IndexEntry = {
  slug: string;
  title: string;
  summary: string;
  author: string;
  publishedAt: string;
  modifiedAt: string;
  topic: string;
  subtopic?: string;
  format: string;
  tags: string[];
  wordCount: number;
  image: { src: string; width: number; height: number; alt: string; credit?: string } | null;
  legacyUrl: string;
};

function readCatalog(): IndexEntry[] {
  try {
    return JSON.parse(fs.readFileSync(CATALOG_FILE, "utf8")) as IndexEntry[];
  } catch {
    console.warn(`[content] No readable catalog at ${CATALOG_FILE}`);
    return [];
  }
}

function fromIndex(e: IndexEntry): Internal {
  return {
    slug: e.slug,
    publicationKind: "article",
    title: archivePlainText(e.title),
    summary: archivePlainText(e.summary),
    format: e.format as Format,
    topic: topicRef(e.topic, e.subtopic),
    tags: e.tags,
    author: author(e.author),
    publishedAt: e.publishedAt,
    modifiedAt: e.modifiedAt,
    readingMinutes: readingMinutes(e.wordCount),
    wordCount: e.wordCount,
    image: e.image
      ? { url: apiUrl(e.image.src), width: e.image.width, height: e.image.height, alt: e.image.alt, credit: e.image.credit }
      : null,
    status: "listing",
    provenance: { legacyUrl: e.legacyUrl, archiveUrl: archiveUrlFor(e.slug), source: "pakstrategic-archive" },
    blocks: [],
    hashtags: [],
    bodyText: "",
  };
}

// Shape written by the article scraper into articles/posts (schema_version 1).
type MigratedPost = {
  slug: string;
  title: string;
  author: string | null;
  published_at: string;
  modified_at?: string;
  categories?: { name: string }[];
  tags?: string[];
  body_hashtags?: string[];
  source_description?: string;
  source_url: string;
  archive_url?: string;
  featured_asset_id?: string;
  assets: { id: string; local_path: string; width: number; height: number; alt?: string; caption?: string; credit?: string; status?: string; sha256?: string }[];
  blocks: RawBlock[];
  body_text?: string;
  word_count_whitespace?: number;
  schema_word_count?: number;
};

/** Block shapes written by the recovery scraper (only the fields we read). */
type RawBlock = {
  type: string; html?: string; text?: string; level?: number | null;
  asset_id?: string; asset_ids?: string[]; caption?: string; alt?: string;
  ordered?: boolean; items?: string[]; text_items?: string[];
  rows?: { text: string; header?: boolean; colspan?: number; rowspan?: number }[][];
  media_type?: string; url?: string; title?: string;
};

/** WordPress theme chrome captured as a paragraph, e.g. "Admin PSF … 2 months ago". */
const CHROME = /\b\d+\s+(second|minute|hour|day|week|month|year)s?\s+ago\b/i;
/**
 * Whole paragraphs that are old-site boilerplate rather than article text: hashtag lines (kept separately
 * in `hashtags`), old social-media plugs, Categories/Tags footers, placeholders and IE conditional junk.
 */
const BOILERPLATE = [
  /^(#[\p{L}\p{N}_]+\s*)+$/u,
  /^follow us on (twitter|instagram|reddit|facebook|youtube|linkedin)\b/i,
  /^(categories|tags)\s*:/i,
  /^(image|content)$/i,
  /\[if lt IE/i,
  /^leave a comment$/i,
];
const isBoilerplate = (t: string) => BOILERPLATE.some((r) => r.test(t.replace(/\s+/g, " ").trim()));

/** Old pakstrategic.com URLs, with or without dates, query strings or fragments. */
const LEGACY_URL = /(?:https?:)?\/\/(?:www\.)?pakstrategic\.com(\/[^\s"'<)]*)?/gi;
/** Map an old URL to its new article path, or null when it has no home here (tags, categories, uploads, missing posts). */
function legacyTarget(url: string, known: Set<string>): string | null {
  const path = (url.replace(/^(?:https?:)?\/\/(?:www\.)?pakstrategic\.com/i, "").split(/[?#]/)[0] || "/").replace(/\/+$/, "");
  const m = path.match(/^(?:\/\d{4}\/\d{2}\/\d{2})?\/([a-z0-9-]+)$/i);
  const slug = m?.[1]?.toLowerCase();
  return slug && known.has(slug) ? `/articles/${slug}` : null;
}
/**
 * Remove old-site addresses from archive HTML: links to old articles now point at their new pages,
 * every other old link is unwrapped (its words kept), and raw URLs printed in the text are removed.
 */
function stripLegacy(html: string, known: Set<string>): string {
  const out = html
    .replace(/<a\b[^>]*href\s*=\s*["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi, (whole, href: string, inner: string) => {
      if (!/pakstrategic\.com/i.test(href)) return whole;
      const to = legacyTarget(href, known);
      const label = inner.replace(LEGACY_URL, "").trim();
      if (!to) return label;
      return `<a href="${to}">${label || "read the article"}</a>`;
    })
    .replace(LEGACY_URL, (url) => { const to = legacyTarget(url, known); return to ? `<a href="${to}">read the article</a>` : ""; });
  return out.replace(/&(?:amp;)+(#[xX]0*27;|#0*39;|apos;)/g,'&$1').replace(/:\s*(?:&nbsp;|\u00a0)?\s*$/, "").trim();
}
const stripLegacyText = (t: string) => archivePlainText(t.replace(LEGACY_URL, "").replace(/[:\s\u00a0]+$/, "").trim());
const strip = (h: string) => h.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim();

function archiveAssetFile(localPath: string) {
  return localPath.replace(/^assets\//, "");
}

function mediaUrl(folder: string, localPath: string) {
  return apiUrl(`/media/posts/${encodeURIComponent(folder)}/${encodeURIComponent(archiveAssetFile(localPath))}`);
}

function reviewedAlt(folder: string, localPath: string, metadataHash?: string) {
  const descriptions: Record<string, string> = reviewedArchiveImages.descriptions;
  const paths: Record<string, string> = reviewedArchiveImages.paths;
  const file = archiveAssetFile(localPath);
  const reviewedHash = paths[`${folder}/${file}`];
  if (metadataHash && (!reviewedHash || metadataHash === reviewedHash) && Object.hasOwn(descriptions, metadataHash)) {
    return descriptions[metadataHash];
  }
  if (!reviewedHash) return undefined;

  // Older captures may omit the checksum. Verify bytes only for individually reviewed paths.
  const full = path.join(POSTS_DIR, folder, "assets", file);
  try {
    const info = fs.lstatSync(full);
    if (!info.isFile() || info.blocks === 0 || info.size > 12 * 1024 * 1024) return undefined;
    const hash = createHash("sha256").update(fs.readFileSync(full)).digest("hex");
    return hash === reviewedHash ? descriptions[hash] : undefined;
  } catch {
    return undefined;
  }
}

function mapLegacy(cats: { name: string }[] = []) {
  let best: { topic: string; subtopic?: string } | undefined;
  for (const c of cats) {
    const m = LEGACY_CATEGORY_MAP[c.name];
    if (m && (!best || (!best.subtopic && m.subtopic))) best = m;
  }
  return best ?? { topic: "national-affairs" };
}

/** No featured image recorded: use the first reasonably large photo from the article body as its card image. */
function firstPhoto(blocks: Block[]): Image | null {
  for (const b of blocks) {
    const img = b.type === "image" ? b.image : b.type === "gallery" ? b.images[0] : null;
    if (img && img.width >= 480 && img.height >= 270) return { ...img };
  }
  return null;
}

function fromMigrated(folder: string, p: MigratedPost, listing: Internal | undefined, known: Set<string>): Internal {
  const hashtags = new Set((p.body_hashtags ?? []).map(tag => tag.toLowerCase()));
  const stripHashtags = (value: string) => value.replace(
    /<[^>]*>|#[\p{L}\p{N}_]+/gu,
    token => hashtags.has(token.toLowerCase()) ? "" : token,
  ).trim();
  const assets = new Map(p.assets.filter((a) => a.status !== "missing").map((a) => [a.id, a]));
  const img = (id: string, caption = "", alt = ""): Image | null => {
    const a = assets.get(id);
    return a ? { url: mediaUrl(folder, a.local_path), width: a.width, height: a.height, alt: archivePlainText(alt?.trim() || a.alt?.trim() || caption?.trim() || a.caption?.trim() || reviewedAlt(folder, a.local_path, a.sha256) || ""), caption: caption || a.caption || "", ...(a.credit?{credit:a.credit}:{}) } : null;
  };
  const blocks: Block[] = [];
  for (const b of p.blocks) {
    const text = stripHashtags(b.text ?? "");
    switch (b.type) {
      case "paragraph": {
        if (!text || (text.length < 120 && CHROME.test(text)) || isBoilerplate(text)) break;
        const clean = stripLegacyText(text);
        if (!clean) break;
        blocks.push({ type: "paragraph", html: stripLegacy(stripHashtags(b.html ?? ""), known), text: clean });
        break;
      }
      case "heading":
        // The first heading often repeats the article title, which the page already shows.
        if (!text || text.toLowerCase() === p.title.trim().toLowerCase() || isBoilerplate(text)) break;
        blocks.push({ type: "heading", level: Math.min(4, Math.max(2, (b.level ?? 2) + (b.level === 1 ? 1 : 0))) as 2 | 3 | 4, text: stripLegacyText(text) });
        break;
      case "list": {
        const items = (b.items ?? []).map((h, i) => ({ html: stripLegacy(stripHashtags(h.replace(/^\s*<li[^>]*>|<\/li>\s*$/gi, "")), known), text: stripLegacyText(stripHashtags(b.text_items?.[i] ?? strip(h))) })).filter((it) => it.text);
        if (items.length) blocks.push({ type: "list", ordered: !!b.ordered, items });
        break;
      }
      case "blockquote":
        if (text) blocks.push({ type: "quote", html: stripLegacy(stripHashtags(b.html ?? text), known), text: stripLegacyText(text) });
        break;
      case "image": {
        const i = b.asset_id ? img(b.asset_id, b.caption, b.alt) : null;
        if (i) blocks.push({ type: "image", image: i });
        break;
      }
      case "image_group": {
        const images = (b.asset_ids ?? []).map((id) => img(id, "", b.alt)).filter((x): x is Image => !!x);
        if (images.length === 1) blocks.push({ type: "image", image: { ...images[0], caption: b.caption || images[0].caption } });
        else if (images.length > 1) blocks.push({ type: "gallery", images, caption: b.caption || undefined });
        break;
      }
      case "table":
        if (b.rows?.length) blocks.push({ type: "table", rows: b.rows.map((r) => r.map((c) => ({ text: c.text.trim(), header: !!c.header, ...(c.colspan && c.colspan > 1 ? { colspan: c.colspan } : {}), ...(c.rowspan && c.rowspan > 1 ? { rowspan: c.rowspan } : {}) }))) });
        break;
      case "embed": {
        // Old-site media (e.g. pakstrategic.com uploads) is gone; the renderer shows a short note instead of the URL.
        const url = (b.url || (/^https?:\/\//.test(text) ? text : "")).trim();
        if (url) blocks.push({ type: "embed", kind: b.media_type || "link", url: /pakstrategic\.com/i.test(url) ? "" : url, title: b.title || "" });
        break;
      }
    }
  }
  const featured = p.featured_asset_id ? assets.get(p.featured_asset_id) : undefined;
  const image: Image | null = featured
    ? { url: mediaUrl(folder, featured.local_path), width: featured.width, height: featured.height, alt: featured.alt || "", ...(featured.credit?{credit:featured.credit}:{}) }
    : listing?.image ?? firstPhoto(blocks);
  const words = p.schema_word_count || p.word_count_whitespace || (p.body_text ?? "").split(/\s+/).length;
  const mapped = mapLegacy(p.categories);
  return {
    slug: p.slug,
    publicationKind: "article",
    title: listing?.title ?? archivePlainText(p.title),
    summary: listing?.summary ?? archivePlainText(p.source_description ?? ""),
    format: listing?.format ?? "Analysis",
    topic: listing?.topic ?? topicRef(mapped.topic, mapped.subtopic),
    tags: listing?.tags ?? p.tags ?? [],
    author: author(p.author),
    publishedAt: p.published_at,
    modifiedAt: p.modified_at || p.published_at,
    readingMinutes: readingMinutes(words),
    wordCount: words,
    image,
    status: "full",
    provenance: { legacyUrl: p.source_url, archiveUrl: p.archive_url || archiveUrlFor(p.slug), source: "pakstrategic-archive" },
    blocks,
    hashtags: p.body_hashtags ?? [],
    bodyText: blocks.map(blockText).join("\n\n"),
  };
}

function loadMigrated() {
  const found = new Map<string, { folder: string; post: MigratedPost }>();
  if (!fs.existsSync(POSTS_DIR)) return found;
  for (const folder of fs.readdirSync(POSTS_DIR)) {
    const file = path.join(POSTS_DIR, folder, "article.json");
    if (!fs.existsSync(file)) continue;
    // iCloud may offload files ("dataless": size > 0 but no local blocks). Reading one
    // blocks until it downloads, so skip it for now rather than hanging the API.
    const st = fs.statSync(file);
    if (st.size > 0 && st.blocks === 0) {
      console.warn(`[content] ${folder}/article.json is offloaded to iCloud; skipped until downloaded.`);
      continue;
    }
    try {
      const post = JSON.parse(fs.readFileSync(file, "utf8")) as MigratedPost;
      if (!post.slug || !post.title || !post.published_at || !Array.isArray(post.blocks)) continue;
      // Duplicate captures of one slug (e.g. "__wp585" folders): keep the most complete one.
      const prev = found.get(post.slug);
      if (!prev || post.blocks.length > prev.post.blocks.length) found.set(post.slug, { folder, post });
    } catch {
      // Skip malformed migration records instead of failing the whole API.
    }
  }
  return found;
}

let folders: { at: number; map: Map<string, string> } | null = null;
export function postFolder(slug: string): string | undefined {
  if (!folders || Date.now() - folders.at > 60_000) folders = { at: Date.now(), map: new Map([...loadMigrated()].map(([s, v]) => [s, v.folder])) };
  return folders.map.get(slug);
}

export const POSTS_ROOT = POSTS_DIR;

let memo: { at: number; items: Internal[] } | null = null;
const TTL_MS = 60_000;

/** Archive articles from files, newest first. Migrated full text takes precedence over listing metadata. */
export function archiveArticles(): Internal[] {
  if (memo && Date.now() - memo.at < TTL_MS) return memo.items;
  const listings = new Map(readCatalog().map((e) => [e.slug, fromIndex(e)]));
  const all = new Map<string, Internal>(listings);
  const migrated = loadMigrated();
  const known = new Set([...listings.keys(), ...migrated.keys()]);
  for (const [slug, { folder, post }] of migrated) {
    // One bad record must never take the whole archive down.
    try { all.set(slug, fromMigrated(folder, post, listings.get(slug), known)); }
    catch (e) { console.warn(`[content] skipped ${folder}: ${(e as Error).message}`); }
  }
  const items = [...all.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  memo = { at: Date.now(), items };
  return items;
}

/**
 * Public articles = archive files + database editorial state (moderation, edits) + Portal posts.
 * Routes call `await ensureLive()` first; these helpers then read the merged snapshot synchronously.
 */
let live: Internal[] | null = null;
export function setLive(items: Internal[] | null) { live = items; }
export function allArticles(): Internal[] {
  return live ?? archiveArticles();
}
export type { Internal };

export function findArticle(slug: string): Internal | undefined {
  return allArticles().find((a) => a.slug === slug);
}

export function toSummary(a: Internal): ArticleSummary {
  const { blocks: _b, hashtags: _h, bodyText: _t, publication:_p, coverImage:_c, ...summary } = a;
  const file=_p?.files.find(f=>["report","research_manuscript","research_publisher_pdf"].includes(f.purpose)&&f.url);
  return {...summary,provenance:publicProvenance(a),..._p?{publicationLabel:_p.type,reportNumber:_p.reportNumber,publicationAuthors:_p.authors,publicationAbstract:_p.abstract,publicationCover:_c,..._p.kind==="research"?{publicationReview:{receivedAt:_p.receivedAt,acceptedAt:_p.acceptedAt,reviewerCount:_p.reviewerCount}}:{}}:{},..._p?.category?{sectionCategory:_p.category}:{},...file?.url?{publicationDownload:{url:file.url,mime:file.mime,bytes:file.bytes,pageCount:file.pageCount}}:{}};
}

function publicProvenance(a: Internal): ArticleSummary["provenance"] {
  return a.provenance.source === "pakstrategic-archive"
    ? { source: a.provenance.source, legacyUrl: "", archiveUrl: "" }
    : a.provenance;
}

export function toDetail(a: Internal): ArticleDetail {
  const { bodyText: _t, ...detail } = a;
  if (a.provenance.source !== "pakstrategic-archive") return detail;
  return { ...detail, provenance: publicProvenance(a), summary: "", modifiedAt: a.publishedAt, tags: [], hashtags: [], pdfUrl: null };
}

export function pick(slugs: string[]): Internal[] {
  const all = allArticles();
  return slugs.map((s) => all.find((a) => a.slug === s)).filter((a): a is Internal => Boolean(a));
}

/** Map an old pakstrategic.com link to its new article path, or to the archived original. */
export function resolveLegacyLink(href: string): string {
  if (!/pakstrategic\.com/i.test(href)) return href;
  const m = href.split(/[?#]/)[0].match(/^https?:\/\/(?:www\.)?pakstrategic\.com\/(?:\d{4}\/\d{2}\/\d{2}\/)?([a-z0-9-]+)\/?$/i);
  if (!m) return "";
  const slug = m[1].toLowerCase();
  // Old pakstrategic.com links become internal links when the article exists here; otherwise the link is dropped (text kept).
  return findArticle(slug) ? `/articles/${slug}` : "";
}
