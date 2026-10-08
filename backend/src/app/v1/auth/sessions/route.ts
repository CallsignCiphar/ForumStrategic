import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { audit } from "@/server/audit";
import { body, ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser, revokeAllSessions } from "@/server/session";

/** Devices signed in to this account. */
export const GET = api(async (req) => {
  const u = await requireUser(req);
  const rows = await db.select({ id: schema.sessions.id, createdAt: schema.sessions.createdAt, lastSeenAt: schema.sessions.lastSeenAt, ip: schema.sessions.ip, userAgent: schema.sessions.userAgent })
    .from(schema.sessions).where(and(eq(schema.sessions.userId, u.id), isNull(schema.sessions.revokedAt), gt(schema.sessions.expiresAt, new Date()))).orderBy(desc(schema.sessions.lastSeenAt));
  return ok({ sessions: rows.map((r) => ({ ...r, current: r.id === u.sessionId })) });
});

/** POST { id } signs out one device; { all: true } signs out all others. */
export const POST = api(async (req) => {
  const u = await requireUser(req);
  const { id, all } = await body(req, z.object({ id: z.string().uuid().optional(), all: z.boolean().optional() }));
  if (all) await revokeAllSessions(u.id, u.sessionId);
  else if (id) await db.update(schema.sessions).set({ revokedAt: new Date() }).where(and(eq(schema.sessions.id, id), eq(schema.sessions.userId, u.id)));
  await audit(req, u, "auth.sessions_revoked", { type: "user", id: u.id }, undefined, { id, all });
  return ok({ ok: true });
});
