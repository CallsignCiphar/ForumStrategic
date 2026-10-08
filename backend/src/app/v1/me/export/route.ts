import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { audit } from "@/server/audit";
import { ok } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

/**
 * "Download my data" (Privacy Policy → Your choices and rights): everything PSF holds about the
 * signed-in user, as JSON. Other people's personal data is left out — reviewers stay anonymous to
 * authors, and editor-only notes on your submissions are not included.
 */
export const GET = api(async (req) => {
  const u = await requireUser(req);
  await limit(`export:user:${u.id}`, 5, 3600);
  const s = schema;
  const [user] = await db.select().from(s.users).where(eq(s.users.id, u.id));
  const { passwordHash: _p, mfaSecret: _m, failedLogins: _f, lockedUntil: _l, ...account } = user;
  const subs = await db.select().from(s.submissions).where(eq(s.submissions.authorId, u.id));
  const subIds = subs.map((x) => x.id);
  const [roles, profile, sessions, applications, versions, events, reviews, reports, saved, newsletter, actions] = await Promise.all([
    db.select({ role: s.userRoles.role, grantedAt: s.userRoles.grantedAt }).from(s.userRoles).where(eq(s.userRoles.userId, u.id)),
    db.select().from(s.profiles).where(eq(s.profiles.userId, u.id)),
    db.select({ createdAt: s.sessions.createdAt, lastSeenAt: s.sessions.lastSeenAt, expiresAt: s.sessions.expiresAt, revokedAt: s.sessions.revokedAt, ip: s.sessions.ip, userAgent: s.sessions.userAgent })
      .from(s.sessions).where(eq(s.sessions.userId, u.id)),
    db.select({ kind: s.applications.kind, statement: s.applications.statement, credentials: s.applications.credentials, links: s.applications.links, status: s.applications.status, decidedAt: s.applications.decidedAt, createdAt: s.applications.createdAt })
      .from(s.applications).where(eq(s.applications.userId, u.id)),
    subIds.length ? db.select().from(s.submissionVersions).where(inArray(s.submissionVersions.submissionId, subIds)) : [],
    subIds.length ? db.select({ submissionId: s.submissionEvents.submissionId, kind: s.submissionEvents.kind, note: s.submissionEvents.note, createdAt: s.submissionEvents.createdAt })
      .from(s.submissionEvents).where(and(inArray(s.submissionEvents.submissionId, subIds), eq(s.submissionEvents.visibleToAuthor, true))) : [],
    db.select({ submissionId: s.reviewAssignments.submissionId, status: s.reviewAssignments.status, recommendation: s.reviewAssignments.recommendation, commentsToAuthor: s.reviewAssignments.commentsToAuthor, commentsToEditor: s.reviewAssignments.commentsToEditor, submittedAt: s.reviewAssignments.submittedAt, createdAt: s.reviewAssignments.createdAt })
      .from(s.reviewAssignments).where(eq(s.reviewAssignments.reviewerId, u.id)),
    db.select({ targetType: s.reports.targetType, targetId: s.reports.targetId, reason: s.reports.reason, details: s.reports.details, status: s.reports.status, createdAt: s.reports.createdAt })
      .from(s.reports).where(eq(s.reports.reporterId, u.id)),
    db.select({ kind: s.savedItems.kind, ref: s.savedItems.ref, createdAt: s.savedItems.createdAt }).from(s.savedItems).where(eq(s.savedItems.userId, u.id)),
    db.select({ status: s.newsletterSubscribers.status, createdAt: s.newsletterSubscribers.createdAt, confirmedAt: s.newsletterSubscribers.confirmedAt }).from(s.newsletterSubscribers).where(eq(s.newsletterSubscribers.email, u.email)),
    db.select({ action: s.auditLog.action, targetType: s.auditLog.targetType, targetId: s.auditLog.targetId, ip: s.auditLog.ip, createdAt: s.auditLog.createdAt }).from(s.auditLog).where(eq(s.auditLog.actorId, u.id)),
  ]);
  await audit(req, u, "user.data_exported", { type: "user", id: u.id });
  const data = {
    exportedAt: new Date().toISOString(),
    about: "Personal data held by Pakistan Strategic Forum for this account. See https://www.forumstrategic.com/privacy.",
    account: { ...account, roles },
    profile: profile[0] ?? null,
    sessions, applications,
    submissions: subs.map((x) => ({ ...x, versions: versions.filter((v) => v.submissionId === x.id), timeline: events.filter((e) => e.submissionId === x.id) })),
    reviewsWritten: reviews, reports, savedItems: saved, newsletter: newsletter[0] ?? null, yourActionsLog: actions,
  };
  return ok(data, { headers: { "Content-Disposition": `attachment; filename="psf-my-data-${new Date().toISOString().slice(0, 10)}.json"`, "Cache-Control": "no-store" } });
});
