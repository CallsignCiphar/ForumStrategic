import { and, desc, eq, ilike, inArray, or, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { getTopic } from "@/lib/taxonomy";
import { audit } from "@/server/audit";
import { bad, body, forbidden, ok } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { SUBMISSION_TYPES } from "@/server/workflow";

const Draft = z.object({
  type: z.enum(SUBMISSION_TYPES),
  title: z.string().trim().min(8, "Give your submission a title (8+ characters).").max(220),
  abstract: z.string().trim().max(2500).refine((text) => text.split(/\s+/).filter(Boolean).length <= 250, "The abstract must be 250 words or fewer.").default(""),
  areaTopic: z.string().trim().max(40),
  areaSub: z.string().trim().max(40).nullable().optional(),
  keywords: z.array(z.string().trim().min(2).max(40)).max(8).default([]),
  callSlug: z.string().trim().max(80).nullable().optional(),
  body: z.string().max(120_000).default(""),
  coverNote: z.string().trim().max(3000).optional(),
});

/**
 * GET /v1/submissions — authors see their own; staff (pipeline.view) see all with ?scope=all.
 * POST /v1/submissions — create a draft.
 */
export const GET = api(async (req) => {
  const u = await requireUser(req);
  const sp = new URL(req.url).searchParams;
  const conds: SQL[] = [];
  if (sp.get("scope") === "all" && u.permissions.has("pipeline.view")) {
    const st = sp.get("status");
    if (st) conds.push(inArray(schema.submissions.status, st.split(",") as (typeof schema.submissions.$inferSelect.status)[]));
    else conds.push(inArray(schema.submissions.status, ["submitted", "desk_review", "in_review", "revisions_requested", "awaiting_approval", "approved"]));
    const q = sp.get("q")?.trim();
    if (q) conds.push(or(ilike(schema.submissions.title, `%${q}%`), ilike(schema.submissions.code, `%${q}%`))!);
  } else {
    conds.push(eq(schema.submissions.authorId, u.id));
  }
  const rows = await db.select({ s: schema.submissions, author: schema.users.name })
    .from(schema.submissions).innerJoin(schema.users, eq(schema.users.id, schema.submissions.authorId))
    .where(and(...conds)).orderBy(desc(schema.submissions.updatedAt)).limit(200);
  const ids = rows.map((r) => r.s.id);
  const reviews = ids.length ? await db.select({ sid: schema.reviewAssignments.submissionId, status: schema.reviewAssignments.status }).from(schema.reviewAssignments).where(inArray(schema.reviewAssignments.submissionId, ids)) : [];
  return ok({
    submissions: rows.map(({ s, author }) => ({
      id: s.id, code: s.code, type: s.type, title: s.title, status: s.status, areaTopic: s.areaTopic, areaSub: s.areaSub,
      currentVersion: s.currentVersion, submittedAt: s.submittedAt, updatedAt: s.updatedAt, editorId: s.editorId,
      author: s.authorId === u.id || u.permissions.has("pipeline.view") ? author : null,
      reviews: { total: reviews.filter((r) => r.sid === s.id && r.status !== "cancelled" && r.status !== "declined").length, done: reviews.filter((r) => r.sid === s.id && r.status === "submitted").length },
    })),
  });
});

export const POST = api(async (req) => {
  const u = await requireUser(req, "submission.create");
  if (!u.emailVerified) throw forbidden("Confirm your email address before submitting — check your inbox or resend the link from Account.");
  await limit(`submission:create:${u.id}`, 20, 86400);
  const d = await body(req, Draft);
  if (!getTopic(d.areaTopic)) throw bad("Choose a research area.", "areaTopic");
  const s = await db.transaction(async (tx) => {
    const [s] = await tx.insert(schema.submissions).values({
      authorId: u.id, type: d.type, title: d.title, abstract: d.abstract, areaTopic: d.areaTopic, areaSub: d.areaSub ?? null,
      keywords: d.keywords, callSlug: d.callSlug ?? null, code: undefined as unknown as string,
    }).returning();
    await tx.insert(schema.submissionVersions).values({ submissionId: s.id, version: 1, body: d.body, coverNote: d.coverNote });
    await tx.insert(schema.submissionEvents).values({ submissionId: s.id, actorId: u.id, kind: "created" });
    return s;
  });
  await audit(req, u, "submission.created", { type: "submission", id: s.id }, undefined, { code: s.code, title: s.title });
  return ok({ submission: { id: s.id, code: s.code } }, { status: 201 });
});
