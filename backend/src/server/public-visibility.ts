import {researchEnabledSql} from "./research-module";
import { sql } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { allArticles, type Internal } from "@/lib/content";
import { ensureLive } from "@/lib/live";

type PublicationState = { status: string; publishedAt: Date | null; researchPublic?: boolean; active?:boolean };
/** A linked research manuscript cannot bypass the research publication workflow. */
export const researchPublicSql = () => sql<boolean>`${schema.posts.active}=true and ${schema.posts.deletedAt} is null and ${schema.posts.purgedAt} is null and ((coalesce(posts.live->'publication'->>'kind', posts.publication->>'kind','')<>'research' and posts.format not in ('Research paper','Policy brief','Emerging Scholars')) or (${researchEnabledSql()})) and not exists (select 1 from submissions s where s.published_post_id=${schema.posts.id} and s.type in ('Research paper','Policy brief','Emerging Scholars') and s.status<>'published')`;
/** A cached manuscript is never authority to disclose a removed or future publication. */
export function isCurrentPublicArticle(article: Internal, row: PublicationState | undefined, now = Date.now()) {
  const published = Date.parse(article.publishedAt);
  if (!Number.isFinite(published) || published > now) return false;
  if (!row) return article.provenance.source === "pakstrategic-archive";
  return row.active !== false && row.researchPublic !== false && row.status === "published" && (!row.publishedAt || row.publishedAt.getTime() <= now);
}

export async function currentPublicArticles() {
  await ensureLive();
  const rows = await db.select({ slug: schema.posts.slug, status: schema.posts.status, publishedAt: schema.posts.publishedAt,retraction:schema.posts.retraction, researchPublic:researchPublicSql() }).from(schema.posts);
  const bySlug = new Map(rows.map(row => [row.slug, row])), now = Date.now();
  return allArticles().filter(article => isCurrentPublicArticle(article, bySlug.get(article.slug), now)).map(article=>({...article,retraction:bySlug.get(article.slug)?.retraction||undefined}));
}
