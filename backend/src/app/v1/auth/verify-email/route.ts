import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { consumeToken, sendVerification } from "@/server/accounts";
import { audit } from "@/server/audit";
import { bad, body, ok } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

/** POST { token } confirms an address. POST {} while signed in re-sends the link. */
export const POST = api(async (req) => {
  const { token } = await body(req, z.object({ token: z.string().max(100).optional() }));
  if (!token) {
    const u = await requireUser(req);
    await limit(`verify:resend:${u.id}`, 3, 3600);
    if (!u.emailVerified) await sendVerification(u.id, u.email, u.name);
    return ok({ ok: true });
  }
  const userId = await consumeToken(token, "verify_email");
  if (!userId) throw bad("This link is invalid or has expired. Request a new one from your account.");
  const [u] = await db.update(schema.users).set({ emailVerifiedAt: new Date() }).where(eq(schema.users.id, userId)).returning();
  await audit(req, { id: u.id, email: u.email }, "auth.email_verified", { type: "user", id: u.id });
  return ok({ ok: true });
});
