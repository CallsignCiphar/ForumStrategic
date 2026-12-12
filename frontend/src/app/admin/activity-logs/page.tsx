import Link from 'next/link';
import {notFound} from 'next/navigation';
import {requireWorkspaceUser,privateApi,WorkspaceQueryError} from '@/lib/account-server';
import {PageHead,Person} from '@/components/workspace/WorkspaceKit';
import {DataTable} from '@/components/proto/DataTable';
import {ListFilters,type FilterChoice,type FilterSelect} from '@/components/proto/ListFilters';
import {Pagination} from '@/components/proto/Pagination';
import {QueuedExport} from '@/components/workspace/QueuedExport';
import {LogEntry} from '@/components/workspace/logs/LogEntry';
import {btn} from '@/components/ui';
import {formatPakistanDateTime} from '@/lib/format';
import {initials} from '@/lib/list-format';

type Entry={id:number;logId:string;createdAt:string;actorName:string|null;actorType:string|null;actorRoles:{key:string;name:string}[]|null;action:string;actionLabel:string;targetType:string|null;targetId:string|null;targetLabel:string|null;targetHref?:string|null;url:string|null;method:string|null;ip:string|null;country:string|null;city:string|null;browser:string|null;os:string|null;device:string|null;result:string|null;before:unknown;after:unknown};
type Result={entries:Entry[];total:number;page:number;pageCount:number;pageSize:number;canExport:boolean;selectedUser?:{id:string;name:string;email:string}|null;facets:{actors:{id:string;name:string}[];roles:{key:string;name:string}[];countries:string[];targetTypes:string[]}};
const GROUPS=['auth','users','applications','content','research','newsroom','featured','taxonomy','globe','ads','inbox','cards','cms','settings','analytics','security'];
const LABELS:Record<string,string>={auth:'Authentication',cms:'CMS',globe:'Global Watch',ads:'Advertising'};
const title=(s:string)=>LABELS[s]||s.replace(/_/g,' ').replace(/^./,c=>c.toUpperCase());
const roleName=(name:string)=>/^[a-z ]+$/.test(name)?name.replace(/\b\w/g,c=>c.toUpperCase()):name;
// Filters that only arrive through links from a record's own page.
const LINKED=['targetId','targetType','action','actor','result','ip','country'];
function targetLink(r:Entry){
 if(r.targetHref)return r.targetHref;if(!r.targetId)return null;const id=encodeURIComponent(r.targetId);
 const routes:Record<string,string>={user:'/admin/users/'+id,application:'/admin/applications/'+id,newsroom:'/admin/newsroom/'+id,ad_campaign:'/admin/ads/campaigns/'+id,inbox:'/admin/inbox/'+id,role:'/admin/roles/'+id,id_card:'/admin/id-cards?q='+encodeURIComponent(r.targetLabel||''),category:'/admin/taxonomy/topics',tag:'/admin/taxonomy/tags',featured_placement:'/admin/featured',globe_status:'/admin/global-watch',globe_settings:'/admin/global-watch',settings:'/admin/settings'};
 return routes[r.targetType||'']||null;
}
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 const user=await requireWorkspaceUser('logs.view');if(!user.roles.includes('super_admin')&&!user.platformRoles.some(r=>r.key==='super_admin'))notFound();
 const p=await searchParams,shown=new URLSearchParams();
 for(const key of ['q','user','role','group','from','to','direction','page',...LINKED])if(p[key])shown.set(key,p[key]!);
 const query=new URLSearchParams(shown);query.set('pageSize','25');
 let data:Result;
 try{data=await privateApi<Result>('/admin/activity-logs?'+query);}
 catch(error){if(!(error instanceof WorkspaceQueryError))throw error;return <section className="workspace-panel"><h1>Check your filters</h1><p>{error.message}</p><Link className="btn btn-outline" href="/admin/activity-logs">Clear filters</Link></section>;}
 const seen=new Map<string,number>();
 const people=data.facets.actors.map(a=>{const n=(seen.get(a.name)||0)+1;seen.set(a.name,n);return {label:n>1?`${a.name} (${n})`:a.name,params:{user:a.id}};});
 if(data.selectedUser&&!data.facets.actors.some(a=>a.id===data.selectedUser!.id))people.unshift({label:data.selectedUser.name,params:{user:data.selectedUser.id}});
 const roles=new Map<string,string>();for(const r of data.facets.roles)if(!roles.has(r.key))roles.set(r.key,roleName(r.name));
 const roleSeen=new Set<string>();
 const selects:FilterSelect[]=[
  {key:'user',label:'User',searchable:true,options:[...people,{label:'System',params:{actor:'system'}}]},
  {key:'role',label:'Role',options:[...roles].map(([key,name])=>{const label=roleSeen.has(name)?`${name} (${key})`:name;roleSeen.add(name);return {label,params:{role:key}};})},
  {key:'module',label:'Module',options:GROUPS.map(g=>({label:title(g),params:{group:g}}))},
 ];
 const sorts:FilterChoice[]=[{label:'Newest',params:{}},{label:'Oldest',params:{direction:'asc'}}];
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi'}).format(new Date());
 const exportQuery=new URLSearchParams(shown);for(const key of ['page','direction'])exportQuery.delete(key);
 const linked=LINKED.filter(key=>shown.has(key)&&!(key==='actor'&&shown.get(key)==='system'));
 const cleared=new URLSearchParams(shown);for(const key of [...linked,'page'])cleared.delete(key);
 const rows=data.entries.map(r=>{
  const name=r.actorName||title(r.actorType||'Unknown'),role=r.actorRoles?.length?r.actorRoles.map(v=>roleName(v.name)).join(', '):r.actorType==='system'?'System':r.actorType==='user'?'Roles not recorded':'Not signed in';
  const time=formatPakistanDateTime(r.createdAt,{seconds:true}).replace(/\bSept\b/,'Sep');
  const target=r.targetLabel||r.targetId||'None',ip=r.ip||'Not recorded';
  return {id:String(r.id),cells:{
   t:<span className="text-ink-600 whitespace-nowrap tabular-nums text-[13px]">{time}</span>,
   u:<Person i={initials(name)} name={name} sub={role}/>,
   a:<LogEntry entry={{logId:r.logId,action:r.action,actionLabel:r.actionLabel,time,by:name+', '+role,target,targetHref:targetLink(r),ip,location:[r.city,r.country].filter(Boolean).join(', ')||'Not recorded',device:[r.browser,r.os,r.device].filter(Boolean).join(' · ')||'Not recorded',endpoint:[r.method,r.url].filter(Boolean).join(' ')||'Not recorded',result:r.result?title(r.result):'Not recorded',before:r.before,after:r.after}}/>,
   tg:<span className="text-ink-700 wrap-anywhere">{target}</span>,
   ip:<span className="font-mono text-[12.5px] text-ink-500">{ip}</span>,
  }};
 });
 return <>
  <PageHead title="Activity logs" desc="Read-only and kept from day one. Every action on the platform, with who, what, when, where and from which IP." actions={data.canExport?<QueuedExport kind="ACTIVITY_LOGS" query={exportQuery.toString()} total={data.total} label="Export to Excel" className={btn('secondary','md','rounded-full')}/>:undefined}/>
  <div className="min-w-0">
   <ListFilters search={{placeholder:'Search anything: user, action, target, IP',maxLength:150}} selects={selects} sorts={sorts} dates={{today,from:'from',to:'to'}} count={data.total} noun="entries"/>
   {linked.length>0&&<p className="mt-3 mb-0 text-[13.5px] text-ink-600">Showing activity for one linked record. <Link prefetch={false} className="font-semibold text-brand-700" href={'/admin/activity-logs'+(cleared.size?'?'+cleared:'')}>Show all activity</Link></p>}
   <DataTable noun="entries" rows={rows} mobile={{title:'a',meta:['u','t','tg']}}
    cols={[{key:'t',label:'Time (PKT)'},{key:'u',label:'User'},{key:'a',label:'Action'},{key:'tg',label:'Target',className:'hidden lg:table-cell'},{key:'ip',label:'IP',className:'hidden xl:table-cell'}]}/>
   <Pagination path="/admin/activity-logs" query={shown.toString()} page={data.page} pageCount={data.pageCount} total={data.total} shown={data.entries.length} pageSize={data.pageSize}/>
  </div>
 </>;
}
