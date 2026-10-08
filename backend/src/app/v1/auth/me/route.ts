import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { ok } from "@/server/http";
import { api } from "@/server/route";
import { getUser, publicUser } from "@/server/session";

/** Current user, or { user: null }. Never errors for signed-out visitors. */
export const GET = api(async (req) => {
  const u = await getUser(req);
  if (!u) return ok({ user: null });
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, u.id)).limit(1);
  return ok({ user: { ...publicUser(u), mfaPending: u.mfaEnabled && !u.mfaPassed }, profile: profile ?? null });
});
