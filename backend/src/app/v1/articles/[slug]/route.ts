import {researchPublicSql} from '@/server/public-visibility';
import {publicationLocations} from '@/server/public-reader-locations';
import {readCountSql} from '@/server/readership';
import { eq, sql } from "drizzle-orm";
import { db,schema } from "@/db/client";
import { ensureLive } from "@/lib/live";
import { findArticle, toDetail } from "@/lib/content";
import { error, json, preflight } from "@/lib/http";
import { sanitizeBlocks } from "@/lib/sanitize";

export const dynamic = "force-dynamic";

export function OPTIONS(req: Request) {
  return preflight(req);
}

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const [post]=await db.select({status:schema.posts.status,retraction:schema.posts.retraction,publishedAt:schema.posts.publishedAt,researchPublic:researchPublicSql(),reads:readCountSql(sql`${schema.posts.id}`)}).from(schema.posts).where(eq(schema.posts.slug,slug));
  if(post&&post.status!=="published")return error(req,["removed_ban","deleted","archived"].includes(post.status)||post.publishedAt?410:404,"unavailable","This publication is no longer available.");
  if(post?.researchPublic===false)return error(req,404,"unavailable","This publication is not available.");
  if(post?.publishedAt && post.publishedAt > new Date())return error(req,404,"unavailable","This publication is not available.");
  await ensureLive();
  const a = findArticle(slug);
  if (!a || !post && a.provenance.source !== "pakstrategic-archive") return error(req, 404, "not_found", "No article with that slug.");
  const detail = {...toDetail(a),retraction:post?.retraction||undefined,...post&&(a.publicationKind||'article')==='article'?{readCount:post.reads}:{}};
  // Inline HTML is sanitised server-side so every client receives safe markup.
  detail.blocks = sanitizeBlocks(detail.blocks);
  detail.locations=await publicationLocations(a.slug,a.publicationKind||(a.format==="Report"?"report":"article"));
  return json(req, detail, {maxAge:0});
}
