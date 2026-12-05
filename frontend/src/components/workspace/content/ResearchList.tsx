/* The prototype's "Research papers" screen, on the real editorial queue. */
import Link from 'next/link';
import clsx from 'clsx';
import {privateApi} from '@/lib/account-server';
import {api} from '@/lib/api';
import type {AccountUser} from '@/lib/auth-client';
import type {ManagedContentList} from '@/lib/editorial';
import {STATUS_LABEL} from '@/lib/workspace';
import {safeWorkspaceDateFilters} from '@/lib/workspace-date-filters';
import {ListFilters,type FilterChoice,type FilterSelect} from '@/components/proto/ListFilters';
import {DataTable} from '@/components/proto/DataTable';
import {Pagination} from '@/components/proto/Pagination';
import {PageHead,Status} from '../WorkspaceKit';
import {ContentRowActions} from '../ContentRowActions';
import {ResearchModuleControl} from '../ResearchModuleControl';
import {ResearchQueueSummary} from '../ResearchQueueSummary';

// The prototype's five active stages, then the states that have left the queue.
const STAGES:[string,string[]][]=[
 ['Submitted',['submitted','desk_review']],
 ['Under review',['in_review']],
 ['Revisions requested',['revisions_requested','returned_formatting','minor_edits']],
 ['Editor decision needed',['editor_decision']],
 ['Awaiting final approval',['awaiting_approval','approved']],
];
const CLOSED:[string,string[]][]=[
 ['Published',['published']],['Scheduled',['scheduled']],['Rejected',['rejected']],['Drafts',['draft','unpublished']],
 ['Withdrawn',['withdrawn']],['Retracted',['retracted']],['Inactive',['inactive']],['Reactivation requests',['pending_reactivation']],['Deleted',['deleted']],
];
const ACTIVE=STAGES.flatMap(([,states])=>states);
const PASS=['q','status','review','topic','subtopic','type','editor','author','sort','direction','submittedFrom','submittedTo','publishedFrom','publishedTo','updates','role','country','region','readsMin','readsMax','featured','archive'];

const stageName=(status:string)=>STAGES.find(([,states])=>states.includes(status))?.[0]??STATUS_LABEL[status]??status.replaceAll('_',' ');
const age=(since:string)=>{const days=Math.max(0,Math.floor((Date.now()-new Date(since).getTime())/86400000));return days===0?'Today':days===1?'1 day':days+' days';};

