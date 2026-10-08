import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { forbidden, notFound } from "./http";
import { type Role, topRank } from "./permissions";
import type { AuthUser } from "./session";

/** Load a target account and make sure the actor outranks it (no acting on peers, superiors or yourself). */
export async function targetUser(actor: AuthUser, id: string, allowSelf = false) {
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, id)).limit(1);
  if (!u) throw notFound("User not found.");
  const roles = ["reader", ...(await db.select({ role: schema.userRoles.role }).from(schema.userRoles).where(eq(schema.userRoles.userId, id))).map((r) => r.role)] as Role[];
  if (!allowSelf && u.id === actor.id) throw forbidden("You can’t do this to your own account.");
  if (u.id !== actor.id && topRank(roles) >= topRank(actor.roles)) throw forbidden("You can only manage accounts ranked below yours.");
  return { user: u, roles };
}
