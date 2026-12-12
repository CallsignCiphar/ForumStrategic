import {formatShortDate} from '@/lib/format';
import Link from 'next/link';
import {EyeOff} from 'lucide-react';
import {Note,PageHead,Status,Tag} from '@/components/workspace/WorkspaceKit';
import type {ReviewListing} from '@psf/contracts';
import {privateApi,requireWorkspaceUser,WorkspaceQueryError} from '@/lib/account-server';
import {api} from '@/lib/api';
import {WorkspaceTabs} from '@/components/workspace/WorkspaceTabs';
import {ReviewerAssignmentActions} from '@/components/workspace/ReviewerAssignmentActions';
import {PortalListSearch} from '@/components/workspace/PortalListSearch';
import {Pagination} from '@/components/proto/Pagination';
import {ReviewUndoDecline} from '@/components/workspace/ReviewUndoDecline';
import {REVIEW_DUE_FILTERS,REVIEW_LIST_TABS} from '../../../../../shared/review-list';
const recommendationName=(value:string)=>value==='accept'?'Accept':value.charAt(0).toUpperCase()+value.slice(1).replaceAll('_',' ');
const TABS=[['','All'],['invited','Invitation'],['in-progress','In progress'],['submitted','Submitted'],['declined','Declined']] as const;
const STATE:Record<string,string>={invited:'Invited',accepted:'In progress',resubmitted:'Re-submitted',submitted:'Completed',declined:'Declined',closed:'Closed'};
export default async function Reviews({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 await requireWorkspaceUser('research.review');const params=await searchParams,query=new URLSearchParams({view:'listing'});
 for(const key of ['q','topic','due','status','page','pageSize'])if(params[key])query.set(key,params[key]!);
 let data:ReviewListing,topics:Awaited<ReturnType<typeof api.topics>>;
 try{[data,topics]=await Promise.all([privateApi<ReviewListing>('/reviews?'+query),api.topics()]);}catch(error){if(!(error instanceof WorkspaceQueryError))throw error;return <section className="workspace-panel"><h1>Check your review filters</h1><p>{error.message}</p><Link className="btn btn-outline" href="/portal/reviews">Clear filters</Link></section>;}
 const {status,q,topic,due}=data.filters,otherStatus=!!status&&!TABS.some(([key])=>key===status),filtered=!!(q||topic||due||otherStatus),topicName=(slug:string)=>topics.find(item=>item.slug===slug)?.name||slug;
 const href=(state:string)=>{const next=new URLSearchParams(query);next.delete('view');next.delete('page');if(state)next.set('status',state);else next.delete('status');return '/portal/reviews?'+next;};
 const pageQuery=new URLSearchParams(query);pageQuery.delete('view');
 const summary = [
  {key:'invited',label:'Invitations',value:data.counts.invited||0},
  {key:'in-progress',label:'In progress',value:data.counts['in-progress']||0},
  {key:'submitted',label:'Completed',value:data.counts.submitted||0},
  {key:'declined',label:'Declined',value:data.counts.declined||0},
 ];
 return <>
  <PageHead title="Reviews" desc="Research papers assigned to you as a reviewer. Read the full paper, accept or decline, then write your review." />
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4" aria-label="Review queue totals">
   {summary.map(item => {
    const selected = status === item.key;
    return <Link prefetch={false} key={item.key} href={href(item.key)} aria-current={selected ? 'page' : undefined} className={'block rounded-[22px] p-4 sm:p-5 transition '+(selected?'bg-brand-800 text-white shadow-lift':'bg-white shadow-soft hover:shadow-lift')}>
     <p className={'text-[13px] font-semibold '+(selected?'text-mint-300':'text-ink-500')}>{item.label}</p>
     <p className="mt-1 font-serif text-[30px] font-semibold tabular-nums">{item.value.toLocaleString('en-GB')}</p>
    </Link>;
   })}
  </div>
  <div className="mt-5 flex min-w-0 flex-col sm:flex-row sm:items-center gap-3">
   <WorkspaceTabs className="flex min-w-0 gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0" label="Review status" active={status}>
    {TABS.map(([key,label])=><Link prefetch={false} key={key} href={href(key)} aria-current={status===key?'page':undefined} className={'shrink-0 h-10 px-4 text-[14px] rounded-full font-semibold inline-flex items-center gap-2 transition '+(status===key?'bg-brand-800 text-white shadow-lift':'bg-white text-ink-700 shadow-soft hover:text-brand-800')}>{label}<span className={'min-w-6 h-5 px-1.5 rounded-full text-[11px] grid place-items-center tabular-nums '+(status===key?'bg-white/20':'bg-canvas text-ink-500')}>{data.counts[key]||0}</span></Link>)}
   </WorkspaceTabs>
   <div className="flex min-w-0 sm:ml-auto sm:w-72 sm:shrink-0">
    <PortalListSearch path="/portal/reviews" query={pageQuery.toString()} label="Search reviews" placeholder="Search title or ID"/>
   </div>
  </div>
  {filtered && <p className="mt-4 text-sm text-ink-600">{data.total} matching {data.total===1?'assignment':'assignments'}{due&&' · '+(REVIEW_DUE_FILTERS.find(([key])=>key===due)?.[1]||due)+' (Pakistan Standard Time)'}{topic&&' · '+topicName(topic)}{otherStatus&&' · '+(REVIEW_LIST_TABS.find(([key])=>key===status)?.[1]||status)}. <Link prefetch={false} className="font-semibold text-brand-700 hover:underline" href="/portal/reviews">Clear filters</Link></p>}
  <div id="my-content-results" tabIndex={-1} className="mt-4">
   {data.reviews.length ? <>
    <ul className="space-y-3" aria-label="Review assignments">{data.reviews.map(review => {
     const paper = review.submission, to = '/portal/reviews/'+review.id;
     const open = review.availability.canOpen;
     const closed = review.availability.state==='closed';
     const state = closed&&review.status!=='declined'?'closed':review.round>1&&review.status==='accepted'?'resubmitted':review.status;
     const overdue = review.dueAt&&review.status==='accepted'&&review.availability.canRespond&&new Date(review.dueAt)<new Date();
     const canRequestUndo=review.status==='declined'&&review.availability.reason==='You declined this assignment.'&&Date.now()-Date.parse(review.createdAt)<5*86400000;
     return <li key={review.id} className="rounded-[22px] bg-white shadow-soft p-4 sm:p-5">
      <div className="flex flex-col lg:flex-row lg:items-center gap-4">
       <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-[12.5px]"><span className="font-mono font-semibold text-ink-600">{paper.code}</span><Tag>Round {review.round}</Tag>{review.roleLabel&&<Tag tone="violet">{review.roleLabel}</Tag>}<Status s={STATE[state]||state}/></div>
        <h2 className="mt-2 font-semibold text-[16px] leading-snug wrap-anywhere">{open?<Link prefetch={false} href={to} className="hover:text-brand-700 hover:underline">{paper.title}</Link>:paper.title}</h2>
        <p className="mt-1 text-[13px] text-ink-500">{paper.type} · {topicName(paper.areaTopic)} · Version {review.version} · invited {formatShortDate(review.createdAt)}{review.recommendation?<> · your recommendation: {recommendationName(review.recommendation)}</>:review.dueAt&&<> · due {formatShortDate(review.dueAt)}</>}{overdue&&<strong className="ml-2 text-danger-700">Overdue</strong>}</p>
        {review.availability.reason&&<p className="mt-1 text-[13px] text-ink-600">{review.availability.reason}</p>}
       </div>
       {open&&<ReviewerAssignmentActions review={review}/>}
       {canRequestUndo&&<ReviewUndoDecline id={review.id} title={paper.title}/>}
      </div>
     </li>;
    })}</ul>
    <Pagination path="/portal/reviews" query={pageQuery.toString()} page={data.page} pageCount={data.pageCount} total={data.total} shown={data.reviews.length} pageSize={data.pageSize}/>
   </> : <div className="bg-white rounded-[22px] shadow-soft p-10 text-center text-ink-500">
    <p>{filtered?'No matching assignments.':'Nothing here right now.'}</p>
    {filtered&&<Link prefetch={false} className="mt-3 inline-block font-semibold text-brand-700 hover:underline" href="/portal/reviews">Clear filters</Link>}
   </div>}
  </div>
  <div className="mt-6"><Note icon={EyeOff} title="Two reviewers per paper">New peer-reviewed papers have an academic reviewer and a PSF reviewer. Authors see your comments under reviewer labels. Declare any conflict of interest before you start.</Note></div>
 </>;
}
