import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { newTotpSecret, totpUri } from "@/server/accounts";
import { encrypt } from "@/server/crypto";
import { lockAccount } from "@/server/account-security";
import { conflict, ok } from "@/server/http";
import { api } from "@/server/route";
import { limit } from "@/server/rate-limit";
import { requireUser } from "@/server/session";

/** Starts 2FA enrolment: stores an encrypted secret (inactive until confirmed) and returns the otpauth URI. */
export const POST = api(async (req) => {
  const u = await requireUser(req);
  if (u.mfaEnabled) throw conflict("Two-factor authentication is already on.");
  await limit("mfa:setup:"+u.id,8,900);
  const secret = newTotpSecret();
  await db.transaction(async tx=>{const user=await lockAccount(tx,u);if(user.mfaEnabled)throw conflict("Two-factor authentication is already on.");await tx.update(schema.users).set({mfaSecret:encrypt(secret),mfaLastTimeStep:null}).where(eq(schema.users.id,u.id));});
  return ok({ secret, uri: totpUri(u.email, secret) });
});
