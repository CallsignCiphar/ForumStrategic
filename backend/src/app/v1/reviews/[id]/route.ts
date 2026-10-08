import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { audit } from "@/server/audit";
import { bad, body, conflict, notFound, ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

const Input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("accept") }),
  z.object({ action: z.literal("decline"), note: z.string().trim().max(1000).optional() }),
  z.object({
    action: z.literal("submit"),
    recommendation: z.enum(["accept", "minor_revisions", "major_revisions", "reject"]),
    /** Confidentiality, no AI uploads, no conflict of interest (Contributor Agreement → Peer review). */
    declaration: z.literal(true, { message: "Confirm the reviewer declaration before submitting." }),
    commentsToAuthor: z.string().trim().min(100, "Comments to the author should be at least 100 characters.").max(20_000),
    commentsToEditor: z.string().trim().max(5000).optional(),
  }),
]);

export const POST = api<{ id: string }>(async (req, { params }) => {
  const u = await requireUser(req, "review.perform");
  const id = z.string().uuid().parse(params.id);
  const [a] = await db.select().from(schema.reviewAssignments).where(and(eq(schema.reviewAssignments.id, id), eq(schema.reviewAssignments.reviewerId, u.id))).limit(1);
  if (!a) throw notFound("Review not found.");
  const input = await body(req, Input);
  const done = (kind: string, visible = false) => db.insert(schema.submissionEvents).values({ submissionId: a.submissionId, actorId: u.id, kind, visibleToAuthor: visible });
  if (input.action === "accept") {
    if (a.status !== "invited") throw conflict("This invitation has already been answered.");
    await db.update(schema.reviewAssignments).set({ status: "accepted" }).where(eq(schema.reviewAssignments.id, id));
    await done("review_accepted");
  } else if (input.action === "decline") {
    if (a.status !== "invited" && a.status !== "accepted") throw conflict("This review can no longer be declined.");
    await db.update(schema.reviewAssignments).set({ status: "declined", commentsToEditor: input.note ?? null }).where(eq(schema.reviewAssignments.id, id));
    await done("review_declined");
  } else {
    if (a.status !== "accepted") throw bad("Accept the invitation before submitting a review.");
    await db.update(schema.reviewAssignments).set({ status: "submitted", recommendation: input.recommendation, commentsToAuthor: input.commentsToAuthor, commentsToEditor: input.commentsToEditor ?? null, submittedAt: new Date(), declarationAcceptedAt: new Date() }).where(eq(schema.reviewAssignments.id, id));
    await done("review_submitted", true);
  }
  await audit(req, u, `review.${input.action}`, { type: "review", id });
  return ok({ ok: true });
});
