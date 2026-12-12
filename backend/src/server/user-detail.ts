import {and,desc,eq,gt,isNull,ne,not,or,sql} from 'drizzle-orm';
import {researchEnabled} from './research-module';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {accountIsAvailable} from './account-state';
import {safeLogEntry} from './activity-log';
import {isSuperAdmin} from './publication-authors';
import {forbidden,notFound,HttpError} from './http';
import {requireUser} from './session';
import type {Role} from './permissions';
import {visibleUserSubmissions,userSubmissionFamily,userPublicationCount} from './user-directory';
import {freshAdmin} from './admin-overview';
import {describeClient} from './security-context';
import {geographyForIp} from './geoip';
import {readCountSql} from './readership';
import {publicAuthor} from './public-profiles';
import {lastActiveSql} from './user-listing';
export async function userDetail(req:Request,id:string){
  const actor = await requireUser(req, "users.view");
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, id)).limit(1);
  if (!u) throw notFound();
  const roles = ["reader", ...(await db.select().from(schema.userRoles).where(eq(schema.userRoles.userId, id))).map((r) => r.role)] as Role[];
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, id));
  const sessions = await db.select({ id: schema.sessions.id, createdAt: schema.sessions.createdAt, lastSeenAt: schema.sessions.lastSeenAt, ip: schema.sessions.ip, userAgent: schema.sessions.userAgent })
    .from(schema.sessions).where(and(eq(schema.sessions.userId, id), isNull(schema.sessions.revokedAt), gt(schema.sessions.expiresAt, new Date()),gt(schema.sessions.idleExpiresAt,new Date())));
  // Counts must match the list: while the research module is closed its submissions are left out of both.
  const q=new URL(req.url).searchParams,hidden=await researchEnabled()?undefined:not(userSubmissionFamily('research')!),where=and(eq(schema.submissions.authorId,id),visibleUserSubmissions(actor),hidden);
  const counts=await db.select({status:schema.submissions.status,count:sql<number>`count(*)::int`}).from(schema.submissions).where(where).groupBy(schema.submissions.status);
  const requested=z.object({family:z.enum(["","articles","reports","research"]).default(""),status:z.union([z.literal(""),z.enum(schema.submissionStatusEnum.enumValues)]).default(""),page:z.coerce.number().int().min(1).max(100000).default(1)}).strict().parse(Object.fromEntries(q));
  const family=userSubmissionFamily(requested.family),status=requested.status;
  const selected=and(where,ne(schema.submissions.status,"draft"),family,status?eq(schema.submissions.status,z.enum(schema.submissionStatusEnum.enumValues).parse(status)):undefined);
  const [total]=await db.select({n:sql<number>`count(*)::int`}).from(schema.submissions).where(selected);
  const pageCount=Math.max(1,Math.ceil(total.n/20)),page=Math.min(pageCount,requested.page);
  const subs=await db.select({id:schema.submissions.id,code:schema.submissions.code,title:schema.submissions.title,type:schema.submissions.type,status:schema.submissions.status,updatedAt:schema.submissions.updatedAt,submittedAt:schema.submissions.submittedAt,reads:actor.permissions.has("analytics.view")?sql<number>`coalesce((select sum(c.reads) from posts p join item_read_counts c on c.item_id=p.id where p.id=${schema.submissions.publishedPostId}),0)`.mapWith(Number):sql<null>`null`}).from(schema.submissions).where(selected).orderBy(desc(schema.submissions.updatedAt),schema.submissions.id).limit(20).offset((page-1)*20);
  const applications=actor.permissions.has("applications.view")?await db.select({id:schema.contributorApplications.id,track:schema.contributorApplications.track,kind:schema.contributorApplications.kind,status:schema.contributorApplications.status,submittedAt:schema.contributorApplications.submittedAt,attempt:schema.contributorApplications.attempt,decidedAt:schema.contributorApplications.decidedAt,decisionNote:schema.contributorApplications.decisionNote,decidedByName:sql<string|null>`(select a.name from users a where a.id=${schema.contributorApplications.decidedBy})`}).from(schema.contributorApplications).where(eq(schema.contributorApplications.userId,id)):[];
  const gallery=actor.permissions.has('gallery.view_all')?await db.select({
    id:schema.galleryPhotos.id,reference:schema.galleryPhotos.reference,title:schema.galleryPhotos.title,
    status:sql<string>`case when ${schema.galleryPhotos.status}='published' and not ${schema.galleryPhotos.active} then 'inactive' else ${schema.galleryPhotos.status} end`,
    submittedAt:schema.galleryPhotos.submittedAt,
  }).from(schema.galleryPhotos).where(and(eq(schema.galleryPhotos.ownerId,id),isNull(schema.galleryPhotos.deletedAt),isSuperAdmin(actor)?undefined:ne(schema.galleryPhotos.status,'removed_ban')))
    .orderBy(desc(schema.galleryPhotos.updatedAt),schema.galleryPhotos.id).limit(20):[];
  const reviews=actor.permissions.has("research.assign")&&!actor.permissions.has("research.review")?await db.select({id:schema.reviewAssignments.id,submissionId:schema.submissions.id,code:schema.submissions.code,title:schema.submissions.title,status:schema.reviewAssignments.status,dueAt:schema.reviewAssignments.dueAt,reassignmentReason:schema.reviewAssignments.reassignmentReason,assignedAt:schema.reviewAssignments.createdAt,acceptedAt:schema.reviewAssignments.acceptedAt,completedAt:schema.reviewAssignments.submittedAt,recommendation:schema.reviewAssignments.recommendation}).from(schema.reviewAssignments).innerJoin(schema.submissions,eq(schema.submissions.id,schema.reviewAssignments.submissionId)).where(eq(schema.reviewAssignments.reviewerId,id)).orderBy(desc(schema.reviewAssignments.createdAt)).limit(50):[];
  const [publicationCount]=await db.select({n:userPublicationCount(id)}).from(schema.users).where(eq(schema.users.id,id));
  const history = actor.permissions.has("logs.view") && isSuperAdmin(actor) ? await db.select().from(schema.auditLog).where(or(eq(schema.auditLog.actorId, id), and(eq(schema.auditLog.targetType, "user"), eq(schema.auditLog.targetId, id)),sql`(${schema.auditLog.targetType}='application' and ${schema.auditLog.targetId} in(select ca.id::text from contributor_applications ca where ca.user_id=${id}::uuid))`)).orderBy(desc(schema.auditLog.createdAt)).limit(50) : [];
  const platformRoles=await db.select({id:schema.platformRoles.id,key:schema.platformRoles.key,name:schema.platformRoles.name,color:schema.platformRoles.color,rank:schema.platformRoles.rank}).from(schema.platformRoleGrants).innerJoin(schema.platformRoles,eq(schema.platformRoles.id,schema.platformRoleGrants.roleId)).where(eq(schema.platformRoleGrants.userId,id));
  const [invitation]=await db.select({id:schema.userInvitations.id,expiresAt:schema.userInvitations.expiresAt,usedAt:schema.userInvitations.usedAt,revokedAt:schema.userInvitations.revokedAt}).from(schema.userInvitations).where(eq(schema.userInvitations.userId,id));
  const security=await db.select({id:schema.sessions.id,createdAt:schema.sessions.createdAt,lastSeenAt:schema.sessions.lastSeenAt,ip:schema.sessions.ip,userAgent:schema.sessions.userAgent}).from(schema.sessions).where(eq(schema.sessions.userId,id)).orderBy(desc(schema.sessions.createdAt)).limit(1);
  const [{failedSignIns24h}]=await db.select({failedSignIns24h:sql<number>`count(*)::int`}).from(schema.auditLog).where(and(eq(schema.auditLog.targetType,'user'),eq(schema.auditLog.targetId,id),sql`${schema.auditLog.action} in ('auth.login_failed','auth.account_locked')`,sql`${schema.auditLog.createdAt}>now()-interval '24 hours'`));
  const parsedSession=async(s:typeof sessions[number])=>{const {ip,userAgent,...safe}=s;return {...safe,...describeClient(userAgent),...actor.permissions.has('users.view_ip')?{ip,...ip?await geographyForIp(ip):{country:null,region:null,city:null}}:{}};};
  const sessionViews=await Promise.all(sessions.map(parsedSession)),lastSignIn=security[0]?await parsedSession(security[0]):null;
  const breakdown=await db.select({type:schema.submissions.type,status:schema.submissions.status,count:sql<number>`count(*)::int`}).from(schema.submissions).where(where).groupBy(schema.submissions.type,schema.submissions.status);
  const [{lastActiveAt}]=await db.select({lastActiveAt:lastActiveSql(sql`${schema.users.id}`)}).from(schema.users).where(eq(schema.users.id,id));
  const reads=actor.permissions.has('analytics.view')?(await db.execute<{total:number}>(sql`select coalesce(sum(${readCountSql(sql`p.id`)}),0)::bigint total from posts p where p.status='published' and (p.published_at is null or p.published_at<=now()) and (exists(select 1 from post_authors a where a.post_id=p.id and a.user_id=${id}::uuid and a.removed_at is null) or (p.author_id=${id}::uuid and not exists(select 1 from post_authors a where a.post_id=p.id)))`)).rows[0].total:null;
  let publicProfileUrl:string|null=null;
  if(profile?.slug){try{const author=await publicAuthor(profile.slug,new URLSearchParams());if(author.eligible)publicProfileUrl='/authors/'+encodeURIComponent(author.slug);}catch(e){if(!(e instanceof HttpError)||![404,410].includes(e.status))throw e;}}
  const publishedBreakdown=(await db.execute<{type:string;count:number;reads:number|null}>(sql`select coalesce(case when p.source='archive' then 'article' end,p.publication->>'kind',p.live->'publication'->>'kind',case when p.format in('Report','OSINT report') then 'report' when p.format in('Research paper','Policy brief','Emerging Scholars') then 'research' else 'article' end) type,count(*)::int count,${actor.permissions.has('analytics.view')?sql`sum(${readCountSql(sql`p.id`)})`:sql`null`} reads from posts p where p.status='published' and (p.published_at is null or p.published_at<=now()) and (exists(select 1 from post_authors pa where pa.post_id=p.id and pa.user_id=${id}::uuid and pa.removed_at is null) or(p.author_id=${id}::uuid and not exists(select 1 from post_authors pa where pa.post_id=p.id))) group by 1`)).rows.map(x=>({...x,reads:x.reads===null?null:Number(x.reads)}));
  const fresh=await freshAdmin(req,actor);
  for(const permission of ["users.view_ip","applications.view","gallery.view_all","research.assign","research.review","logs.view"] as const)if(actor.permissions.has(permission)!==fresh.permissions.has(permission))throw forbidden("Your access changed. Reload the account.");
  if(history.length&&!isSuperAdmin(fresh))throw forbidden();
  // A schema addition must never automatically appear in this response.
  const safe={deletedAt:u.deletedAt,deletionReason:u.deletionReason,id:u.id,name:u.name,email:u.email,status:u.status,statusVersion:u.statusVersion,banRemovedCount:u.banRemovedCount,statusReason:u.statusReason,statusChangedAt:u.statusChangedAt,emailVerifiedAt:u.emailVerifiedAt,emailDeliveryIssue:u.emailDeliveryIssue,emailSuppressedAt:u.emailSuppressedAt,mfaEnabled:u.mfaEnabled,mfaResetRequired:u.mfaResetRequired,mfaRequiredByAdmin:u.mfaRequiredByAdmin,createdAt:u.createdAt,lastLoginAt:u.lastLoginAt,lastActiveAt};
  const revoked=u.passwordHash==='!invited'&&!!invitation?.revokedAt&&!invitation.usedAt;
  const displayStatus=u.deletedAt?'deleted':u.status==='banned'?'banned':revoked?'invite_revoked':u.passwordHash==='!invited'&&u.status==='active'?'invited':accountIsAvailable(u)?'active':u.status;
  return { user: { ...safe,status:accountIsAvailable(u)?"active":u.status,displayStatus, roles:revoked?[]:roles, platformRoles:revoked?[]:platformRoles }, invitation:invitation??null, profile: profile ?? null, sessions:sessionViews,security:{failedSignIns24h,lastSignIn},breakdown,publishedBreakdown,publicProfileUrl,canViewLog:actor.permissions.has("logs.view")&&isSuperAdmin(actor),...reads!==null?{totalReads:Number(reads)}:{},photoUrl:profile?.photoId&&!actor.permissions.has("research.review")?"/api/v1/admin/users/"+id+"/photo":null, submissions:subs,counts,publicationCount:publicationCount.n,applications,gallery,reviews,pagination:{page,pageCount,total:total.n},history:history.map(safeLogEntry) };
}
