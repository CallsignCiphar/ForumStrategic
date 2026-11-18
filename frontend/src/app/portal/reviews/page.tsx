import Link from 'next/link';
import {BookOpenText,ClipboardCheck,Search} from 'lucide-react';
import {Card,Empty,PageHead,Tag} from '@/components/workspace/WorkspaceKit';
import {btn} from '@/components/ui';
import {inputCls} from '@/components/form';
import type {ReviewListing} from '@psf/contracts';
import {privateApi,requireWorkspaceUser,WorkspaceQueryError} from '@/lib/account-server';
import {api} from '@/lib/api';
import {workspaceDate} from '@/lib/workspace';
import {WorkspaceTabs} from '@/components/workspace/WorkspaceTabs';
import {StatusBadge} from '@/components/workspace/StatusBadge';
import {SubmissionPagination} from '@/components/workspace/SubmissionPagination';
import {ReviewUndoDecline} from '@/components/workspace/ReviewUndoDecline';
import {REVIEW_DUE_FILTERS,REVIEW_LIST_TABS} from '../../../../../shared/review-list';
export default async function Reviews({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 await requireWorkspaceUser('research.review');const params=await searchParams,query=new URLSearchParams({view:'listing'});
 for(const key of ['q','topic','due','status','page','pageSize'])if(params[key])query.set(key,params[key]!);
 let data:ReviewListing,topics:Awaited<ReturnType<typeof api.topics>>;
 try{[data,topics]=await Promise.all([privateApi<ReviewListing>('/reviews?'+query),api.topics()]);}catch(error){if(!(error instanceof WorkspaceQueryError))throw error;return <section className="workspace-panel"><h1>Check your review filters</h1><p>{error.message}</p><Link className="btn btn-outline" href="/portal/reviews">Clear filters</Link></section>;}
 const {status,q,topic,due}=data.filters,filtered=!!(q||topic||due),topicName=(slug:string)=>topics.find(item=>item.slug===slug)?.name||slug;
 const href=(state:string)=>{const next=new URLSearchParams(query);next.delete('view');next.delete('page');if(state)next.set('status',state);else next.delete('status');return '/portal/reviews?'+next;};
 const pageQuery=new URLSearchParams(query);pageQuery.delete('view');
 const summary = [
  {key:'invited',label:'Invitations',value:data.counts.invited||0},
  {key:'accepted',label:'To review',value:data.counts.accepted||0},
  {key:'submitted',label:'Completed',value:data.counts.submitted||0},
  {key:'declined',label:'Declined',value:data.counts.declined||0},
 ];
 return <>
  <PageHead title="Reviews" desc="Manage your assigned papers and follow each round of peer review." />
  <div className="mb-5 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4" aria-label="Review queue totals">
   {summary.map(item => {
    const selected = status === item.key;
    return <Link prefetch={false} key={item.key} href={href(item.key)} aria-current={selected ? 'page' : undefined} className={'block rounded-[22px] p-4 sm:p-5 transition '+(selected?'bg-brand-800 text-white shadow-lift':'bg-white shadow-soft hover:shadow-lift')}>
     <p className={'text-[13px] font-semibold '+(selected?'text-mint-300':'text-ink-600')}>{item.label}</p>
     <p className="mt-1 font-serif text-[30px] font-semibold tabular-nums">{item.value.toLocaleString('en-GB')}</p>
    </Link>;
   })}
  </div>
  <WorkspaceTabs className="portal-source-tabs" label="Review status" active={status}>{REVIEW_LIST_TABS.map(([key,label])=><Link prefetch={false} key={key} href={href(key)} aria-current={status===key?'page':undefined}>{label}<span>{data.counts[key]||0}</span></Link>)}</WorkspaceTabs>
  <Card>
   <form className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-4" action="/portal/reviews">
    <label className="min-w-0 text-xs font-semibold text-ink-700">Search papers<span className="relative mt-2 block"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-500" aria-hidden/><input className={inputCls+' pl-9'} name="q" type="search" defaultValue={q} maxLength={100} placeholder="Title or reference ID"/></span></label>
    <label className="min-w-0 text-xs font-semibold text-ink-700">Topic<select className={inputCls+' mt-2'} name="topic" defaultValue={topic}><option value="">All topics</option>{data.topics.map(slug=><option value={slug} key={slug}>{topicName(slug)}</option>)}</select></label>
    <label className="min-w-0 text-xs font-semibold text-ink-700">Due date<select className={inputCls+' mt-2'} name="due" defaultValue={due}>{REVIEW_DUE_FILTERS.map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label>
    <label className="min-w-0 text-xs font-semibold text-ink-700">Status<select className={inputCls+' mt-2'} name="status" defaultValue={status}>{REVIEW_LIST_TABS.map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label>
    <input type="hidden" name="pageSize" value={data.pageSize}/>
    <div className="flex flex-wrap gap-2 sm:col-span-2"><button className={btn('primary','md','rounded-full')}>Apply filters</button>{filtered&&<Link prefetch={false} className={btn('secondary','md','rounded-full')} href="/portal/reviews">Clear filters</Link>}</div>
   </form>
  </Card>
  {filtered && <p className="mt-4 text-sm text-ink-600">{data.total} matching {data.total===1?'assignment':'assignments'} · Due dates use Pakistan Standard Time.</p>}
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
        <div className="flex flex-wrap items-center gap-2 text-[12.5px]"><span className="font-mono font-semibold text-ink-600">{paper.code}</span><Tag>Round {review.round}</Tag><Tag tone="violet">Version {review.version}</Tag><StatusBadge status={state}/></div>
        <h2 className="mt-2 font-semibold text-[16px] leading-snug wrap-anywhere">{open?<Link prefetch={false} href={to} className="hover:text-brand-700 hover:underline">{paper.title}</Link>:paper.title}</h2>
        <p className="mt-1 text-[13px] text-ink-600">{paper.type} · {topicName(paper.areaTopic)} · Assigned {workspaceDate(review.createdAt)}</p>
        <p className="mt-1 text-[13px] text-ink-600">{review.dueAt?'Due '+workspaceDate(review.dueAt):'No deadline'}{overdue&&<strong className="ml-2 text-danger-700">Overdue</strong>}{review.recommendation&&<> · Your recommendation: {review.recommendation==='accept'?'Approved':review.recommendation.replaceAll('_',' ')}</>}</p>
        {review.availability.reason&&<p className="mt-1 text-[13px] text-ink-600">{review.availability.reason}</p>}
       </div>
       {open&&<div className="flex flex-wrap gap-2 shrink-0"><Link prefetch={false} href={to} className={btn(!closed&&review.status==='accepted'?'primary':'secondary','md','rounded-full')}><BookOpenText className="size-4" aria-hidden />{closed?'View saved review':review.status==='invited'?'View invitation':review.status==='accepted'?'Write review':'View review'}<span className="sr-only"> · {paper.code}</span></Link></div>}
       {canRequestUndo&&<ReviewUndoDecline id={review.id} title={paper.title}/>}
      </div>
     </li>;
    })}</ul>
    <SubmissionPagination path="/portal/reviews" query={pageQuery.toString()} page={data.page} pages={data.pageCount} pageSize={data.pageSize} total={data.total}/>
   </> : <Card pad={false}><Empty icon={ClipboardCheck} title={filtered?'No matching assignments':status==='invited'?'No invitations':status==='accepted'||status==='resubmitted'?'No reviews to complete':'No reviews here'} desc={filtered?'Try another search or clear your filters.':'When an editor assigns a paper to you, it will appear here with its due date.'} action={filtered?<Link prefetch={false} className={btn('secondary','md','rounded-full')} href="/portal/reviews">Clear filters</Link>:undefined}/></Card>}
  </div>
  <Card title="Reviewing with PSF" className="mt-5">
   <div className="grid gap-4 sm:grid-cols-2 text-sm text-ink-600"><section><h3 className="font-semibold text-ink-900">Before you accept</h3><p className="mt-1">Open an invitation to read the abstract, keywords and word count. Confirm you have no conflict of interest before accepting. Invitations expire after five days.</p></section><section><h3 className="font-semibold text-ink-900">Keep the review anonymous</h3><p className="mt-1">Follow the confidentiality instructions for each paper. Do not include identifying details in comments or annotated files.</p></section></div>
   <p className="mt-4 text-sm text-ink-600">Deadlines are shown in PKT. Reminder emails are scheduled seven days and two days before the deadline, and on the due date.</p>
  </Card>
 </>;
}
