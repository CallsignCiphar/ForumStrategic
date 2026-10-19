import { accountIsAvailable } from "./account-state";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { unauthorized } from "./http";
import type { AuthUser } from "./session";

export type AccountTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
/** Recheck session and account after acquiring the account lock, before a security mutation. */
export async function lockAccount(tx: AccountTransaction, actor: AuthUser) {
  const [user] = await tx.select().from(schema.users).where(eq(schema.users.id, actor.id)).for("update");
  const [session] = await tx.select().from(schema.sessions).where(eq(schema.sessions.id, actor.sessionId)).for("update");
  const now = new Date();
  if (!user || !accountIsAvailable(user) || !session || session.userId !== user.id || session.revokedAt || session.expiresAt <= now || session.idleExpiresAt <= now || user.mfaEnabled && !session.mfaPassed) {
    throw unauthorized("Your session has changed. Sign in again.");
  }
  return user;
}
