import {and,asc,eq,sql} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import type {PortalReviewSummary} from '@psf/contracts';
import type {AuthUser} from './session';
import {lockRoleManagement} from './role-management';
import {isCoauthor} from './submission-access';
import {reviewAvailability} from './review-availability';
import {displayedSubmissionStatusSql} from './submission-publication-state';
import {researchBoardCounts} from '../../../shared/research-dashboard';

/** Own assignment history only; no author identifiers or private editorial feedback leave this projection. */
export async function reviewerOverview(actor:AuthUser){
 return db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,'research.review'),a=schema.reviewAssignments,s=schema.submissions,v=schema.submissionVersions,now=new Date();
  const rows=await tx.select({assignment:{id:a.id,submissionId:a.submissionId,status:a.status,version:a.version,createdAt:a.createdAt,acceptedAt:a.acceptedAt,submittedAt:a.submittedAt,dueAt:a.dueAt},submission:{status:s.status,currentVersion:s.currentVersion},displayStatus:displayedSubmissionStatusSql,code:s.code,title:s.title,frozenTitle:sql<string|null>`${v.metadata}->>'title'`,authorId:s.authorId,currentAuthors:sql<unknown>`coalesce(${s.details}->'coauthors','[]'::jsonb)`,frozenAuthors:sql<unknown>`coalesce(${v.metadata}->'details'->'coauthors','[]'::jsonb)`})
   .from(a).innerJoin(s,eq(s.id,a.submissionId)).innerJoin(v,and(eq(v.submissionId,s.id),eq(v.version,a.version))).leftJoin(schema.posts,eq(schema.posts.id,s.publishedPostId)).where(eq(a.reviewerId,current.id)).orderBy(asc(a.createdAt),asc(a.id));
  const eligible=rows.filter(row=>row.authorId!==current.id&&!isCoauthor({coauthors:row.currentAuthors},current.email,current.id)&&!isCoauthor({coauthors:row.frozenAuthors},current.email,current.id)&&reviewAvailability(row.assignment,row.submission,now.getTime()).canOpen);
  const open=eligible.filter(row=>reviewAvailability(row.assignment,row.submission,now.getTime()).canRespond),completed=eligible.filter(row=>row.assignment.status==='submitted');
  const pkt=new Date(now.getTime()+5*3600000),offset=(pkt.getUTCDay()+6)%7,start=Date.UTC(pkt.getUTCFullYear(),pkt.getUTCMonth(),pkt.getUTCDate()-offset)-5*3600000,end=start+7*86400000;
  const completions=completed.flatMap(({assignment:a})=>a.acceptedAt&&a.submittedAt&&a.submittedAt>=a.acceptedAt?[(a.submittedAt.getTime()-a.acceptedAt.getTime())/86400000]:[]);
  const paperStates=new Map(eligible.map(row=>[row.assignment.submissionId,{status:row.displayStatus}]));
  const activity:PortalReviewSummary['activity']=eligible.flatMap(row=>{
   const a=row.assignment,title=row.frozenTitle||row.title,base={assignmentId:a.id,title};
   return [{...base,id:a.id+':invited',kind:'review_invite' as const,at:a.createdAt.toISOString()},...a.acceptedAt?[{...base,id:a.id+':accepted',kind:'review_accept' as const,at:a.acceptedAt.toISOString()}]:[],...a.status==='submitted'&&a.submittedAt?[{...base,id:a.id+':submitted',kind:'review_submit' as const,at:a.submittedAt.toISOString()}]:[]];
  }).sort((a,b)=>b.at.localeCompare(a.at)||a.id.localeCompare(b.id)).slice(0,10);
  const summary:PortalReviewSummary={assigned:eligible.length,pending:open.length,invitations:open.filter(row=>row.assignment.status==='invited').length,accepted:open.filter(row=>row.assignment.status==='accepted').length,completed:completed.length,completionDays:completions.length?Math.round(completions.reduce((n,value)=>n+value,0)/completions.length*10)/10:null,completionSamples:completions.length,dueThisWeek:open.filter(({assignment:a})=>a.dueAt&&a.dueAt.getTime()>=start&&a.dueAt.getTime()<end).length,period:{from:new Date(start+5*3600000).toISOString().slice(0,10),to:new Date(end-1+5*3600000).toISOString().slice(0,10),timezone:'Asia/Karachi'},pipeline:researchBoardCounts([...paperStates.values()]),activity};
  return {summary,assignments:open.map(row=>({id:row.assignment.id,status:row.assignment.status,dueAt:row.assignment.dueAt,code:row.code,title:row.frozenTitle||row.title}))};
 });
}
