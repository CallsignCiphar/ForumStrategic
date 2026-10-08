import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { consumeToken } from "@/server/accounts";
import { audit } from "@/server/audit";
import { bad, body, clientIp, ok } from "@/server/http";
import { hashPassword, passwordProblem } from "@/server/password";
import { limit } from "@/server/rate-limit";
import { api } from "@/server/route";
import { revokeAllSessions } from "@/server/session";

export const POST = api(async (req) => {
  await limit(`reset:ip:${clientIp(req)}`, 10, 3600);
  const { token, password } = await body(req, z.object({ token: z.string().max(100), password: z.string().max(128) }));
  const userId = await consumeToken(token, "reset_password");
  if (!userId) throw bad("This reset link is invalid or has expired. Request a new one.");
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  const problem = passwordProblem(password, u.email, u.name);
  if (problem) throw bad(problem, "password");
  await db.update(schema.users).set({ passwordHash: await hashPassword(password), passwordChangedAt: new Date(), failedLogins: 0, lockedUntil: null, emailVerifiedAt: u.emailVerifiedAt ?? new Date() }).where(eq(schema.users.id, u.id));
  await revokeAllSessions(u.id);
  await audit(req, { id: u.id, email: u.email }, "auth.password_reset", { type: "user", id: u.id });
  return ok({ ok: true });
});
