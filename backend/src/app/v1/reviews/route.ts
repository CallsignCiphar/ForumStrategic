import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

/** A reviewer's invitations and reviews. Author identity is never included. */
export const GET = api(async (req) => {
  const u = await requireUser(req, "review.perform");
  const rows = await db.select({ r: schema.reviewAssignments, s: { id: schema.submissions.id, code: schema.submissions.code, title: schema.submissions.title, type: schema.submissions.type, abstract: schema.submissions.abstract, areaTopic: schema.submissions.areaTopic, status: schema.submissions.status } })
    .from(schema.reviewAssignments).innerJoin(schema.submissions, eq(schema.submissions.id, schema.reviewAssignments.submissionId))
    .where(eq(schema.reviewAssignments.reviewerId, u.id)).orderBy(desc(schema.reviewAssignments.createdAt));
  return ok({ reviews: rows.map(({ r, s }) => ({ ...r, submission: s })) });
});
