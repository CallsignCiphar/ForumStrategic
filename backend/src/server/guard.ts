import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { forbidden, notFound } from "./http";
import { type Role } from "./permissions";
import { accessFor } from "./access";
import type { AuthUser } from "./session";

/** Load a target account and make sure the actor outranks it (no acting on peers, superiors or yourself). */
export async function targetUser(actor: AuthUser, id: string, allowSelf = false, executor: Pick<typeof db,"select"> = db) {
  const [u] = await executor.select().from(schema.users).where(eq(schema.users.id, id)).limit(1);
  if (!u) throw notFound("User not found.");
  const roles = ["reader", ...(await executor.select({ role: schema.userRoles.role }).from(schema.userRoles).where(eq(schema.userRoles.userId, id))).map((r) => r.role)] as Role[];
  if (!allowSelf && u.id === actor.id) throw forbidden("You can’t do this to your own account.");
  const access = await accessFor(id, roles, executor);
  if (u.id !== actor.id && access.rank >= actor.rank) throw forbidden("You can only manage accounts ranked below yours.");
  return { user: u, roles };
}
