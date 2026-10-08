import type { Block } from "@psf/contracts";
import { db, schema } from "@/db/client";
import { archiveArticles, type Internal, setLive } from "./content";
import { getSubtopic, getTopic } from "./taxonomy";
import { archiveUrlFor } from "./site";
import { blockText } from "./blocks";
import { docMediaIds, docToBlocks, docWordCount, type RichNode } from "./richtext";
import { mediaLookup } from "@/server/media";
import type { LiveSnapshot } from "@/db/schema";

let at = 0;
let pending: Promise<void> | null = null;
let warned = false;
const TTL = 15_000;

export { paragraphsToHtml } from "./paragraphs";

function topicRef(topic: string, sub?: string | null) {
  const t = getTopic(topic);
  const s = sub ? getSubtopic(topic, sub) : undefined;
  return { slug: topic, name: t?.name ?? topic, ...(s ? { subtopic: { slug: s.slug, name: s.name } } : {}) };
}

async function rebuild() {
  const files = archiveArticles();
  try {
    const rows = await db.select().from(schema.posts);
    const bySlug = new Map(rows.map((r) => [r.slug, r]));
    // What readers see: the publish snapshot for CMS-managed posts, otherwise the row itself (pre-CMS behaviour).
    const view = (r: (typeof rows)[number]): LiveSnapshot => r.live ?? { title: r.title, summary: r.summary, format: r.format, topic: r.topic, subtopic: r.subtopic, tags: r.tags, byline: r.byline, doc: null, featuredMediaId: r.featuredMediaId, seoTitle: r.seoTitle, seoDescription: r.seoDescription };
    const published = rows.filter((r) => r.status === "published");
    const media = await mediaLookup(published.flatMap((r) => { const v = view(r); return [...docMediaIds(v.doc as RichNode), ...(v.featuredMediaId ? [v.featuredMediaId] : [])]; }));
    const seo = (v: LiveSnapshot) => (v.seoTitle || v.seoDescription ? { title: v.seoTitle, description: v.seoDescription } : undefined);
    const out: Internal[] = [];
    for (const a of files) {
      const r = bySlug.get(a.slug);
      if (!r) { out.push(a); continue; } // not yet imported: archive posts are public by default
      if (r.status !== "published") continue;
      const v = view(r);
      out.push({
        ...a, title: v.title, summary: v.summary, format: v.format as Internal["format"], topic: topicRef(v.topic, v.subtopic), tags: v.tags,
        image: (v.featuredMediaId && media(v.featuredMediaId)) || a.image, seo: seo(v), corrections: r.corrections,
      });
    }
    for (const r of published) {
      if (r.source !== "studio") continue;
      const v = view(r);
      let blocks: Block[];
      if (v.doc) blocks = docToBlocks(v.doc as RichNode, media);
      else if (r.bodyHtml) blocks = [...r.bodyHtml.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => ({ type: "paragraph" as const, html: m[1], text: m[1].replace(/<[^>]+>/g, "") }));
      else continue;
      const words = v.doc ? docWordCount(v.doc as RichNode) : blocks.reduce((n, b) => n + (b.type === "paragraph" ? b.text.split(/\s+/).length : 0), 0);
      const published = (r.publishedAt ?? r.createdAt).toISOString();
      const byline = v.byline ?? r.byline ?? "PSF Desk";
      out.push({
        slug: r.slug, title: v.title, summary: v.summary, format: v.format as Internal["format"], topic: topicRef(v.topic, v.subtopic), tags: v.tags,
        author: { slug: byline.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name: byline, kind: "person" },
        publishedAt: published, modifiedAt: r.updatedAt.toISOString(), readingMinutes: Math.max(1, Math.round(words / 230)), wordCount: words,
        image: v.featuredMediaId ? media(v.featuredMediaId) : null, status: "full", provenance: { legacyUrl: "", archiveUrl: archiveUrlFor(r.slug), source: "psf" } as Internal["provenance"],
        blocks, hashtags: [], corrections: r.corrections, seo: seo(v), bodyText: blocks.map(blockText).join("\n\n"),
      });
    }
    out.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    setLive(out);
    warned = false;
  } catch (e) {
    // Database unavailable: keep serving the archive rather than taking the site down.
    if (!warned) console.error("[live] database unavailable, serving archive files only:", (e as Error).message);
    warned = true;
    setLive(null);
  }
  at = Date.now();
}

export async function ensureLive() {
  if (Date.now() - at < TTL) return;
  pending ??= rebuild().finally(() => { pending = null; });
  await pending;
}
/** Call after any moderation or editorial change so the public API reflects it immediately. */
export function bustLive() { at = 0; }
