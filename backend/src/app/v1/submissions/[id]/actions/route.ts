import {LegalVersions} from '@/server/legal-versions';
import { z } from "zod";
import { body, ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { contentFamily } from "@/server/submission-access";
import { act, loadSubmission } from "@/server/workflow";

const Input = z.object({
  legalVersions:LegalVersions.optional(),
  coauthorState:z.string().length(64).optional(),removeUnaccepted:z.boolean().optional(),
  action: z.enum(["submit", "withdraw", "resubmit", "claim", "desk_reject", "send_to_review", "request_revisions", "recommend", "approve", "return_to_editor", "reject", "publish", "schedule","return_formatting","request_minor_edits","desk_publish"]),
  note: z.string().trim().max(5000).optional(),
  /** Author declaration + Contributor Agreement; required for "submit". */
  declaration: z.boolean().optional(),
  scheduledAt: z.iso.datetime({offset:true}).optional(),
  screening:z.record(z.string(),z.boolean()).optional(),
  /** Public byline for a desk publication. Defaults to PSF. */
  byline:z.string().trim().max(120).optional(),
  editRevision: z.number().int().positive().optional(),
});

export const POST = api<{ id: string }>(async (req, { params }) => {
  const u = await requireUser(req);
  const s = await loadSubmission(z.string().uuid().parse(params.id));
  const { action, note, legalVersions, declaration, editRevision, scheduledAt,screening,coauthorState,removeUnaccepted,byline } = await body(req, Input);
  const after = await act(req, u, s, action, note, { legalVersions, declaration, editRevision, scheduledAt,screening,coauthorState,removeUnaccepted,byline });
  // Once an article or report is live, the caller gets its address so the social image can be offered straight away.
  let publication: { slug: string; kind: "article" | "report" } | undefined;
  if (after?.status === "published" && after.publishedPostId && contentFamily(after.type) !== "research") {
    const [post] = await db.select({ slug: schema.posts.slug }).from(schema.posts).where(eq(schema.posts.id, after.publishedPostId));
    if (post) publication = { slug: post.slug, kind: contentFamily(after.type) === "reports" ? "report" : "article" };
  }
  return ok({ status: action === "schedule" || action === "desk_publish" && scheduledAt ? "scheduled" : after?.status, ...(publication ? { publication } : {}) });
});
