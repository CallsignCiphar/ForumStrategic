/* Server half of the prototype content lists: reads the queue and prepares tabs and filters. */
import {privateApi} from '@/lib/account-server';
import {api} from '@/lib/api';
import {safeWorkspaceDateFilters} from '@/lib/workspace-date-filters';
import type {ManagedContentList} from '@/lib/editorial';
import type {FilterSelect,FilterChoice} from '@/components/proto/ListFilters';
import type {AccountUser} from '@/lib/auth-client';
import {ContentList} from './ContentList';

// The prototype's tabs, expressed as the editorial states each one covers.
const TABS:[string,string[]][]=[
 ['All',[]],
 ['Pending review',['submitted','desk_review','in_review','editor_decision','awaiting_approval','approved','under_review']],
 ['Live',['published','retracted']],
 ['Scheduled',['scheduled']],
 ['Changes requested',['revisions_requested','returned_formatting','minor_edits']],
 ['Inactive',['inactive','pending_reactivation','unpublished','withdrawn']],
 ['Rejected',['rejected']],
 ['Drafts',['draft']],
 ['Deleted',['deleted','removed_ban']],
];
const CURRENT=TABS.slice(1,-1).flatMap(([,states])=>states);
const PASS=['q','kind','topic','subtopic','type','editor','author','category','sort','direction','submittedFrom','submittedTo','publishedFrom','publishedTo','updates','role','country','region','readsMin','readsMax','featured','archive'];

export async function EditorialList({view,user,p}:{view:'editorial'|'articles'|'reports';user:AccountUser;p:Record<string,string|undefined>}){
 const path=view==='reports'?'/admin/reports':'/admin/articles';
 const page=new URLSearchParams();
 for(const name of [...PASS,'status','page'])if(p[name])page.set(name,p[name]!);
 const asked=(p.status||'').split(',').filter(Boolean);
 const active=!asked.length?'All':TABS.find(([label,states])=>label!=='All'&&asked.every(s=>states.includes(s)))?.[0]??'';
 const query=new URLSearchParams(page);
 query.set('family',view);query.set('status',(asked.length?asked:CURRENT).join(','));query.set('pageSize','25');
 if(!p.sort){query.set('sort','date');query.set('direction',p.direction||'asc');}
 const dates=safeWorkspaceDateFilters(query,[['submittedFrom','submittedTo','Submission date'],['publishedFrom','publishedTo','Publication date']]);
 const [data,taxonomy]=await Promise.all([privateApi<ManagedContentList>('/admin/content?'+dates.query),api.taxonomy()]);
 const topics=taxonomy.topics;
 const tabs=TABS.map(([label,states])=>{
  const next=new URLSearchParams(page);next.delete('page');
  if(states.length)next.set('status',states.join(','));else next.delete('status');
  const wanted=states.length?states:CURRENT;
  return {label,href:path+(next.size?'?'+next:''),active:label===active,count:data.counts.filter(c=>wanted.includes(c.status)).reduce((n,c)=>n+c.count,0)};
 });
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi'}).format(new Date());
 const back=(days:number)=>{const date=new Date(today+'T00:00:00Z');date.setUTCDate(date.getUTCDate()-days);return date.toISOString().slice(0,10);};
 const names=new Map<string,number>();
 const editors=data.filterOptions.editors.map(e=>{const seen=(names.get(e.name)||0)+1;names.set(e.name,seen);return {label:seen>1?`${e.name} (${seen})`:e.name,params:{editor:e.id}};});
 const selects:FilterSelect[]=[
  ...view==='editorial'?[{key:'type',label:'Type',options:[{label:'Article',params:{kind:'articles'}},{label:'Report',params:{kind:'reports'}}]}]:[],
  {key:'topic',label:'Topic',options:topics.map(t=>({label:t.name,params:{topic:t.slug}}))},
  {key:'editor',label:'Editor',options:[...editors,{label:'Unassigned',params:{editor:'unassigned'}}]},
  {key:'when',label:'Submitted',options:[{label:'Last 7 days',params:{submittedFrom:back(6)}},{label:'Last 30 days',params:{submittedFrom:back(29)}}]},
 ];
 const sorts:FilterChoice[]=[{label:'Oldest first',params:{}},{label:'Newest first',params:{sort:'date',direction:'desc'}}];
 const rows=data.items.map(item=>({...item,family:item.family as 'articles'|'reports',topicName:topics.find(t=>t.slug===item.areaTopic)?.name||item.areaTopic||'Unclassified'}));
 const exportQuery=new URLSearchParams(dates.query);
 return <>
  {dates.errors.length>0&&<p className="auth-error" role="alert">{dates.errors.join(' ')} Correct the dates to apply this filter.</p>}
  <ContentList view={view} rows={rows} total={data.total} page={data.page} pageCount={data.pageCount} query={page.toString()} exportQuery={exportQuery.toString()} tabs={tabs} selects={selects} sorts={sorts} permissions={user.permissions} canFeature={user.permissions.includes('featured.manage')}/>
 </>;
}
