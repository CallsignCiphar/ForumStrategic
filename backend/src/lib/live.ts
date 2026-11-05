import {researchEnabled} from "@/server/research-module";
import { sql } from "drizzle-orm";
import { tagSnapshot } from "@/server/taxonomy-tags";
import { publicAuthorView } from "@/server/publication-authors";
import type { Block } from "@psf/contracts";
import { db, schema } from "@/db/client";
import { archiveArticles, type Internal, setLive } from "./content";
import { taxonomySnapshot } from "@/server/taxonomy";
import { archiveUrlFor, apiUrl, bylineDisplay } from "./site";
import { blockText } from "./blocks";
import { docMediaRefs, docToBlocks, docWordCount, type RichNode } from "./richtext";
import { mediaLookup } from "@/server/media";
import type { LiveSnapshot } from "@/db/schema";

let at = 0;
let generation = 0;
let pending: Promise<void> | null = null;
let warned = false;
let hasGoodSnapshot = false;
let revision = "";
const TTL = 15_000;

export { paragraphsToHtml } from "./paragraphs";

/** Row-version fingerprints also see commits made by another API worker or scheduler.
 * Only identifiers/MVCC metadata are read; manuscript bodies are not hashed per request.
 * The short TTL still refreshes file-based archive changes and bounds transaction-ID reuse.
 */
async function publicationRevision() {
  const result = await db.execute(sql`select md5(string_agg(part, '|' order by part)) as revision from (
    select 'posts:' || id::text || ':' || xmin::text as part from posts
    union all select 'research:' || id::text || ':' || status::text || ':' || coalesce(published_post_id::text,'') from submissions where type in ('Research paper','Policy brief','Emerging Scholars')
    union all select 'modules:' || key || ':' || xmin::text from platform_settings where key='modules'
    union all select 'profiles:' || user_id::text || ':' || slug from profiles
    union all select 'authors:' || post_id::text || ':' || position::text || ':' || xmin::text from post_authors
    union all select 'media:' || id::text || ':' || xmin::text from media
    union all select 'categories:' || id::text || ':' || xmin::text from taxonomy_categories
    union all select 'category-aliases:' || path || ':' || xmin::text from taxonomy_aliases
    union all select 'tags:' || id::text || ':' || xmin::text from taxonomy_tags
    union all select 'tag-aliases:' || key || ':' || xmin::text from taxonomy_tag_aliases
  ) snapshots`);
  return String(result.rows[0]?.revision || "empty");
}

