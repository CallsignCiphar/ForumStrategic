import {SubmissionPagination} from '@/components/workspace/SubmissionPagination';
import {TaxonomyFilters} from '@/components/workspace/TaxonomyFilters';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {FilePlus2,FileText,Pencil,Search} from 'lucide-react';
import {Card,Empty,PageHead} from '@/components/workspace/WorkspaceKit';
import {btn} from '@/components/ui';
import {privateApi,requireWorkspaceUser,WorkspaceQueryError} from '@/lib/account-server';
import {api} from '@/lib/api';
import {workspaceDate,IN_REVIEW_STATUSES} from '@/lib/workspace';
import {families,familyName,type Family} from '@/lib/submissions';
import {WorkspaceTabs} from '@/components/workspace/WorkspaceTabs';
import {StatusBadge} from '@/components/workspace/StatusBadge';
import {ContentRowActions} from '@/components/workspace/ContentRowActions';
import {TableFilters} from '@/components/workspace/TableFilters';
import '@/styles/content-listings.css';
type Row={reads:number;id:string;type:string;title:string;code:string;status:string;reportCategory:string|null;areaTopic:string;areaSub:string|null;updatedAt:string;publishedAt:string|null;publishedSlug:string|null;publishedPostId:string|null};
export default async function MyContent({params,searchParams}:{params:Promise<{family:string}>;searchParams:Promise<Record<string,string|undefined>>}){
 const {family}=await params;if(!families.includes(family as Family))notFound();const f=family as Family;await requireWorkspaceUser(f+'.submit');const p=await searchParams,query=new URLSearchParams({family:f,page:p.page||'1'});
 for(const key of ['q','status','topic','subtopic','category','from','to','sort','direction','pageSize'])if(p[key])query.set(key,p[key]!);
 let data:{submissions:Row[];total:number;page:number;pageSize:number;pageCount:number;counts:{status:string;count:number}[]};let taxonomy:Awaited<ReturnType<typeof api.taxonomy>>;
 try{[data,taxonomy]=await Promise.all([privateApi<typeof data>('/submissions?'+query),api.taxonomy()]);}catch(error){if(!(error instanceof WorkspaceQueryError))throw error;return <section className="workspace-panel"><h1>Check your filters</h1><p>{error.message}</p><Link className="btn btn-outline" href={'/portal/'+f}>Clear filters</Link></section>;}
 const topics=taxonomy.topics;
 const allCount=data.counts.filter(c=>c.status!=='deleted').reduce((n,c)=>n+c.count,0),active=p.status||'',filtered=['q','topic','subtopic','category','from','to'].some(k=>!!p[k]);
 const href=(status:string,page=1)=>{const next=new URLSearchParams(query);next.delete('family');next.set('page',String(page));next.set('status',status);return '/portal/'+f+'?'+next;};
 const reviewFilter=IN_REVIEW_STATUSES.join(','),tabs=f==='research'?[['','All'],['draft','Drafts'],['submitted','Submitted'],['desk_review','Screening'],['in_review','Under review'],['revisions_requested,returned_formatting,minor_edits','Changes requested'],['editor_decision','Editorial decision'],['awaiting_approval','Awaiting approval'],['published','Published'],['scheduled','Scheduled'],['unpublished','Unpublished'],['inactive','Inactive'],['pending_reactivation','Reactivation requests'],['rejected','Rejected']]:[['','All'],['draft','Drafts'],[reviewFilter,'In review'],['revisions_requested','Changes requested'],['scheduled','Scheduled'],['published','Live'],['inactive','Inactive'],['rejected','Rejected'],['unpublished','Unpublished'],['pending_reactivation','Reactivation requests'],['deleted','Deleted']];
 const sortHref=(sort:string)=>{const next=new URLSearchParams(query);next.delete('family');next.set('sort',sort);next.set('direction',p.sort===sort?(p.direction==='asc'?'desc':'asc'):sort==='title'?'asc':'desc');next.set('page','1');return '/portal/'+f+'?'+next;};
 const sortLabel=(sort:string)=>p.sort===sort?(p.direction==='asc'?' ↑':' ↓'):'';
 const base='/portal/'+f,newPath=base+'/new';
 const newLabel=f==='research'?'Submit research':f==='reports'?'New report':'Write article';
 const create=<Link prefetch={false} className={btn('primary','md','rounded-full')} href={newPath}><FilePlus2 className="size-4" aria-hidden />{newLabel}</Link>;
 const title=f==='research'?'My Research':f==='reports'?'My Reports':'My Articles';
 const readNote=f==='research'?'Manage your papers and follow each review round.':'Reads are shown for published work.';
 const showFilters=allCount>0||data.counts.some(c=>c.status==='deleted')||filtered||!!active;
 return <>
  <PageHead title={title} desc={<>{allCount.toLocaleString('en-GB')} {allCount===1?familyName[f]:f==='research'?'papers':f} · {readNote}</>} actions={create} />
  {showFilters && <WorkspaceTabs className="portal-source-tabs" label="Filter by status" active={active}>{tabs.map(([status,label])=><Link prefetch={false} key={status} href={href(status)} aria-current={active===status?'page':undefined}>{label}<span>{status?data.counts.filter(c=>status.split(',').includes(c.status)).reduce((n,c)=>n+c.count,0):allCount}</span></Link>)}</WorkspaceTabs>}
  {showFilters && <div className="rounded-[22px] bg-white shadow-soft">
  <div className="flex flex-wrap items-center gap-3 p-4 sm:px-5">
   <form className="flex flex-1 min-w-52 items-center gap-2" action={base}>
    {Array.from(query).filter(([key])=>!['family','page','q'].includes(key)).map(([key,value])=><input key={key} type="hidden" name={key} value={value} />)}
    <label className="relative flex-1 min-w-0"><span className="sr-only">Search your {f}</span><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-500" aria-hidden /><input className="w-full h-11 rounded-xl bg-canvas pl-9 pr-3 text-[15px] ring-1 ring-line" name="q" type="search" defaultValue={p.q} placeholder={f==='research'?'Search papers':'Search my '+f} maxLength={100}/></label>
    <button className={btn('secondary','md','rounded-full')} type="submit">Search</button>
   </form>
  <TableFilters module={f} path={'/portal/'+f} label={'My '+f} query={query.toString()}><form className="content-filters"><input type="hidden" name="pageSize" value={data.pageSize}/><div className="workspace-filters">
   <label className="workspace-search">Search your {f}<input name="q" defaultValue={p.q} placeholder="Title or reference" maxLength={100}/></label>
   <label>Status<select name="status" defaultValue={active}>{tabs.map(([status,label])=><option value={status} key={status}>{label}</option>)}</select></label>
   {f==='reports'&&<label>Category<select name="category" defaultValue={p.category||''}><option value="">All categories</option>{taxonomy.reportCategories.map(c=><option key={c.id} value={c.path.slice('/reports/category/'.length)}>{c.name}</option>)}</select></label>}
   <TaxonomyFilters topics={topics} initialTopic={p.topic} initialSubtopic={p.subtopic}/>

   <label>Updated from<input type="date" name="from" defaultValue={p.from}/></label><label>Updated through<input type="date" name="to" defaultValue={p.to}/></label>
   <label>Sort by<select name="sort" defaultValue={p.sort||'updated'}><option value="title">Title</option><option value="updated">Last updated</option><option value="published">Published date</option><option value="reads">Reads</option></select></label><label>Order<select name="direction" defaultValue={p.direction||'desc'}><option value="desc">Descending</option><option value="asc">Ascending</option></select></label>
  </div><p className="small">Date ranges include the whole selected day in Pakistan Standard Time.</p></form></TableFilters>
  </div>
  {filtered && <p className="px-4 sm:px-5 pb-4 text-sm text-ink-600">{data.total} matching items · <Link prefetch={false} className="font-semibold text-brand-700 hover:underline" href={base}>Clear filters</Link></p>}
  {data.submissions.length > 0 && <div className="portal-source-table-wrap" id="my-content-results" tabIndex={0} role="region" aria-label={'Your '+f}>
   <table className="portal-source-table"><thead><tr>
    {f==='research'&&<th className="portal-list-extra" scope="col">Reference</th>}<th scope="col" aria-sort={p.sort==='title'?p.direction==='asc'?'ascending':'descending':undefined}><Link prefetch={false} href={sortHref('title')}>Title{sortLabel('title')}</Link></th><th className="portal-list-extra" scope="col">{f==='research'?'Stage':'Status'}</th><th className="portal-list-extra" scope="col">Topic / Subtopic</th>{f==='reports'&&<th className="portal-list-extra" scope="col">Category</th>}
    <th className="portal-list-extra" scope="col" aria-sort={p.sort==='updated'||!p.sort?p.direction==='asc'?'ascending':'descending':undefined}><Link prefetch={false} href={sortHref('updated')}>Last updated{sortLabel('updated')}</Link></th>
    <th className="portal-list-extra" scope="col" aria-sort={p.sort==='published'?p.direction==='asc'?'ascending':'descending':undefined}><Link prefetch={false} href={sortHref('published')}>Published{sortLabel('published')}</Link></th>
    <th className="portal-list-extra text-right" scope="col" aria-sort={p.sort==='reads'?p.direction==='asc'?'ascending':'descending':undefined}><Link prefetch={false} href={sortHref('reads')}>Reads{sortLabel('reads')}</Link></th>
    <th scope="col" className="text-right"><span className="sr-only">Actions</span></th>
   </tr></thead><tbody>{data.submissions.map(item => {
    const topic=topics.find(t=>t.slug===item.areaTopic),topicLabel=topic?.name||item.areaTopic||'Unclassified';
    const subtopic=topic?.subtopics.find(t=>t.slug===item.areaSub)?.name||item.areaSub;
    const path=base+'/'+item.id,updated=workspaceDate(item.updatedAt),published=item.publishedAt?workspaceDate(item.publishedAt):null;
    const reads=item.status==='published'?item.reads.toLocaleString('en-GB'):null;
    const editable=['draft','revisions_requested','returned_formatting','minor_edits'].includes(item.status);
    return <tr key={item.id}>
     {f==='research'&&<td className="portal-list-extra font-mono text-xs">{item.code}</td>}
     <th scope="row" className="portal-list-title">{item.status==='deleted'?<span className="block text-[14.5px] font-semibold wrap-anywhere">{item.title}</span>:<Link prefetch={false} className="block text-[14.5px] font-semibold leading-snug text-ink-900 hover:text-brand-700 wrap-anywhere" href={path}>{item.title}</Link>}{f!=='research'&&<small className="portal-list-extra font-normal">{item.code}</small>}
      <div className="portal-list-mobile mt-2 font-normal"><StatusBadge status={item.status}/><p className="mt-1 text-xs text-ink-600">{item.code} · {updated}</p><p className="text-xs text-ink-600">{topicLabel}{subtopic?' · '+subtopic:''}{f==='reports'&&item.reportCategory?' · '+item.reportCategory:''}{published?' · Published '+published:''}{reads!==null?' · '+reads+' reads':''}</p></div>
     </th>
     <td className="portal-list-extra"><StatusBadge status={item.status}/></td><td className="portal-list-extra">{topicLabel}{subtopic&&<small>{subtopic}</small>}</td>{f==='reports'&&<td className="portal-list-extra">{item.reportCategory||'—'}</td>}
     <td className="portal-list-extra">{updated}</td><td className="portal-list-extra">{published||'—'}</td><td className="portal-list-extra text-right tabular-nums">{reads??'—'}</td>
     <td><div className="flex items-center justify-end gap-1.5">{editable&&<Link prefetch={false} className="hidden lg:inline-flex min-h-11 items-center gap-1.5 px-3.5 rounded-full bg-canvas ring-1 ring-line text-[13px] font-semibold hover:bg-mint-100 hover:text-brand-800" href={path+'/edit'}><Pencil className="size-3.5" aria-hidden />Edit<span className="sr-only"> {item.title}</span></Link>}{item.status!=='deleted'&&<ContentRowActions item={item} family={f}/>}</div></td>
    </tr>;
   })}</tbody></table>
  </div>}
  </div>}
  {data.submissions.length ? <SubmissionPagination path={base} query={query.toString()} page={data.page} pages={data.pageCount} pageSize={data.pageSize} total={data.total}/> :
   <div id="my-content-results" tabIndex={-1} className="mt-4"><Card pad={false}><Empty icon={FileText}
    title={filtered?'No matching work':active==='deleted'?'No deleted work':allCount?'Nothing here yet':f==='research'?'No papers yet':f==='reports'?'No reports yet':'No articles yet'}
    desc={filtered?'Try another search or clear the filters.':active==='deleted'?'Deleted drafts stay here until an authorised editor restores them or an administrator permanently deletes them.':allCount?'Your work will appear here as it moves through review.':'Create a draft and send it to the editorial team when it is ready.'}
    action={filtered||allCount||active==='deleted'?undefined:<Link prefetch={false} className={btn('primary','lg','rounded-full')} href={newPath}><FilePlus2 className="size-4" aria-hidden />{f==='research'?'Start a paper':'Write your first '+familyName[f]}</Link>}/></Card></div>}
  {f==='research'&&<p className="mt-4 rounded-2xl bg-mint-100 px-4 py-3 text-sm text-ink-700">Research review involves an academic reviewer and a PSF reviewer. Author visibility follows each paper’s review model.</p>}
 </>;
}
