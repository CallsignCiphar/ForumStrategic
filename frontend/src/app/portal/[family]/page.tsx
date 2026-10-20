import {SubmissionPagination} from '@/components/workspace/SubmissionPagination';
import {TaxonomyFilters} from '@/components/workspace/TaxonomyFilters';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {FilePenLine} from 'lucide-react';
import {privateApi,requireWorkspaceUser,WorkspaceQueryError} from '@/lib/account-server';
import {api} from '@/lib/api';
import {workspaceDate,IN_REVIEW_STATUSES} from '@/lib/workspace';
import {families,familyName,type Family} from '@/lib/submissions';
import {WorkspaceTabs} from '@/components/workspace/WorkspaceTabs';
import {StatusBadge} from '@/components/workspace/StatusBadge';
import {ContentRowActions} from '@/components/workspace/ContentRowActions';
import {TableFilters} from '@/components/workspace/TableFilters';
import '@/styles/content-listings.css';
type Row={reads:number;id:string;type:string;title:string;code:string;status:string;areaTopic:string;areaSub:string|null;updatedAt:string;publishedAt:string|null;publishedSlug:string|null;publishedPostId:string|null};
export default async function MyContent({params,searchParams}:{params:Promise<{family:string}>;searchParams:Promise<Record<string,string|undefined>>}){
 const {family}=await params;if(!families.includes(family as Family))notFound();const f=family as Family;await requireWorkspaceUser(f+'.submit');const p=await searchParams,query=new URLSearchParams({family:f,page:p.page||'1'});
 for(const key of ['q','status','topic','subtopic','from','to','sort','direction','pageSize'])if(p[key])query.set(key,p[key]!);
 let data:{submissions:Row[];total:number;page:number;pageSize:number;pageCount:number;counts:{status:string;count:number}[]};let topics:Awaited<ReturnType<typeof api.topics>>;
 try{[data,topics]=await Promise.all([privateApi<typeof data>('/submissions?'+query),api.topics()]);}catch(error){if(!(error instanceof WorkspaceQueryError))throw error;return <section className="workspace-panel"><h1>Check your filters</h1><p>{error.message}</p><Link className="btn btn-outline" href={'/portal/'+f}>Clear filters</Link></section>;}
 const allCount=data.counts.reduce((n,c)=>n+c.count,0),active=p.status||'',filtered=['q','topic','subtopic','from','to'].some(k=>!!p[k]);
 const href=(status:string,page=1)=>{const next=new URLSearchParams(query);next.delete('family');next.set('page',String(page));next.set('status',status);return '/portal/'+f+'?'+next;};
 const reviewFilter=IN_REVIEW_STATUSES.join(','),tabs=f==='research'?[['','All'],['draft','Drafts'],['submitted','Submitted'],['desk_review','Screening'],['in_review','Under review'],['revisions_requested,returned_formatting,minor_edits','Changes requested'],['editor_decision','Editorial decision'],['awaiting_approval','Awaiting approval'],['published','Published'],['scheduled','Scheduled'],['unpublished','Unpublished'],['rejected','Rejected']]:[['','All'],['published','Live'],['scheduled','Scheduled'],['unpublished','Unpublished'],[reviewFilter,'In review'],['draft','Drafts'],['revisions_requested','Changes requested'],['rejected','Rejected']];
 const sortHref=(sort:string)=>{const next=new URLSearchParams(query);next.delete('family');next.set('sort',sort);next.set('direction',p.sort===sort&&p.direction!=='asc'?'asc':'desc');next.set('page','1');return '/portal/'+f+'?'+next;};
 const sortLabel=(sort:string)=>p.sort===sort?(p.direction==='asc'?' ↑':' ↓'):'';
 return <><div className="workspace-heading"><div><h1>My {f==='research'?'Research':f[0].toUpperCase()+f.slice(1)}</h1><p>Follow your work from the first draft to publication.</p></div><Link className="btn btn-primary" href={'/portal/'+f+'/new'}>{f==='research'?'Submit research':'Write '+familyName[f]}</Link></div>
  <WorkspaceTabs label="Filter by status" active={active}>{tabs.map(([status,label])=><Link key={status} href={href(status)} aria-current={active===status?'page':undefined}>{label}<span>{status?data.counts.filter(c=>status.split(',').includes(c.status)).reduce((n,c)=>n+c.count,0):allCount}</span></Link>)}</WorkspaceTabs>
  <TableFilters module={f} path={'/portal/'+f} label={'My '+f} query={query.toString()}><form className="content-filters"><input type="hidden" name="pageSize" value={data.pageSize}/><div className="workspace-filters">
   <label className="workspace-search">Search your {f}<input name="q" defaultValue={p.q} placeholder="Title or reference" maxLength={100}/></label>
   <label>Status<select name="status" defaultValue={active}>{tabs.map(([status,label])=><option value={status} key={status}>{label}</option>)}</select></label>
   <TaxonomyFilters topics={topics} initialTopic={p.topic} initialSubtopic={p.subtopic}/>

   <label>Updated from<input type="date" name="from" defaultValue={p.from}/></label><label>Updated through<input type="date" name="to" defaultValue={p.to}/></label>
   <label>Sort by<select name="sort" defaultValue={p.sort||'updated'}><option value="updated">Last updated</option><option value="published">Published date</option><option value="reads">Reads</option></select></label><label>Order<select name="direction" defaultValue={p.direction||'desc'}><option value="desc">Descending</option><option value="asc">Ascending</option></select></label>
  </div><p className="small">Date ranges include the whole selected day in Pakistan Standard Time.</p></form></TableFilters>
  {filtered&&<p className="content-table-hint">{data.total} matching items · <Link href={'/portal/'+f}>Clear filters</Link></p>}
  {data.submissions.length?<><div className="workspace-table-wrap" id="my-content-results" tabIndex={0} role="region" aria-label={'Your '+f}><table className="workspace-table contributor-content-table"><thead><tr><th>Title</th><th>Topic / Subtopic</th><th>Status</th><th aria-sort={p.sort==='updated'||!p.sort?p.direction==='asc'?'ascending':'descending':undefined}><Link href={sortHref('updated')}>Last updated{sortLabel('updated')}</Link></th><th aria-sort={p.sort==='published'?p.direction==='asc'?'ascending':'descending':undefined}><Link href={sortHref('published')}>Published{sortLabel('published')}</Link></th><th aria-sort={p.sort==='reads'?p.direction==='asc'?'ascending':'descending':undefined}><Link href={sortHref('reads')}>Reads{sortLabel('reads')}</Link></th><th>Actions</th></tr></thead><tbody>{data.submissions.map(s=>{const topic=topics.find(t=>t.slug===s.areaTopic);return <tr key={s.id}><td><Link className="content-title-truncate" href={'/portal/'+f+'/'+s.id} title={s.title}>{s.title}</Link><small>{s.code}</small></td><td>{topic?.name||s.areaTopic||'Unclassified'}<small>{topic?.subtopics.find(t=>t.slug===s.areaSub)?.name||s.areaSub}</small></td><td><StatusBadge status={s.status}/></td><td>{workspaceDate(s.updatedAt)}</td><td>{s.publishedAt?workspaceDate(s.publishedAt):'—'}</td><td>{s.status==='published'?s.reads.toLocaleString('en-GB'):'—'}</td><td><ContentRowActions item={s} family={f}/></td></tr>;})}</tbody></table></div><SubmissionPagination path={'/portal/'+f} query={query.toString()} page={data.page} pages={data.pageCount} pageSize={data.pageSize} total={data.total}/></>:<section id="my-content-results" tabIndex={-1} className="workspace-panel workspace-empty"><FilePenLine size={32}/><h2>{filtered?'No matching work':allCount?'Nothing here yet':'Your first '+familyName[f]+' starts here'}</h2><p>{filtered?'Try another search or clear the filters.':allCount?'Your work will appear here as it moves through review.':'Create a draft, develop your ideas, and send it to the editorial team when it is ready.'}</p>{!allCount&&!filtered&&<Link className="btn btn-primary" href={'/portal/'+f+'/new'}>{f==='research'?'Start a paper':'Write '+familyName[f]}</Link>}</section>}
 </>;
}
