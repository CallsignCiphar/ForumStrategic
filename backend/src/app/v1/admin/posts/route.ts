import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { syncArchive } from "@/server/archive-sync";

/** Content manager list: every post (archive + Studio) with its moderation state. */
export const GET = api(async (req) => {
  await requireUser(req, "posts.edit");
  await syncArchive();
  const sp = new URL(req.url).searchParams;
  const conds: SQL[] = [];
  const status = sp.get("status");
  if (status && status !== "all") conds.push(eq(schema.posts.status, status as "published"));
  const q = sp.get("q")?.trim();
  if (q) conds.push(or(ilike(schema.posts.title, `%${q}%`), ilike(schema.posts.slug, `%${q}%`))!);
  const rows = await db.select({ id: schema.posts.id, slug: schema.posts.slug, source: schema.posts.source, status: schema.posts.status, title: schema.posts.title, format: schema.posts.format, topic: schema.posts.topic, subtopic: schema.posts.subtopic, byline: schema.posts.byline, publishedAt: schema.posts.publishedAt, updatedAt: schema.posts.updatedAt, moderationNote: schema.posts.moderationNote, statusChangedAt: schema.posts.statusChangedAt })
    .from(schema.posts).where(conds.length ? and(...conds) : undefined).orderBy(desc(schema.posts.publishedAt)).limit(500);
  const counts = await db.execute<{ status: string; n: string }>(sql`select status, count(*) n from posts group by status`);
  return ok({ posts: rows, counts: Object.fromEntries(counts.rows.map((r) => [r.status, Number(r.n)])) });
});
