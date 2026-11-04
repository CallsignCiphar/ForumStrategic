import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { ensureLive } from "@/lib/live";
import { findArticle } from "@/lib/content";
import { isCurrentPublicArticle,researchPublicSql } from "@/server/public-visibility";
import { api } from "@/server/route";
import { ok } from "@/server/http";

/** Check before HTML streaming starts, including missing and future publications. */
export const GET = api<{slug:string}>(async (_req, {params}) => {
  const [post] = await db.select({status:schema.posts.status,publishedAt:schema.posts.publishedAt,researchPublic:researchPublicSql()})
    .from(schema.posts).where(eq(schema.posts.slug,params.slug)).limit(1);
  if (!post) {
    // A historical file may legitimately predate its database import.
    await ensureLive();
    const article = findArticle(params.slug);
    return ok({state:article && isCurrentPublicArticle(article,undefined) ? "available" : "unknown"});
  }
  if (post.status === "published") return ok({state:post.researchPublic===false||post.publishedAt && post.publishedAt.getTime() > Date.now() ? "hidden" : "available"});
  const removed = ["removed_ban","deleted","archived"].includes(post.status) || !!post.publishedAt;
  return ok({state:removed ? "gone" : "hidden"});
});
