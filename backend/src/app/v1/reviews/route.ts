import { and,desc,eq,sql } from "drizzle-orm";
import { db,schema } from "@/db/client";
import { ok } from "@/server/http";
import { reviewAvailability } from "@/server/review-availability";
import { isCoauthor } from "@/server/submission-access";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
export const GET=api(async req=>{
 const u=await requireUser(req,"review.perform"),a=schema.reviewAssignments,s=schema.submissions,v=schema.submissionVersions;
 const rows=await db.select({a,s,v,round:sql<number>`(select count(distinct x.version)::int from review_assignments x where x.submission_id=${a.submissionId} and x.version<=${a.version})`})
  .from(a).innerJoin(s,eq(s.id,a.submissionId)).innerJoin(v,and(eq(v.submissionId,s.id),eq(v.version,a.version)))
  .where(eq(a.reviewerId,u.id)).orderBy(desc(a.createdAt),desc(a.id));
 return ok({reviews:rows.filter(({s,v})=>s.authorId!==u.id&&!isCoauthor(s.details,u.email,u.id)&&!isCoauthor(v.metadata?.details as Record<string,unknown>,u.email,u.id)&&!["deleted","removed_ban"].includes(s.status)).map(({a,s,v,round})=>({
  id:a.id,status:a.status,version:a.version,round,createdAt:a.createdAt,acceptedAt:a.acceptedAt,dueAt:a.dueAt,submittedAt:a.submittedAt,recommendation:a.recommendation,
  availability:reviewAvailability(a,s),submission:{id:s.id,code:s.code,title:v.metadata?.title||s.title,type:v.metadata?.type||s.type,abstract:v.metadata?.abstract||s.abstract,areaTopic:v.metadata?.areaTopic||s.areaTopic}
 }))});
});
