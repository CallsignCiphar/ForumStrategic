import {incomingCoauthors} from "@/server/coauthors";
import { and,asc,desc,eq,gt,inArray,ne,or,sql } from "drizzle-orm";
import { db,schema } from "@/db/client";
import { displayedSubmissionStatusSql } from "@/server/submission-publication-state";
import { isCoauthor } from "@/server/submission-access";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { ok,forbidden,HttpError } from "@/server/http";
export const GET=api(async req=>{
  const u=await requireUser(req);
  if(u.mfaRequired&&!u.mfaEnabled)throw new HttpError(403,"mfa_setup_required","Set up two-factor authentication before opening your workspace.");
  if(!["articles.submit","reports.submit","research.submit","research.review","dashboard.view"].some(p=>u.permissions.has(p as never)))throw forbidden();
  const s=schema.submissions,owned=and(eq(s.authorId,u.id),ne(s.status,"removed_ban"),ne(s.status,"deleted"));
  const summary={id:s.id,title:s.title,code:s.code,type:s.type,status:displayedSubmissionStatusSql,updatedAt:s.updatedAt};
  const [counts,recent,revisions]=await Promise.all([
    db.select({status:displayedSubmissionStatusSql,type:s.type,count:sql<number>`count(*)::int`}).from(s).where(owned).groupBy(displayedSubmissionStatusSql,s.type),
    db.select(summary).from(s).where(owned).orderBy(desc(s.updatedAt),desc(s.id)).limit(8),
    // Tasks must not disappear when newer drafts push them out of recent work.
    db.select(summary).from(s).where(and(owned,inArray(s.status,["revisions_requested","returned_formatting","minor_edits"]))).orderBy(asc(s.updatedAt),asc(s.id)).limit(8),
  ]);
  const activity=await db.select({id:schema.submissionEvents.id,submissionId:schema.submissions.id,title:schema.submissions.title,type:schema.submissions.type,kind:schema.submissionEvents.kind,note:schema.submissionEvents.note,at:schema.submissionEvents.createdAt}).from(schema.submissionEvents).innerJoin(schema.submissions,eq(schema.submissions.id,schema.submissionEvents.submissionId)).where(and(owned,eq(schema.submissionEvents.visibleToAuthor,true))).orderBy(desc(schema.submissionEvents.createdAt)).limit(10);
  const candidates=u.permissions.has("research.review")?await db.select({id:schema.reviewAssignments.id,status:schema.reviewAssignments.status,dueAt:schema.reviewAssignments.dueAt,code:schema.submissions.code,title:schema.submissions.title,authorId:s.authorId,details:s.details,metadata:schema.submissionVersions.metadata}).from(schema.reviewAssignments).innerJoin(schema.submissions,eq(schema.submissions.id,schema.reviewAssignments.submissionId)).innerJoin(schema.submissionVersions,and(eq(schema.submissionVersions.submissionId,s.id),eq(schema.submissionVersions.version,schema.reviewAssignments.version))).where(and(eq(schema.reviewAssignments.reviewerId,u.id),inArray(schema.reviewAssignments.status,["invited","accepted"]),eq(schema.reviewAssignments.version,s.currentVersion),or(ne(schema.reviewAssignments.status,"invited"),gt(schema.reviewAssignments.createdAt,new Date(Date.now()-5*86400000))),inArray(s.status,["submitted","desk_review","in_review"]))).orderBy(sql`${schema.reviewAssignments.dueAt} asc nulls last`,asc(schema.reviewAssignments.id)):[];
  const assignments=candidates.filter(a=>a.authorId!==u.id&&!isCoauthor(a.details,u.email,u.id)&&!isCoauthor(a.metadata?.details as Record<string,unknown>,u.email,u.id)).map(({authorId,details,metadata,...a})=>({...a,title:typeof metadata?.title==="string"?metadata.title:a.title}));
  const coauthors=(await incomingCoauthors(u)).filter(i=>i.status==="pending"&&i.editable);
  return ok({counts,recent,revisions,activity,assignments,coauthors});
});
