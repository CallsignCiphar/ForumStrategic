import { and, eq, isNotNull, lt, or } from "drizzle-orm";
import { db, schema } from "@/db/client";

const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000);

/**
 * Daily retention job. The periods here are the ones promised in the privacy policy
 * (frontend/src/lib/policies.ts → "How long we keep data"); change both together.
 */
export async function runRetention() {
  const s = schema;
  const sessions = await db.delete(s.sessions).where(or(lt(s.sessions.expiresAt, daysAgo(30)), lt(s.sessions.idleExpiresAt, daysAgo(30)), and(isNotNull(s.sessions.revokedAt), lt(s.sessions.revokedAt, daysAgo(30))))).returning({ id: s.sessions.id });
  const tokens = await db.delete(s.authTokens).where(lt(s.authTokens.expiresAt, daysAgo(7))).returning({ id: s.authTokens.id });
  const limits = await db.delete(s.rateLimits).where(lt(s.rateLimits.resetAt, daysAgo(1))).returning({ key: s.rateLimits.key });
  const mail = await db.delete(s.emailOutbox).where(lt(s.emailOutbox.createdAt, daysAgo(90))).returning({ id: s.emailOutbox.id });
  const unconfirmed = await db.delete(s.newsletterSubscribers).where(and(eq(s.newsletterSubscribers.status, "pending"), lt(s.newsletterSubscribers.createdAt, daysAgo(30)))).returning({ id: s.newsletterSubscribers.id });
  const presence = await db.delete(s.postPresence).where(lt(s.postPresence.lastSeen, daysAgo(1))).returning({ postId: s.postPresence.postId });
  return { presence: presence.length, sessions: sessions.length, tokens: tokens.length, rateLimits: limits.length, emails: mail.length, unconfirmedSubscribers: unconfirmed.length };
}
