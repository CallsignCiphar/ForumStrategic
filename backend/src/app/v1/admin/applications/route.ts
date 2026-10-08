import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

export const GET = api(async (req) => {
  await requireUser(req, "applications.review");
  const status = new URL(req.url).searchParams.get("status") ?? "pending";
  const rows = await db.select({ a: schema.applications, name: schema.users.name, email: schema.users.email, affiliation: schema.profiles.affiliation, title: schema.profiles.title })
    .from(schema.applications).innerJoin(schema.users, eq(schema.users.id, schema.applications.userId)).leftJoin(schema.profiles, eq(schema.profiles.userId, schema.users.id))
    .where(eq(schema.applications.status, status as "pending" | "approved" | "rejected")).orderBy(desc(schema.applications.createdAt)).limit(200);
  return ok({ applications: rows.map((r) => ({ ...r.a, name: r.name, email: r.email, affiliation: r.affiliation, title: r.title })) });
});
