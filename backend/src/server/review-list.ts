import {and,desc,eq,sql} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {bad} from './http';
import {lockRoleManagement} from './role-management';
import {reviewAvailability} from './review-availability';
import {isCoauthor} from './submission-access';
import type {AuthUser} from './session';
import {reviewerSlotLabel} from './research-review-model';
import {matchesReviewStatus,REVIEW_DUE_FILTERS,REVIEW_LIST_TABS} from '../../../shared/review-list';

export async function reviewList(actor:AuthUser,search:URLSearchParams){
 const listing=search.get('view')==='listing',q=(search.get('q')||'').trim(),topic=(search.get('topic')||'').trim(),due=search.get('due')||'',status=search.get('status')||'';
 if(q.length>100)throw bad('Search must be 100 characters or fewer.','q');
 if(topic.length>100)throw bad('Choose a valid topic.','topic');
 if(!REVIEW_DUE_FILTERS.some(([key])=>key===due))throw bad('Choose a valid due-date filter.','due');
 if(!REVIEW_LIST_TABS.some(([key])=>key===status))throw bad('Choose a valid review status.','status');
 const rawPage=search.get('page')||'1',rawSize=search.get('pageSize')||'25';
 if(!/^[1-9]\d{0,5}$/.test(rawPage))throw bad('Choose a valid page.','page');
 if(!['25','50','100'].includes(rawSize))throw bad('Choose 25, 50 or 100 rows per page.','pageSize');
 return db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,'research.review'),a=schema.reviewAssignments,s=schema.submissions,v=schema.submissionVersions,now=new Date();
  // List metadata only: never load full manuscript documents or confidential review comments.
  const rows=await tx.select({assignment:{id:a.id,slot:a.slot,status:a.status,version:a.version,createdAt:a.createdAt,acceptedAt:a.acceptedAt,dueAt:a.dueAt,submittedAt:a.submittedAt,recommendation:a.recommendation},round:sql<number>`(select count(distinct x.version)::int from review_assignments x where x.submission_id=${a.submissionId} and x.version<=${a.version})`,submission:{id:s.id,code:s.code,title:s.title,type:s.type,abstract:s.abstract,areaTopic:s.areaTopic,status:s.status,currentVersion:s.currentVersion},frozen:{title:sql<string|null>`${v.metadata}->>'title'`,type:sql<string|null>`${v.metadata}->>'type'`,abstract:sql<string|null>`${v.metadata}->>'abstract'`,areaTopic:sql<string|null>`${v.metadata}->>'areaTopic'`},authorId:s.authorId,currentAuthors:sql<unknown>`coalesce(${s.details}->'coauthors','[]'::jsonb)`,frozenAuthors:sql<unknown>`coalesce(${v.metadata}->'details'->'coauthors','[]'::jsonb)`})
   .from(a).innerJoin(s,eq(s.id,a.submissionId)).innerJoin(v,and(eq(v.submissionId,s.id),eq(v.version,a.version))).where(eq(a.reviewerId,current.id)).orderBy(desc(a.createdAt),desc(a.id));
  const reviews=rows.filter(row=>row.authorId!==current.id&&!isCoauthor({coauthors:row.currentAuthors},current.email,current.id)&&!isCoauthor({coauthors:row.frozenAuthors},current.email,current.id)&&!['deleted','removed_ban'].includes(row.submission.status)).map(row=>{const {slot,...assignment}=row.assignment;return {...assignment,roleLabel:slot?reviewerSlotLabel(slot):null,round:row.round,availability:reviewAvailability(row.assignment,row.submission,now.getTime()),submission:{id:row.submission.id,code:row.submission.code,title:row.frozen.title||row.submission.title,type:row.frozen.type||row.submission.type,abstract:row.frozen.abstract||row.submission.abstract,areaTopic:row.frozen.areaTopic||row.submission.areaTopic}};});
  // Retain the legacy clients' own-history contract during the verified cutover.
  if(!listing)return {reviews};
  const pkt=new Date(now.getTime()+5*3600000),offset=(pkt.getUTCDay()+6)%7,start=Date.UTC(pkt.getUTCFullYear(),pkt.getUTCMonth(),pkt.getUTCDate()-offset)-5*3600000,end=start+7*86400000;
  const filtered=reviews.filter(row=>{
   if(q&&![row.submission.title,row.submission.code].some(value=>value.toLocaleLowerCase('en-GB').includes(q.toLocaleLowerCase('en-GB'))))return false;
   if(topic&&row.submission.areaTopic!==topic)return false;
   if(!due)return true;
   if(due==='none')return !row.dueAt;
   if(!row.availability.canRespond||!row.dueAt)return false;
   const at=row.dueAt.getTime();return due==='overdue'?at<now.getTime():due==='this-week'?at>=start&&at<end:at>=now.getTime()&&at<now.getTime()+7*86400000;
  });
  const counts=Object.fromEntries(REVIEW_LIST_TABS.map(([key])=>[key,filtered.filter(row=>matchesReviewStatus(row,key)).length])),shown=filtered.filter(row=>matchesReviewStatus(row,status)),pageSize=Number(rawSize),pageCount=Math.max(1,Math.ceil(shown.length/pageSize)),page=Math.min(Number(rawPage),pageCount);
  return {reviews:shown.slice((page-1)*pageSize,page*pageSize),total:shown.length,page,pageSize,pageCount,counts,filters:{q,topic,due,status},topics:[...new Set(reviews.map(row=>row.submission.areaTopic).filter(Boolean))].sort(),timezone:'Asia/Karachi'};
 });
}
