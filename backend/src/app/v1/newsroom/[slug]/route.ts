import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { json, preflight } from "@/lib/http";
import { errorResponse, notFound, HttpError } from "@/server/http";
import { newsroomVisible, newsroomPublic, newsroomAvailability } from "@/server/newsroom";
import { newsroomBodyBlocks } from "@/server/newsroom-body";
export const dynamic = "force-dynamic";
export function OPTIONS(req: Request) { return preflight(req); }
export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const now = new Date();
    const { slug } = await ctx.params;
    const rows = await db.select().from(schema.newsroomPosts).where(and(eq(schema.newsroomPosts.slug, slug), newsroomVisible(now))).limit(1);
    if (!rows.length) {if(await newsroomAvailability(slug,now)==="gone")throw new HttpError(410,"gone","This publication is no longer available.");throw notFound();}
    const [post] = await newsroomPublic(rows, now);
    return json(req, { ...post, body: rows[0].body, bodyBlocks: await newsroomBodyBlocks(rows[0].bodyDoc) }, { maxAge: 0 });
  } catch (e) { return errorResponse(e); }
}
