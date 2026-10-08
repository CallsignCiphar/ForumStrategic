import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

/** CMS dashboard: counts, scheduled queue, recently edited. */
export const GET = api(async (req) => {
  await requireUser(req, "cms.access");
  const p = schema.posts;
  const counts = await db.select({ status: p.status, n: sql<number>`count(*)::int` }).from(p).groupBy(p.status);
  const scheduled = await db.select({ id: p.id, title: p.title, scheduledAt: p.scheduledAt }).from(p).where(eq(p.status, "scheduled")).orderBy(p.scheduledAt).limit(10);
  const recent = await db.select({ id: p.id, title: p.title, status: p.status, updatedAt: p.updatedAt, by: schema.users.name })
    .from(p).leftJoin(schema.users, eq(schema.users.id, p.updatedBy)).where(sql`${p.updatedBy} is not null`).orderBy(desc(p.updatedAt)).limit(10);
  const [{ media }] = await db.select({ media: sql<number>`count(*)::int` }).from(schema.media);
  return ok({ counts: Object.fromEntries(counts.map((c) => [c.status, c.n])), scheduled, recent, media });
});
