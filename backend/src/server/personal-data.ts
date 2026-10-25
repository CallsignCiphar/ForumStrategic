import {and,asc,eq,inArray,sql} from 'drizzle-orm';
import {schema} from '@/db/client';
import {visibleNotifications} from './notifications';
import type {AccountTransaction} from './account-security';
import type {AuthUser} from './session';
/** Explicit credential-free export; caller holds current account/permission locks. */
export async function personalData(tx:AccountTransaction,u:Pick<AuthUser,'id'|'email'|'permissions'>){
 const [user]=await tx.select().from(schema.users).where(eq(schema.users.id,u.id));
 if(!user)throw new Error('Account unavailable');
 const account={id:user.id,email:user.email,name:user.name,status:user.status,emailVerifiedAt:user.emailVerifiedAt,emailDeliveryIssue:user.emailDeliveryIssue,emailSuppressedAt:user.emailSuppressedAt,mfaEnabled:user.mfaEnabled,mfaResetRequired:user.mfaResetRequired,lastLoginAt:user.lastLoginAt,passwordChangedAt:user.passwordChangedAt,termsAcceptedAt:user.termsAcceptedAt,termsVersion:user.termsVersion,createdAt:user.createdAt,updatedAt:user.updatedAt};
  const s = schema;
  const subs = await tx.select().from(s.submissions).where(eq(s.submissions.authorId, u.id));
  const subIds = subs.map((x) => x.id);
  const [roles, profile, sessions, applications, versions, events, reviews, reports, saved, newsletter, actions] = [
    await tx.select({ role: s.userRoles.role, grantedAt: s.userRoles.grantedAt }).from(s.userRoles).where(eq(s.userRoles.userId, u.id)),
    await tx.select().from(s.profiles).where(eq(s.profiles.userId, u.id)),
    await tx.select({ createdAt: s.sessions.createdAt, lastSeenAt: s.sessions.lastSeenAt, expiresAt: s.sessions.expiresAt, revokedAt: s.sessions.revokedAt, ip: s.sessions.ip, userAgent: s.sessions.userAgent })
      .from(s.sessions).where(eq(s.sessions.userId, u.id)),
    await tx.select({ kind: s.applications.kind, statement: s.applications.statement, credentials: s.applications.credentials, links: s.applications.links, status: s.applications.status, decidedAt: s.applications.decidedAt, createdAt: s.applications.createdAt })
      .from(s.applications).where(eq(s.applications.userId, u.id)),
    subIds.length ? await tx.select().from(s.submissionVersions).where(inArray(s.submissionVersions.submissionId, subIds)) : [],
    subIds.length ? await tx.select({ submissionId: s.submissionEvents.submissionId, kind: s.submissionEvents.kind, note: s.submissionEvents.note, createdAt: s.submissionEvents.createdAt })
      .from(s.submissionEvents).where(and(inArray(s.submissionEvents.submissionId, subIds), eq(s.submissionEvents.visibleToAuthor, true))) : [],
    await tx.select({ commentsDoc:s.reviewAssignments.commentsDoc,passageComments:s.reviewAssignments.passageComments,declineReason:s.reviewAssignments.declineReason,suggestedReviewer:s.reviewAssignments.suggestedReviewer,version:s.reviewAssignments.version,scores:s.reviewAssignments.scores,annotatedFileId:s.reviewAssignments.annotatedFileId, submissionId: s.reviewAssignments.submissionId, status: s.reviewAssignments.status, recommendation: s.reviewAssignments.recommendation, commentsToAuthor: s.reviewAssignments.commentsToAuthor, commentsToEditor: s.reviewAssignments.commentsToEditor, submittedAt: s.reviewAssignments.submittedAt, createdAt: s.reviewAssignments.createdAt })
      .from(s.reviewAssignments).where(eq(s.reviewAssignments.reviewerId, u.id)),
    await tx.select({ targetType: s.reports.targetType, targetId: s.reports.targetId, reason: s.reports.reason, details: s.reports.details, status: s.reports.status, createdAt: s.reports.createdAt })
      .from(s.reports).where(eq(s.reports.reporterId, u.id)),
    await tx.select({ kind: s.savedItems.kind, ref: s.savedItems.ref, createdAt: s.savedItems.createdAt }).from(s.savedItems).where(eq(s.savedItems.userId, u.id)),
    await tx.select({ status: s.newsletterSubscribers.status, createdAt: s.newsletterSubscribers.createdAt, confirmedAt: s.newsletterSubscribers.confirmedAt }).from(s.newsletterSubscribers).where(eq(s.newsletterSubscribers.email, u.email)),
    await tx.select({ action: s.auditLog.action, targetType: s.auditLog.targetType, targetId: s.auditLog.targetId, ip: s.auditLog.ip, createdAt: s.auditLog.createdAt }).from(s.auditLog).where(eq(s.auditLog.actorId, u.id)),
  ] as const;
  const platformApplications = await tx.select().from(s.contributorApplications).where(eq(s.contributorApplications.userId, u.id));
  const platformRoles = await tx.select({ role: s.platformRoles.key, name: s.platformRoles.name, grantedAt: s.platformRoleGrants.grantedAt }).from(s.platformRoleGrants).innerJoin(s.platformRoles, eq(s.platformRoles.id, s.platformRoleGrants.roleId)).where(eq(s.platformRoleGrants.userId, u.id));
  const emailChanges = await tx.select({ requestedEmail:s.emailChanges.requestedEmail, createdAt:s.emailChanges.createdAt, expiresAt:s.emailChanges.expiresAt }).from(s.emailChanges).where(eq(s.emailChanges.userId,u.id));
  const documents = await tx.select({id:s.privateFiles.id,purpose:s.privateFiles.purpose,name:s.privateFiles.originalName,mime:s.privateFiles.mime,bytes:s.privateFiles.bytes,status:s.privateFiles.status,pageCount:s.privateFiles.pageCount,createdAt:s.privateFiles.createdAt,scannedAt:s.privateFiles.scannedAt,deleteAfter:s.privateFiles.deleteAfter}).from(s.privateFiles).where(eq(s.privateFiles.uploadedBy,u.id));
  const n=s.notifications;
  const notifications=await tx.select({id:n.id,kind:n.kind,category:n.category,title:n.title,body:n.body,href:n.href,readAt:n.readAt,createdAt:n.createdAt}).from(n).where(visibleNotifications(u));
  const notificationPreferences=await tx.select().from(s.notificationPreferences).where(eq(s.notificationPreferences.userId,u.id));
  const coauthorRequests=await tx.select({id:s.coauthorInvitations.id,submissionId:s.coauthorInvitations.submissionId,status:s.coauthorInvitations.status,position:s.coauthorInvitations.position,invitedAt:s.coauthorInvitations.invitedAt,respondedAt:s.coauthorInvitations.respondedAt}).from(s.coauthorInvitations).where(eq(s.coauthorInvitations.userId,u.id));
  const savedAdminViews=await tx.select({module:s.workspaceViews.module,name:s.workspaceViews.name,config:s.workspaceViews.config,createdAt:s.workspaceViews.createdAt,updatedAt:s.workspaceViews.updatedAt}).from(s.workspaceViews).where(eq(s.workspaceViews.userId,u.id));
  const accountRequests=await tx.select({id:s.accountRequests.id,state:s.accountRequests.state,reason:s.accountRequests.reason,createdAt:s.accountRequests.createdAt,updatedAt:s.accountRequests.updatedAt}).from(s.accountRequests).where(eq(s.accountRequests.userId,u.id)).orderBy(asc(s.accountRequests.createdAt),s.accountRequests.id);
  const requestEvents=accountRequests.length?await tx.select({id:s.accountRequestEvents.id,requestId:s.accountRequestEvents.requestId,kind:s.accountRequestEvents.kind,message:s.accountRequestEvents.message,createdAt:s.accountRequestEvents.createdAt,byAccount:sql<boolean>`${s.accountRequestEvents.actorId}=${u.id}::uuid`}).from(s.accountRequestEvents).where(inArray(s.accountRequestEvents.requestId,accountRequests.map(r=>r.id))).orderBy(asc(s.accountRequestEvents.createdAt),s.accountRequestEvents.id):[];
  const ur=s.publicationUpdateRequests,ue=s.publicationUpdateEvents;
  const publicationUpdates=await tx.select({id:ur.id,postId:ur.postId,changes:ur.changes,reason:ur.reason,attachmentId:ur.attachmentId,state:ur.state,response:ur.response,createdAt:ur.createdAt,updatedAt:ur.updatedAt}).from(ur).where(eq(ur.requesterId,u.id)).orderBy(asc(ur.createdAt),ur.id);
  const publicationUpdateEvents=publicationUpdates.length?await tx.select({id:ue.id,requestId:ue.requestId,state:ue.state,message:ue.message,createdAt:ue.createdAt}).from(ue).where(inArray(ue.requestId,publicationUpdates.map(r=>r.id))).orderBy(asc(ue.createdAt),ue.id):[];
  const data = {
    publicationUpdates:publicationUpdates.map(r=>({...r,events:publicationUpdateEvents.filter(e=>e.requestId===r.id)})),
    accountRequests:accountRequests.map(r=>({...r,events:requestEvents.filter(e=>e.requestId===r.id)})),
    onboarding: (await tx.select().from(s.accountOnboarding).where(eq(s.accountOnboarding.userId,u.id)))[0]??null,
    savedAdminViews,
    coauthorRequests,
    notifications,notificationPreferences:notificationPreferences[0]||null,
    exportedAt: new Date().toISOString(),
    about: "Personal data held by Pakistan Strategic Forum for this account. See https://www.forumstrategic.com/privacy.",
    account: { ...account, roles },
    profile: profile[0] ?? null,
    sessions, applications, platformRoles,
    contributorApplications: platformApplications.map(({ decidedBy: _staff, ...a }) => a),
    submissions: subs.map((x) => ({ id:x.id,code:x.code,type:x.type,title:x.title,abstract:x.abstract,areaTopic:x.areaTopic,areaSub:x.areaSub,keywords:x.keywords,callSlug:x.callSlug,status:x.status,currentVersion:x.currentVersion,details:x.details,publishedPostId:x.publishedPostId,submittedAt:x.submittedAt,submissionContext:x.submissionContext,declarationAcceptedAt:x.declarationAcceptedAt,declarationVersion:x.declarationVersion,deletedAt:x.deletedAt,createdAt:x.createdAt,updatedAt:x.updatedAt, versions: versions.filter((v) => v.submissionId === x.id), timeline: events.filter((e) => e.submissionId === x.id) })),
    emailChanges, documents, reviewsWritten: reviews, reports, savedItems: saved, newsletter: newsletter[0] ?? null, yourActionsLog: actions,
  };
  return data;
}
