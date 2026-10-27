import { inArray, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { signValue } from "./crypto";
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
/** Alias rules apply only to consumer Gmail; dots/plus may identify different people elsewhere. */
export function normalizedEmail(email: string) {
  const clean = email.trim().toLowerCase(), at = clean.lastIndexOf("@");
  const local = clean.slice(0, at), domain = clean.slice(at + 1);
  return domain === "gmail.com" || domain === "googlemail.com"
    ? local.split("+")[0].replaceAll(".", "") + "@gmail.com" : clean;
}
/** Retain the original key format so pre-existing restrictions continue to work. */
export const emailBlockKey = (email: string) => signValue("blocked-email", email.toLowerCase().trim());
export const emailBlockKeys = (email: string) => [...new Set([emailBlockKey(email), emailBlockKey(normalizedEmail(email))])];
export const authorEmailKey = (email: string) => emailBlockKey(normalizedEmail(email));
export async function lockEmail(tx: Tx, email: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"signup:" + normalizedEmail(email)}))`);
}
export async function emailIsBlocked(tx: Pick<typeof db, "select">, email: string) {
  const [row] = await tx.select({ hash: schema.blockedEmails.emailHash }).from(schema.blockedEmails).where(inArray(schema.blockedEmails.emailHash, emailBlockKeys(email))).limit(1);
  return !!row;
}
export async function blockEmail(tx: Tx, email: string, reason: string, actorId: string) {
  await lockEmail(tx, email);
  await tx.insert(schema.blockedEmails).values(emailBlockKeys(email).map(emailHash => ({ emailHash, reason, blockedBy: actorId }))).onConflictDoNothing();
}