async function rebuild(expectedRevision: string) {
  const startedGeneration = generation;
  const files = archiveArticles();
  try {
    const rows = await db.select().from(schema.posts), researchOn = await researchEnabled();
    const nonpublicResearch = new Set((await db.execute<{post_id:string}>(sql`select published_post_id as post_id from submissions where type in ('Research paper','Policy brief','Emerging Scholars') and status<>'published' and published_post_id is not null`)).rows.map(r=>r.post_id));
    const [taxonomy,tags]=await Promise.all([taxonomySnapshot(),tagSnapshot()]);
    const topicRef=taxonomy.classification;
    const publication=(value:LiveSnapshot["publication"])=>{if(value?.kind==='article')value={...value,type:taxonomy.labelName(value.type)};const c=value?.category?taxonomy.canonical(value.category.id):undefined;return value&&c?{...value,category:{...value.category!,name:c.name,slug:taxonomy.present(c).path.split("/category/")[1],id:c.id}}:value;};
    const authors = await db.select().from(schema.postAuthors);
    const profiles = new Map((await db.select({userId:schema.profiles.userId,slug:schema.profiles.slug}).from(schema.profiles)).map(p=>[p.userId,p.slug]));
    const bySlug = new Map(rows.map((r) => [r.slug, r]));
    // What readers see: the publish snapshot for CMS-managed posts, otherwise the row itself (pre-CMS behaviour).
    const view = (r: (typeof rows)[number]): LiveSnapshot => {
      const value=r.live ?? { title:r.title,summary:r.summary,format:r.format,topic:r.topic,subtopic:r.subtopic,tags:r.tags,byline:r.byline,doc:r.doc,featuredMediaId:r.featuredMediaId,seoTitle:r.seoTitle,seoDescription:r.seoDescription,publication:r.publication },indexed=authors.filter(a=>a.postId===r.id);
      // Identity determines the link; the approved publication still determines its displayed name.
      const publication=value.publication?{...value.publication,authors:value.publication.authors.map((a,i)=>{const owner=indexed.find(x=>x.position===i)?.userId||(i===0?r.authorId:null),slug=owner?profiles.get(owner):null;return slug?{...a,profileSlug:slug}:a;})}:undefined;
      return publicAuthorView({...value,...publication?{publication}:{}},indexed);
    };
    const published = rows.filter((r) => r.active && !r.deletedAt && !r.purgedAt && r.status === "published" && (researchOn || (r.live?.publication??r.publication)?.kind!=="research" && !["Research paper","Policy brief","Emerging Scholars"].includes(r.format)) && !nonpublicResearch.has(r.id) && (!authors.some(a=>a.postId===r.id)||authors.some(a=>a.postId===r.id&&!a.removedAt)));
    const media = await mediaLookup(published.flatMap((r) => { const v = view(r); return [...docMediaRefs(v.doc as RichNode), ...(v.featuredMediaId ? [{id:v.featuredMediaId,version:v.publication?.cardImageVersion}] : []), ...(v.publication?.heroMediaId?[{id:v.publication.heroMediaId,version:v.publication.heroImageVersion}]:[]), ...(v.publication?.coverMediaId?[{id:v.publication.coverMediaId,version:v.publication.coverImageVersion}]:[])]; }));
    const seo = (v: LiveSnapshot) => (v.seoTitle || v.seoDescription ? { title: v.seoTitle, description: v.seoDescription } : undefined);
    const out: Internal[] = [];
    for (const a of files) {
      const r = bySlug.get(a.slug);
      if (!r) { out.push({...a,format:taxonomy.labelName(a.format) as Internal["format"],topic:topicRef(a.topic.slug,a.topic.subtopic?.slug),tags:tags.project(a.tags)}); continue; } // not yet imported: archive posts are public by default
      if (!r.active || r.deletedAt || r.purgedAt || r.status !== "published" || nonpublicResearch.has(r.id)) continue;
      const v = view(r);
      out.push({
        ...a, author:v.byline&&v.byline!==a.author.name?{...a.author,name:bylineDisplay[v.byline]??v.byline}:a.author, title: v.title, summary: v.summary, format:taxonomy.labelName(v.format) as Internal["format"], topic: topicRef(v.topic, v.subtopic), tags: tags.project(v.tags),
        image: (v.featuredMediaId && media(v.featuredMediaId,v.publication?.cardImageVersion)) || a.image, seo: seo(v), corrections: r.corrections, modifiedAt:r.publicUpdatedAt?.toISOString()||a.modifiedAt,
      });
    }
    for (const r of published) {
      if (r.source !== "studio") continue;
      const v = view(r);
      let blocks: Block[];
      if (v.doc) blocks = docToBlocks(v.doc as RichNode, media,v.publication?.references);
      else if (r.bodyHtml) blocks = [...r.bodyHtml.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => ({ type: "paragraph" as const, html: m[1], text: m[1].replace(/<[^>]+>/g, "") }));
      else continue;
      const words = v.doc ? docWordCount(v.doc as RichNode) : blocks.reduce((n, b) => n + (b.type === "paragraph" ? b.text.split(/\s+/).length : 0), 0);
      const published = (r.publishedAt ?? r.createdAt).toISOString();
      const byline = v.byline ?? r.byline ?? "PSF Desk";
      out.push({
        slug: r.slug, title: v.title, summary: v.summary, format:taxonomy.labelName(v.format) as Internal["format"], topic: topicRef(v.topic, v.subtopic), tags: tags.project(v.tags),
        author: { slug: (r.authorId&&profiles.get(r.authorId)) || byline.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name: byline, kind: "person" },
        publishedAt: published, modifiedAt: (r.publicUpdatedAt??r.publishedAt??r.createdAt).toISOString(), readingMinutes: Math.max(1, Math.round(words / 230)), wordCount: words,
        image: v.featuredMediaId ? (()=>{const image=media(v.featuredMediaId!,v.publication?.cardImageVersion);return image?{...image,alt:v.publication?.cardAlt||image.alt}:null;})() : null, status: "full", provenance: { legacyUrl: "", archiveUrl: archiveUrlFor(r.slug), source: "psf" } as Internal["provenance"],
        ...(v.publication?{publicationKind:v.publication.kind,publication:{...publication(v.publication)!,files:v.publication.files.map(f=>({...f,url:apiUrl(["research_publisher_pdf","research_manuscript"].includes(f.purpose)?"/media/publications/"+r.id+"/paper.pdf":"/media/documents/"+f.id)}))},heroImage:v.publication.kind==='report'&&v.publication.heroMediaId?(()=>{const image=media(v.publication!.heroMediaId!,v.publication!.heroImageVersion);return image?{...image,alt:v.publication!.heroAlt||image.alt,caption:v.publication!.heroCaption||image.caption,credit:v.publication!.heroCredit||image.credit}:null;})():null,coverImage:v.publication.coverMediaId?(()=>{const cover=media(v.publication!.coverMediaId!,v.publication!.coverImageVersion);return cover?{...cover,alt:v.publication!.coverAlt||cover.alt,caption:v.publication!.coverCaption||cover.caption,credit:v.publication!.coverCredit||cover.credit}:null;})():v.publication.kind==='report'&&v.publication.files.some(f=>f.purpose==='report')?{url:apiUrl('/media/publications/'+r.id+'/report-cover.png?file='+v.publication.files.find(f=>f.purpose==='report')!.id),width:1240,height:1754,alt:'Cover of '+v.title}:null}:{}),
        blocks, hashtags: [], retraction:r.retraction||undefined,corrections: r.corrections, seo: seo(v), bodyText: blocks.map(blockText).join("\n\n"),
      });
    }
    out.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    if(startedGeneration!==generation || await publicationRevision()!==expectedRevision)return;
    setLive(out);
    hasGoodSnapshot = true;
    revision = expectedRevision;
    warned = false;
  } catch (e) {
    // Never resurrect a moderated article by bypassing database publication state.
    if (!warned) console.error("[live] database unavailable; retaining last verified publication snapshot");
    warned = true;
    if (!hasGoodSnapshot) setLive([]);
    throw e;
  }
  if(startedGeneration===generation)at = Date.now();
}

export async function ensureLive() {
  for (let attempt = 0; attempt < 4; attempt++) {
    const current = await publicationRevision();
    if (current === revision && Date.now() - at < TTL) return;
    pending ??= rebuild(current).finally(() => { pending = null; });
    await pending;
  }
  if (await publicationRevision() === revision && Date.now() - at < TTL) return;
  throw new Error("The publication snapshot changed repeatedly. Please retry.");
}
/** Call after any moderation or editorial change so the public API reflects it immediately. */
export function bustLive() { generation++; at = 0; }
