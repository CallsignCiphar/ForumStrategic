import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { totpValid } from "@/server/accounts";
import { audit } from "@/server/audit";
import { bad, body, ok } from "@/server/http";
import { verifyPassword } from "@/server/password";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

export const POST = api(async (req) => {
  const u = await requireUser(req);
  const { password, code } = await body(req, z.object({ password: z.string().max(128), code: z.string().trim() }));
  const [row] = await db.select().from(schema.users).where(eq(schema.users.id, u.id)).limit(1);
  if (!(await verifyPassword(row.passwordHash, password)) || !row.mfaSecret || !(await totpValid(row.mfaSecret, code))) throw bad("Password or code is incorrect.");
  await db.update(schema.users).set({ mfaEnabled: false, mfaSecret: null }).where(eq(schema.users.id, u.id));
  await audit(req, u, "auth.mfa_disabled", { type: "user", id: u.id });
  return ok({ ok: true });
});
