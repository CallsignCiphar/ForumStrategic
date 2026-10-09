import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { getTopic } from "@/lib/taxonomy";
import { audit } from "@/server/audit";
import { bad, body, conflict, forbidden, ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { loadSubmission, SUBMISSION_TYPES, viewSubmission } from "@/server/workflow";

type P = { id: string };
const Id = z.string().uuid();

export const GET = api<P>(async (req, { params }) => {
  const u = await requireUser(req);
  const s = await loadSubmission(Id.parse(params.id));
  return ok({ submission: await viewSubmission(u, s) });
});

const Patch = z.object({
  type: z.enum(SUBMISSION_TYPES).optional(),
  title: z.string().trim().min(8).max(220).optional(),
  abstract: z.string().trim().max(2500).refine((text) => text.split(/\s+/).filter(Boolean).length <= 250, "The abstract must be 250 words or fewer.").optional(),
  areaTopic: z.string().trim().max(40).optional(),
  areaSub: z.string().trim().max(40).nullable().optional(),
  keywords: z.array(z.string().trim().min(2).max(40)).max(8).optional(),
  body: z.string().max(120_000).optional(),
  coverNote: z.string().trim().max(3000).optional(),
});

/** Authors edit drafts in place; during revisions each save of the body creates a new version. */
export const PATCH = api<P>(async (req, { params }) => {
  const u = await requireUser(req, "submission.own");
  const s = await loadSubmission(Id.parse(params.id));
  if (s.authorId !== u.id) throw forbidden();
  if (s.status !== "draft" && s.status !== "revisions_requested") throw conflict("This submission can’t be edited right now.");
  const { body: text, coverNote, ...meta } = await body(req, Patch);
  if (meta.areaTopic && !getTopic(meta.areaTopic)) throw bad("Choose a research area.", "areaTopic");
  let version = s.currentVersion;
  if (text !== undefined) {
    const [latest] = await db.select().from(schema.submissionVersions).where(eq(schema.submissionVersions.submissionId, s.id)).orderBy(desc(schema.submissionVersions.version)).limit(1);
    // Versions sent to editors are frozen; the first save after revisions are requested starts a new version.
    const frozen = s.status === "revisions_requested" && latest.createdAt < (await lastEvent(s.id, "revisions_requested"));
    if (!frozen) {
      await db.update(schema.submissionVersions).set({ body: text, coverNote }).where(eq(schema.submissionVersions.id, latest.id));
      version = latest.version;
    } else {
      version = latest.version + 1;
      await db.insert(schema.submissionVersions).values({ submissionId: s.id, version, body: text, coverNote });
    }
  }
  await db.update(schema.submissions).set({ ...meta, currentVersion: version, updatedAt: new Date() }).where(eq(schema.submissions.id, s.id));
  await audit(req, u, "submission.edited", { type: "submission", id: s.id }, undefined, { version });
  return ok({ ok: true, version });
});

async function lastEvent(submissionId: string, kind: string) {
  const [e] = await db.select({ at: schema.submissionEvents.createdAt }).from(schema.submissionEvents)
    .where(and(eq(schema.submissionEvents.submissionId, submissionId), eq(schema.submissionEvents.kind, kind))).orderBy(desc(schema.submissionEvents.createdAt)).limit(1);
  return e?.at ?? new Date(0);
}
