import { z } from "zod";
import { body, ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { act, loadSubmission } from "@/server/workflow";

const Input = z.object({
  action: z.enum(["submit", "withdraw", "resubmit", "claim", "desk_reject", "send_to_review", "request_revisions", "recommend", "approve", "return_to_editor", "reject", "publish"]),
  note: z.string().trim().max(5000).optional(),
  /** Author declaration + Contributor Agreement; required for "submit". */
  declaration: z.boolean().optional(),
});

export const POST = api<{ id: string }>(async (req, { params }) => {
  const u = await requireUser(req);
  const s = await loadSubmission(z.string().uuid().parse(params.id));
  const { action, note, declaration } = await body(req, Input);
  const after = await act(req, u, s, action, note, { declaration });
  return ok({ status: after?.status });
});
