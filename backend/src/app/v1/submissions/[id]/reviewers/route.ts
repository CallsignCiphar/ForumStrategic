import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { audit } from "@/server/audit";
import { bad, body, conflict, ok } from "@/server/http";
import { queueEmail } from "@/server/mail";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { loadSubmission } from "@/server/workflow";

const Input = z.object({
  reviewerId: z.string().uuid(),
  dueInDays: z.number().int().min(7).max(60).default(21),
  cancel: z.boolean().optional(),
});

/** Editors invite (or cancel) reviewers. The author can never be a reviewer of their own work. */
export const POST = api<{ id: string }>(async (req, { params }) => {
  const u = await requireUser(req, "pipeline.assign");
  const s = await loadSubmission(z.string().uuid().parse(params.id));
  const { reviewerId, dueInDays, cancel } = await body(req, Input);
  if (cancel) {
    await db.update(schema.reviewAssignments).set({ status: "cancelled" }).where(and(eq(schema.reviewAssignments.submissionId, s.id), eq(schema.reviewAssignments.reviewerId, reviewerId), eq(schema.reviewAssignments.version, s.currentVersion)));
    await audit(req, u, "submission.reviewer_cancelled", { type: "submission", id: s.id }, undefined, { reviewerId });
    return ok({ ok: true });
  }
  if (!["submitted", "desk_review", "in_review"].includes(s.status)) throw conflict("Reviewers can only be invited while the submission is with the editors.");
  if (reviewerId === s.authorId) throw bad("Authors can’t review their own submission.");
  const [r] = await db.select({ u: schema.users }).from(schema.userRoles).innerJoin(schema.users, eq(schema.users.id, schema.userRoles.userId))
    .where(and(eq(schema.userRoles.userId, reviewerId), eq(schema.userRoles.role, "reviewer"))).limit(1);
  if (!r || r.u.status !== "active") throw bad("Choose an active reviewer from the pool.");
  const dueAt = new Date(Date.now() + dueInDays * 86_400_000);
  const [row] = await db.insert(schema.reviewAssignments).values({ submissionId: s.id, reviewerId, version: s.currentVersion, invitedBy: u.id, dueAt })
    .onConflictDoUpdate({ target: [schema.reviewAssignments.submissionId, schema.reviewAssignments.reviewerId, schema.reviewAssignments.version], set: { status: "invited", dueAt, invitedBy: u.id } })
    .returning();
  await db.insert(schema.submissionEvents).values({ submissionId: s.id, actorId: u.id, kind: "reviewer_invited", visibleToAuthor: false });
  await queueEmail(r.u.email, "review_invite", `Review invitation: ${s.title}`,
    `Hello ${r.u.name},\n\nThe PSF editors would value your review of a ${s.type.toLowerCase()} in your area of expertise.\nPlease reply by ${dueAt.toDateString()}.\n\nAccept or decline in the Studio: ${(process.env.STUDIO_URL || "").replace(/\/$/, "")}/reviewer`);
  await audit(req, u, "submission.reviewer_invited", { type: "submission", id: s.id }, undefined, { reviewerId });
  return ok({ assignment: row }, { status: 201 });
});
