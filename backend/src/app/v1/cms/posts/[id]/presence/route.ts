import { readablePost } from "@/server/post-access";
import { and, eq, gt, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

type P = { id: string };
/** A heartbeat older than this means the editor has left (closed the tab, lost connection). */
const PRESENCE_TTL_MS = 45_000;

/** Heartbeat: "I have this article open". Returns when I arrived and everyone else who has it open right now. */
export const POST = api<P>(async (req, { params }) => {
  const u = await requireUser(req, "cms.access");
  const postId = z.string().uuid().parse(params.id);
  await readablePost(u,postId);
  const pp = schema.postPresence;
  // A heartbeat after a gap counts as a fresh arrival (so someone who left and came back queues behind current editors).
  const [me] = await db.insert(pp).values({ postId, userId: u.id })
    .onConflictDoUpdate({ target: [pp.postId, pp.userId], set: { since: sql`CASE WHEN ${pp.lastSeen} < now() - interval '45 seconds' THEN now() ELSE ${pp.since} END`, lastSeen: sql`now()` } })
    .returning({ since: pp.since });
  const others = await db.select({ userId: pp.userId, name: schema.users.name, since: pp.since })
    .from(pp).innerJoin(schema.users, eq(schema.users.id, pp.userId))
    .where(and(eq(pp.postId, postId), ne(pp.userId, u.id), gt(pp.lastSeen, new Date(Date.now() - PRESENCE_TTL_MS))))
    .orderBy(pp.since);
  return ok({ since: me.since, others });
});

/** Leaving the article (sent on page close). */
export const DELETE = api<P>(async (req, { params }) => {
  const u = await requireUser(req, "cms.access");
  await db.delete(schema.postPresence).where(and(eq(schema.postPresence.postId, z.string().uuid().parse(params.id)), eq(schema.postPresence.userId, u.id)));
  return ok({ ok: true });
});
