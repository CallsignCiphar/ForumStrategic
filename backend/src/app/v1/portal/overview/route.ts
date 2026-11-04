import {researchEnabled} from "@/server/research-module";
import {reviewerOverview} from "@/server/reviewer-overview";
import {incomingCoauthors} from "@/server/coauthors";
import { and,asc,desc,eq,inArray,ne,sql } from "drizzle-orm";
import { db,schema } from "@/db/client";
import { displayedSubmissionStatusSql } from "@/server/submission-publication-state";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { ok,forbidden,HttpError } from "@/server/http";
export const GET=api(async req=>{
  const u=await requireUser(req);
  if(u.mfaRequired&&!u.mfaEnabled)throw new HttpError(403,"mfa_setup_required","Set up two-factor authentication before opening your workspace.");
  if(!["articles.submit","reports.submit","research.submit","research.review","dashboard.view"].some(p=>u.permissions.has(p as never)))throw forbidden();
  const researchOn=await researchEnabled(),s=schema.submissions,owned=and(researchOn?undefined:sql`${s.type} not in ('Research paper','Policy brief','Emerging Scholars')`,eq(s.authorId,u.id),ne(s.status,"removed_ban"),ne(s.status,"deleted"));
  const summary={id:s.id,title:s.title,code:s.code,type:s.type,status:displayedSubmissionStatusSql,updatedAt:s.updatedAt};
  const [counts,recent,revisions]=await Promise.all([
    db.select({status:displayedSubmissionStatusSql,type:s.type,count:sql<number>`count(*)::int`}).from(s).where(owned).groupBy(displayedSubmissionStatusSql,s.type),
    db.select(summary).from(s).where(owned).orderBy(desc(s.updatedAt),desc(s.id)).limit(8),
    // Tasks must not disappear when newer drafts push them out of recent work.
    db.select(summary).from(s).where(and(owned,inArray(s.status,["revisions_requested","returned_formatting","minor_edits"]))).orderBy(asc(s.updatedAt),asc(s.id)).limit(8),
  ]);
  const activity=await db.select({id:schema.submissionEvents.id,submissionId:schema.submissions.id,title:schema.submissions.title,type:schema.submissions.type,kind:schema.submissionEvents.kind,note:schema.submissionEvents.note,at:schema.submissionEvents.createdAt}).from(schema.submissionEvents).innerJoin(schema.submissions,eq(schema.submissions.id,schema.submissionEvents.submissionId)).where(and(owned,eq(schema.submissionEvents.visibleToAuthor,true))).orderBy(desc(schema.submissionEvents.createdAt)).limit(10);
  const review=researchOn&&u.permissions.has("research.review")?await reviewerOverview(u):null;
  const coauthors=(await incomingCoauthors(u)).filter(i=>i.status==="pending"&&i.editable);
  const fresh=await requireUser(req);if([...u.permissions].some(permission=>!fresh.permissions.has(permission)))throw forbidden("Your access changed. Reload your workspace before continuing.");
  return ok({counts,recent,revisions,activity,assignments:review?.assignments||[],reviewerSummary:review?.summary||null,coauthors});
});
