import {accountIsAvailable} from "@/server/account-state";
import {audit} from "@/server/audit";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { signValue } from "@/server/crypto";
import { sendReset } from "@/server/accounts";
import { body, clientIp, ok } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { validateChallenge } from "@/server/signup-security";
import { api } from "@/server/route";

/** Always answers the same way so it can’t be used to discover which emails have accounts. */
export const POST = api(async (req) => {
  await limit(`forgot:ip:${clientIp(req)}`, 5, 3600);
  const {email,challengeToken}=await body(req,z.object({email:z.string().trim().toLowerCase().max(254),challengeToken:z.string().max(2048).optional()}));
  await validateChallenge(challengeToken,"forgot-password");
  await limit(`forgot:email:${signValue("forgot-email", email)}`, 3, 3600);
  const [u] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (u && accountIsAvailable(u) && u.passwordHash.startsWith("$argon2")) await sendReset(u.id, u.email);
  await audit(req,null,"auth.password_reset_requested");
  return ok({ ok: true, message: "If an account exists for that email, we’ve sent a reset link." });
});
