import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { newTotpSecret, totpUri } from "@/server/accounts";
import { encrypt } from "@/server/crypto";
import { conflict, ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

/** Starts 2FA enrolment: stores an encrypted secret (inactive until confirmed) and returns the otpauth URI. */
export const POST = api(async (req) => {
  const u = await requireUser(req);
  if (u.mfaEnabled) throw conflict("Two-factor authentication is already on.");
  const secret = newTotpSecret();
  await db.update(schema.users).set({ mfaSecret: encrypt(secret) }).where(eq(schema.users.id, u.id));
  return ok({ secret, uri: totpUri(u.email, secret) });
});
