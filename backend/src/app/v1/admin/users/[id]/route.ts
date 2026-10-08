import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { audit } from "@/server/audit";
import { conflict, notFound, ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { targetUser } from "@/server/guard";
import type { Role } from "@/server/permissions";

type P = { id: string };

/** Full account view for staff: roles, profile, sessions, submissions and recent audit trail. */
export const GET = api<P>(async (req, { params }) => {
  await requireUser(req, "users.view");
  const id = z.string().uuid().parse(params.id);
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, id)).limit(1);
  if (!u) throw notFound();
  const roles = ["reader", ...(await db.select().from(schema.userRoles).where(eq(schema.userRoles.userId, id))).map((r) => r.role)] as Role[];
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, id));
  const sessions = await db.select({ id: schema.sessions.id, createdAt: schema.sessions.createdAt, lastSeenAt: schema.sessions.lastSeenAt, ip: schema.sessions.ip, userAgent: schema.sessions.userAgent })
    .from(schema.sessions).where(and(eq(schema.sessions.userId, id), isNull(schema.sessions.revokedAt), gt(schema.sessions.expiresAt, new Date())));
  const subs = await db.select({ id: schema.submissions.id, code: schema.submissions.code, title: schema.submissions.title, status: schema.submissions.status }).from(schema.submissions).where(eq(schema.submissions.authorId, id)).orderBy(desc(schema.submissions.updatedAt)).limit(50);
  const history = await db.select().from(schema.auditLog).where(or(eq(schema.auditLog.actorId, id), and(eq(schema.auditLog.targetType, "user"), eq(schema.auditLog.targetId, id)))).orderBy(desc(schema.auditLog.createdAt)).limit(50);
  const { passwordHash: _p, mfaSecret: _m, ...safe } = u;
  return ok({ user: { ...safe, roles }, profile: profile ?? null, sessions, submissions: subs, history });
});

/** Delete an account (super admin). Authors of submissions are anonymised instead, to keep the editorial record. */
export const DELETE = api<P>(async (req, { params }) => {
  const actor = await requireUser(req, "users.delete");
  const { user } = await targetUser(actor, z.string().uuid().parse(params.id));
  const [hasSubs] = await db.select({ id: schema.submissions.id }).from(schema.submissions).where(eq(schema.submissions.authorId, user.id)).limit(1);
  // Personal data with no editorial-record value goes in every case (Privacy Policy → Your choices and rights).
  await db.delete(schema.savedItems).where(eq(schema.savedItems.userId, user.id));
  await db.delete(schema.applications).where(eq(schema.applications.userId, user.id));
  await db.delete(schema.authTokens).where(eq(schema.authTokens.userId, user.id));
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, user.id));
  await db.delete(schema.newsletterSubscribers).where(eq(schema.newsletterSubscribers.email, user.email));
  if (hasSubs) {
    await db.update(schema.users).set({ email: `deleted-${user.id}@deleted.invalid`, name: "Deleted user", status: "banned", passwordHash: "!", mfaSecret: null, mfaEnabled: false, statusReason: "Account deleted" }).where(eq(schema.users.id, user.id));
    await db.delete(schema.profiles).where(eq(schema.profiles.userId, user.id));
  } else {
    const res = await db.delete(schema.users).where(eq(schema.users.id, user.id)).returning({ id: schema.users.id });
    if (!res.length) throw conflict("Could not delete this account.");
  }
  await audit(req, actor, "user.deleted", { type: "user", id: user.id }, { email: user.email, name: user.name }, { anonymised: !!hasSubs });
  return ok({ ok: true, anonymised: !!hasSubs });
});
