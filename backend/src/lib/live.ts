import type { Block } from "@psf/contracts";
import { db, schema } from "@/db/client";
import { archiveArticles, type Internal, setLive } from "./content";
import { getSubtopic, getTopic } from "./taxonomy";
import { archiveUrlFor } from "./site";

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
    const out: Internal[] = [];
    for (const a of files) {
      const r = bySlug.get(a.slug);
      if (!r) { out.push(a); continue; } // not yet imported: archive posts are public by default
      if (r.status !== "published") continue;
      out.push({ ...a, title: r.title, summary: r.summary, format: r.format as Internal["format"], topic: topicRef(r.topic, r.subtopic), tags: r.tags, corrections: r.corrections });
    }
    for (const r of rows) {
      if (r.source !== "studio" || r.status !== "published" || !r.bodyHtml) continue;
      const paras = [...r.bodyHtml.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => m[1]);
      const blocks: Block[] = paras.map((html) => ({ type: "paragraph", html, text: html.replace(/<[^>]+>/g, "") }));
      const words = blocks.reduce((n, b) => n + (b.type === "paragraph" ? b.text.split(/\s+/).length : 0), 0);
      const published = (r.publishedAt ?? r.createdAt).toISOString();
      out.push({
        slug: r.slug, title: r.title, summary: r.summary, format: r.format as Internal["format"], topic: topicRef(r.topic, r.subtopic), tags: r.tags,
        author: { slug: (r.byline ?? "psf-desk").toLowerCase().replace(/[^a-z0-9]+/g, "-"), name: r.byline ?? "PSF Desk", kind: "person" },
        publishedAt: published, modifiedAt: r.updatedAt.toISOString(), readingMinutes: Math.max(1, Math.round(words / 230)), wordCount: words,
        image: null, status: "full", provenance: { legacyUrl: "", archiveUrl: archiveUrlFor(r.slug), source: "psf" } as Internal["provenance"],
        blocks, hashtags: [], corrections: r.corrections, bodyText: blocks.map((b) => (b.type === "paragraph" ? b.text : "")).join("\n\n"),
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
