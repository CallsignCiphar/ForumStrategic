import { desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

export const GET = api(async (req) => {
  await requireUser(req, "reports.handle");
  const status = (new URL(req.url).searchParams.get("status") ?? "open") as "open" | "actioned" | "dismissed";
  const rows = await db.select({ r: schema.reports, reporter: schema.users.email }).from(schema.reports)
    .leftJoin(schema.users, eq(schema.users.id, schema.reports.reporterId)).where(eq(schema.reports.status, status)).orderBy(desc(schema.reports.createdAt)).limit(300);
  const slugs = rows.filter((r) => r.r.targetType === "post").map((r) => r.r.targetId);
  const posts = slugs.length ? await db.select({ id: schema.posts.id, slug: schema.posts.slug, title: schema.posts.title, status: schema.posts.status }).from(schema.posts).where(inArray(schema.posts.slug, slugs)) : [];
  return ok({ reports: rows.map(({ r, reporter }) => ({ ...r, reporter, post: posts.find((p) => p.slug === r.targetId) ?? null })) });
});
