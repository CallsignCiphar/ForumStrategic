import { and, eq, isNull, lt, or } from "drizzle-orm";
import { verify } from "otplib";
import { db, schema } from "@/db/client";
import { decrypt } from "./crypto";

/** Atomically consumes one authenticator time step. Recovery codes are deliberately excluded. */
export async function verifyFreshTotp(userId: string, encryptedSecret: string, code: string, executor: Pick<typeof db, "update"> = db) {
  if (!/^\d{6}$/.test(code)) return false;
  let result;
  try { result = await verify({ secret: decrypt(encryptedSecret), token: code, epochTolerance: 30 }); }
  catch { return false; }
  if (!result.valid || !("timeStep" in result)) return false;
  const [claimed] = await executor.update(schema.users).set({ mfaLastTimeStep: result.timeStep }).where(and(
    eq(schema.users.id, userId), eq(schema.users.mfaSecret, encryptedSecret),
    or(isNull(schema.users.mfaLastTimeStep), lt(schema.users.mfaLastTimeStep, result.timeStep)),
  )).returning({ id: schema.users.id });
  return !!claimed;
}
