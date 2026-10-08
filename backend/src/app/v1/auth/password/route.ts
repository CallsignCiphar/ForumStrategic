import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { audit } from "@/server/audit";
import { bad, body, ok } from "@/server/http";
import { hashPassword, passwordProblem, verifyPassword } from "@/server/password";
import { limit } from "@/server/rate-limit";
import { api } from "@/server/route";
import { requireUser, revokeAllSessions } from "@/server/session";

/** Change password; signs out every other device. */
export const POST = api(async (req) => {
  const me = await requireUser(req);
  await limit(`pwchange:${me.id}`, 5, 3600);
  const { current, next } = await body(req, z.object({ current: z.string().max(128), next: z.string().max(128) }));
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, me.id)).limit(1);
  if (!(await verifyPassword(u.passwordHash, current))) throw bad("Your current password is incorrect.", "current");
  const problem = passwordProblem(next, u.email, u.name);
  if (problem) throw bad(problem, "next");
  await db.update(schema.users).set({ passwordHash: await hashPassword(next), passwordChangedAt: new Date() }).where(eq(schema.users.id, u.id));
  await revokeAllSessions(u.id, me.sessionId);
  await audit(req, { id: u.id, email: u.email }, "auth.password_changed", { type: "user", id: u.id });
  return ok({ ok: true });
});
