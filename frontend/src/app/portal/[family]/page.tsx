import Link from 'next/link';
import {notFound} from 'next/navigation';
import {EyeOff,FilePlus2,FileText,PenLine,Send} from 'lucide-react';
import {Card,Empty,Note,PageHead} from '@/components/workspace/WorkspaceKit';
import {MyList,type MyRow} from '@/components/workspace/content/MyList';
import type {FilterChoice,FilterSelect} from '@/components/proto/ListFilters';
import {btn} from '@/components/ui';
import {privateApi,requireWorkspaceUser,WorkspaceQueryError} from '@/lib/account-server';
import {api} from '@/lib/api';
import {CHANGE_STATUSES,PENDING_STATUSES} from '@/lib/content-status';
import {families,familyName,type Family} from '@/lib/submissions';

const INACTIVE=['inactive','pending_reactivation','unpublished'];
const DELETED=['deleted','removed_ban'];
// The prototype's tabs, expressed as the states each one covers.
const TABS:Record<Family,[string,string[]][]>={
 articles:[['All',[]],['Drafts',['draft']],['Pending review',PENDING_STATUSES],['Changes requested',CHANGE_STATUSES],['Scheduled',['scheduled']],['Live',['published','retracted']],['Inactive',[...INACTIVE,'withdrawn']],['Rejected',['rejected']],['Deleted',DELETED]],
 reports:[['All',[]],['Drafts',['draft']],['Pending review',[...PENDING_STATUSES,'scheduled']],['Changes requested',CHANGE_STATUSES],['Live',['published','retracted']],['Inactive',[...INACTIVE,'withdrawn']],['Rejected',['rejected']],['Deleted',DELETED]],
 research:[['All',[]],['Drafts',['draft']],['In progress',[...PENDING_STATUSES,...CHANGE_STATUSES,'scheduled']],['Published',['published','retracted']],['Inactive',INACTIVE],['Rejected',['rejected']],['Withdrawn',['withdrawn']],['Deleted',DELETED]],
};
type Row=Omit<MyRow,'topicName'>&{areaTopic:string};
type Data={submissions:Row[];total:number;page:number;pageSize:number;pageCount:number;counts:{status:string;count:number}[]};

export default async function MyContent({params,searchParams}:{params:Promise<{family:string}>;searchParams:Promise<Record<string,string|undefined>>}){
 const {family}=await params;if(!families.includes(family as Family))notFound();const f=family as Family;await requireWorkspaceUser(f+'.submit');
 const p=await searchParams,shown=new URLSearchParams();
 for(const key of ['q','status','topic','category','sort','direction','page'])if(p[key])shown.set(key,p[key]!);
 const query=new URLSearchParams(shown);query.set('family',f);query.set('page',p.page||'1');query.set('pageSize','25');
 const base='/portal/'+f,tabsFor=TABS[f];
 const current=tabsFor.flatMap(([label,states])=>label==='Deleted'?[]:states);
 let data:Data,taxonomy:Awaited<ReturnType<typeof api.taxonomy>>;
 try{[data,taxonomy]=await Promise.all([privateApi<Data>('/submissions?'+query),api.taxonomy()]);}catch(error){if(!(error instanceof WorkspaceQueryError))throw error;return <section className="workspace-panel"><h1>Check your filters</h1><p>{error.message}</p><Link className="btn btn-outline" href={base}>Clear filters</Link></section>;}
 const count=(states:string[])=>data.counts.filter(c=>states.includes(c.status)).reduce((n,c)=>n+c.count,0);
 const allCount=count(current),asked=(p.status||'').split(',').filter(Boolean),filtered=['q','topic','category'].some(k=>!!p[k]);
 const active=!asked.length?'All':tabsFor.find(([label,states])=>label!=='All'&&asked.every(s=>states.includes(s)))?.[0]??'';
 const tabs=tabsFor.map(([label,states])=>{
  const next=new URLSearchParams(shown);next.delete('page');
  if(states.length)next.set('status',states.join(','));else next.delete('status');
  return {label,href:base+(next.size?'?'+next:''),active:label===active,count:states.length?count(states):allCount};
 });
 const selects:FilterSelect[]=[f==='reports'
  ?{key:'category',label:'Category',options:taxonomy.reportCategories.map(c=>({label:c.name,params:{category:c.path.slice('/reports/category/'.length)}}))}
  :{key:'topic',label:f==='research'?'Category':'Topic',options:taxonomy.topics.map(t=>({label:t.name,params:{topic:t.slug}}))}];
 const sorts:FilterChoice[]=f==='research'
  ?[{label:'Last updated',params:{}},{label:'Stage',params:{sort:'stage',direction:'asc'}}]
  :[{label:'Last updated',params:{}},{label:'Most read',params:{sort:'reads',direction:'desc'}},{label:'Title A to Z',params:{sort:'title',direction:'asc'}}];
 const rows:MyRow[]=data.submissions.map(({areaTopic,...row})=>({...row,topicName:taxonomy.topics.find(t=>t.slug===areaTopic)?.name||areaTopic||'Not set'}));
 const title=f==='research'?'My Research':f==='reports'?'My Reports':'My Articles';
 const unit=f==='research'?(allCount===1?'submission':'submissions'):(allCount===1?familyName[f]:f);
 const newLabel=f==='research'?'New submission':f==='reports'?'New report':'Write article';
 const CreateIcon={articles:PenLine,reports:FilePlus2,research:Send}[f];
 const nothingYet=!allCount&&!count(DELETED)&&!filtered&&!asked.length;
 return <>
  <PageHead title={title} desc={<>{allCount.toLocaleString('en-GB')} {unit}{f==='articles'&&' · reads counted once per IP per article within 24 hours'}</>} actions={<Link prefetch={false} className={btn('primary','md','rounded-full')} href={base+'/new'}><CreateIcon className="size-4" aria-hidden/>{newLabel}</Link>}/>
  {nothingYet?<Card pad={false}><Empty icon={FileText}
    title={f==='research'?'No papers yet':f==='reports'?'No reports yet':'No articles yet'}
    desc={f==='articles'?'Articles you write appear here with their review status. Drafts save automatically.':f==='reports'?'Reports cover Pakistan Strategic Forum events and briefs. Each needs a PDF and a short summary.':'Create a draft and send it to the editorial team when it is ready.'}
    action={<Link prefetch={false} className={btn('primary','lg','rounded-full')} href={base+'/new'}><FilePlus2 className="size-4" aria-hidden/>{f==='research'?'Start a paper':'Write your first '+familyName[f]}</Link>}/></Card>
  :<MyList family={f} rows={rows} total={data.total} page={data.page} pageCount={data.pageCount} pageSize={data.pageSize} query={shown.toString()} tabs={tabs} selects={selects} sorts={sorts}/>}
  {f==='research'&&<div className="mt-6"><Note icon={EyeOff} title="Two reviewers for every paper">For new peer-reviewed submissions, Reviewer 1 is an academic reviewer and Reviewer 2 is a PSF reviewer. You see their comments under those labels.</Note></div>}
 </>;
}
