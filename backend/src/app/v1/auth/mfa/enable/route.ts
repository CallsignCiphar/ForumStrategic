import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { totpValid } from "@/server/accounts";
import { audit } from "@/server/audit";
import { bad, body, ok } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

export const POST = api(async (req) => {
  const u = await requireUser(req);
  await limit(`mfa:enable:${u.id}`, 8, 900);
  const { code } = await body(req, z.object({ code: z.string().trim() }));
  const [row] = await db.select().from(schema.users).where(eq(schema.users.id, u.id)).limit(1);
  if (!row.mfaSecret || !(await totpValid(row.mfaSecret, code))) throw bad("That code didn’t work. Try the current code from your app.", "code");
  await db.update(schema.users).set({ mfaEnabled: true }).where(eq(schema.users.id, u.id));
  await db.update(schema.sessions).set({ mfaPassed: true }).where(eq(schema.sessions.id, u.sessionId));
  await audit(req, u, "auth.mfa_enabled", { type: "user", id: u.id });
  return ok({ ok: true });
});
