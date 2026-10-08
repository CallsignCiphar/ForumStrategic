import { and, eq, inArray, ne } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

/** Reviewer pool for editors: expertise and current load. */
export const GET = api(async (req) => {
  await requireUser(req, "pipeline.assign");
  const rows = await db.select({ id: schema.users.id, name: schema.users.name, email: schema.users.email, title: schema.profiles.title, affiliation: schema.profiles.affiliation, expertise: schema.profiles.expertise })
    .from(schema.userRoles).innerJoin(schema.users, eq(schema.users.id, schema.userRoles.userId)).leftJoin(schema.profiles, eq(schema.profiles.userId, schema.users.id))
    .where(and(eq(schema.userRoles.role, "reviewer"), eq(schema.users.status, "active")));
  const ids = rows.map((r) => r.id);
  const load = ids.length ? await db.select({ id: schema.reviewAssignments.reviewerId }).from(schema.reviewAssignments).where(and(inArray(schema.reviewAssignments.reviewerId, ids), inArray(schema.reviewAssignments.status, ["invited", "accepted"]), ne(schema.reviewAssignments.status, "cancelled"))) : [];
  return ok({ reviewers: rows.map((r) => ({ ...r, active: load.filter((l) => l.id === r.id).length })) });
});