export async function ResearchList({user,p}:{user:AccountUser;p:Record<string,string|undefined>}){
 const path='/admin/research',identities=user.permissions.includes('research.see_identities');
 const page=new URLSearchParams();
 for(const name of [...PASS,'page'])if(p[name])page.set(name,p[name]!);
 const asked=(p.status||'').split(',').filter(Boolean);
 const query=new URLSearchParams(page);
 query.set('family','research');query.set('status',(asked.length?asked:ACTIVE).join(','));query.set('pageSize','25');
 if(!p.sort){query.set('sort','stage');query.set('direction','asc');}
 const dates=safeWorkspaceDateFilters(query,[['submittedFrom','submittedTo','Submission date'],['publishedFrom','publishedTo','Publication date']]);
 const [data,taxonomy]=await Promise.all([privateApi<ManagedContentList>('/admin/content?'+dates.query),api.taxonomy()]);
 const topics=taxonomy.topics;
 const active=data.counts.filter(c=>ACTIVE.includes(c.status)).reduce((total,c)=>total+c.count,0);
 const names=new Map<string,number>();
 const editors=data.filterOptions.editors.map(e=>{const seen=(names.get(e.name)||0)+1;names.set(e.name,seen);return {label:seen>1?`${e.name} (${seen})`:e.name,params:{editor:e.id}};});
 const selects:FilterSelect[]=[
  {key:'stage',label:'Stage',options:[...[...STAGES,...CLOSED].map(([label,states])=>({label,params:{status:states.join(',')}})),{label:'Overdue reviews',params:{review:'overdue'}}]},
  {key:'topic',label:'Category',options:topics.map(t=>({label:t.name,params:{topic:t.slug}}))},
  {key:'editor',label:'Editor',options:[...editors,{label:'Unassigned',params:{editor:'unassigned'}}]},
 ];
 const sorts:FilterChoice[]=[{label:'Longest in stage',params:{}},{label:'Newest',params:{sort:'submitted',direction:'desc'}}];
 const rows=data.items.map(item=>{
  const href=path+(item.kind==='publication'?'/published':'')+'/'+item.id;
  const category=topics.find(t=>t.slug===item.areaTopic)?.name||item.areaTopic||'Unclassified';
  const {done,total,reassignmentNeeded}=item.reviews;
  return {id:item.kind+':'+item.id,href,label:item.title,cells:{
   id:<span className="font-mono text-[12.5px] font-semibold text-ink-600 whitespace-nowrap">{item.code}</span>,
   title:<span className="block min-w-0"><Link prefetch={false} href={href} className="block font-semibold text-[14.5px] leading-snug text-ink-900 no-underline wrap-anywhere">{item.title}</Link><span className="block text-[12.5px] text-ink-500 wrap-anywhere">{item.author||'Identity restricted'} · {category}</span></span>,
   stage:<span className="inline-flex flex-col items-start gap-1"><Status s={stageName(item.status)}/>{item.pendingUpdates>0&&<Link prefetch={false} className="text-[12px] font-semibold text-brand-700" href={href+'#update-requests'}>{item.pendingUpdates} update {item.pendingUpdates===1?'request':'requests'}</Link>}</span>,
   round:item.reviewRound,
   reviews:<span className="inline-flex flex-col text-ink-600"><span className="whitespace-nowrap">{total?`${done} of ${total} in`:'Not assigned'}</span>{reassignmentNeeded>0&&<span className="text-[12px] font-semibold text-danger-700">Reassignment needed</span>}</span>,
   in:<span className={clsx('whitespace-nowrap',item.reviewOverdue?'font-semibold text-danger-700':'text-ink-600')}>{age(item.stageEnteredAt)}{item.reviewOverdue&&' · overdue'}</span>,
   editor:<span className={item.editorName?'text-ink-600':'text-attn-700 font-semibold'}>{item.editorName||'Unassigned'}</span>,
   actions:<ContentRowActions item={item} family="research" admin canFeature={user.permissions.includes('featured.manage')} canAssign={user.permissions.includes('pipeline.assign')}/>,
  }};
 });
 return <>
  <PageHead title="Research papers" desc={`${active.toLocaleString('en-GB')} active ${active===1?'submission':'submissions'} · two reviewers per paper (academic and PSF) · reviews due ${data.reviewDueDays??21} days after invitation`}/>
  {dates.errors.length>0&&<p className="auth-error" role="alert">{dates.errors.join(' ')} Correct the dates to apply this filter.</p>}
  <ResearchModuleControl canManage={user.permissions.includes('settings.manage')&&(user.roles.includes('super_admin')||user.platformRoles.some(role=>role.key==='super_admin'))}/>
  <ResearchQueueSummary counts={data.counts} overdue={data.overdueReviews}/>
  <ListFilters search={{placeholder:identities?'Search title, ID or author':'Search title or ID',maxLength:100}} selects={selects} sorts={sorts} count={data.total} noun={asked.length||p.review?'items':'active'}/>
  <DataTable noun="papers" label="Research papers" rows={rows} mobile={{title:'title',meta:['id','stage','in'],end:'actions'}}
   cols={[{key:'id',label:'ID',className:'hidden lg:table-cell'},{key:'title',label:'Title'},{key:'stage',label:'Stage'},{key:'round',label:'Round',align:'right',className:'hidden xl:table-cell'},{key:'reviews',label:'Reviews',className:'hidden xl:table-cell'},{key:'in',label:'In stage'},{key:'editor',label:'Editor',className:'hidden lg:table-cell'},{key:'actions',label:'',className:'w-16 text-right'}]}/>
  <Pagination path={path} query={page.toString()} page={data.page} pageCount={data.pageCount} total={data.total} shown={rows.length}/>
 </>;
}
