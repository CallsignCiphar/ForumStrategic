import { z } from "zod";
import { audit } from "@/server/audit";
import { ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser, revokeAllSessions } from "@/server/session";
import { targetUser } from "@/server/guard";

/** Force sign-out on every device (e.g. suspected compromise). */
export const POST = api<{ id: string }>(async (req, { params }) => {
  const actor = await requireUser(req, "users.sessions");
  const { user } = await targetUser(actor, z.string().uuid().parse(params.id));
  await revokeAllSessions(user.id);
  await audit(req, actor, "user.sessions_revoked", { type: "user", id: user.id });
  return ok({ ok: true });
});
