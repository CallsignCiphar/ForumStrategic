import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { audit } from "@/server/audit";
import { body, forbidden, ok } from "@/server/http";
import { canGrant, ROLES, type Role } from "@/server/permissions";
import { api } from "@/server/route";
import { requireUser, revokeAllSessions } from "@/server/session";
import { targetUser } from "@/server/guard";

/** Grant or remove a role. Admins manage up to moderator; super admins manage admins. Role changes sign the user out everywhere. */
export const POST = api<{ id: string }>(async (req, { params }) => {
  const actor = await requireUser(req, "users.roles");
  const { role, grant } = await body(req, z.object({ role: z.enum(ROLES).exclude(["reader"]), grant: z.boolean() }));
  if (!canGrant(actor.roles, role as Role)) throw forbidden(`You can’t ${grant ? "grant" : "remove"} the ${role.replace("_", " ")} role.`);
  const { user, roles } = await targetUser(actor, z.string().uuid().parse(params.id));
  if (grant) await db.insert(schema.userRoles).values({ userId: user.id, role, grantedBy: actor.id }).onConflictDoNothing();
  else await db.delete(schema.userRoles).where(and(eq(schema.userRoles.userId, user.id), eq(schema.userRoles.role, role)));
  await revokeAllSessions(user.id);
  await audit(req, actor, grant ? "user.role_granted" : "user.role_removed", { type: "user", id: user.id }, { roles }, { role });
  return ok({ ok: true });
});
