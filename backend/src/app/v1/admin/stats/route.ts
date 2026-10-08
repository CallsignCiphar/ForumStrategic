import { sql } from "drizzle-orm";
import { db } from "@/db/client";
import { ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

/** Counts for the staff dashboard. */
export const GET = api(async (req) => {
  await requireUser(req, "stats.view");
  const one = async (q: ReturnType<typeof sql>) => Number((await db.execute<{ n: string }>(q)).rows[0]?.n ?? 0);
  const [users, newUsers, pendingApps, openReports, hidden, awaiting, inReview, submitted, published] = await Promise.all([
    one(sql`select count(*) n from users`),
    one(sql`select count(*) n from users where created_at > now() - interval '7 days'`),
    one(sql`select count(*) n from applications where status = 'pending'`),
    one(sql`select count(*) n from reports where status = 'open'`),
    one(sql`select count(*) n from posts where status = 'under_review'`),
    one(sql`select count(*) n from submissions where status = 'awaiting_approval'`),
    one(sql`select count(*) n from submissions where status in ('in_review')`),
    one(sql`select count(*) n from submissions where status in ('submitted','desk_review')`),
    one(sql`select count(*) n from posts where status = 'published'`),
  ]);
  return ok({ users, newUsers, pendingApps, openReports, hidden, awaiting, inReview, submitted, published });
});
