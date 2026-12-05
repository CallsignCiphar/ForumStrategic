import Link from 'next/link';
import {notFound} from 'next/navigation';
import {isIP} from 'node:net';
import clsx from 'clsx';
import {Inbox as InboxIcon} from 'lucide-react';
import type {InboxList,InboxDetail,InboxListItem} from '@psf/contracts';
import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
import {initials} from '@/lib/list-format';
import {PillTabs} from '@/components/proto/PillTabs';
import {Initials,PageHead,Tag} from './WorkspaceKit';
import {InboxThread} from './Inbox';
import {InboxSearch} from './InboxSearch';
import {inboxKind,inboxListTime} from './inbox-view';

const sources=[['all','All'],['corrections','Correction'],['advertise','Advertise'],['copyright','Copyright'],['contact','Contact']];
const statusNames:Record<string,string>={new:'New',open:'Open',replied:'Replied',closed:'Closed',spam:'Spam'};
type Params=Record<string,string|string[]|undefined>;
export async function InboxWorkspace({searchParams,selectedId}:{searchParams:Promise<Params>;selectedId?:string}){
 const user=await requireWorkspaceUser('inbox.view'),raw=await searchParams,val=(key:string)=>typeof raw[key]==='string'?raw[key] as string:'';
 if(selectedId&&!/^[0-9a-f-]{36}$/i.test(selectedId))notFound();
 const filters={q:isIP(val('q'))?'':val('q').slice(0,120),ip:val('ip')||(isIP(val('q'))?val('q'):''),source:sources.some(([key])=>key===val('source'))?val('source'):'all',status:Object.keys(statusNames).includes(val('status'))?val('status'):'all',assigned:['me','unassigned'].includes(val('assigned'))?val('assigned'):'all',page:/^\d{1,6}$/.test(val('page'))?String(Math.max(1,Math.min(100000,Number(val('page'))))):'1'};
 const query=new URLSearchParams(Object.entries(filters).filter(([key,value])=>value&&value!=='all'&&!(key==='page'&&value==='1')));
 const data=await privateApi<InboxList>('/admin/inbox?'+query),chosen=selectedId||data.items[0]?.id,canManage=user.permissions.includes('inbox.manage'),canViewIp=user.permissions.includes('users.view_ip');
 const [detail,people]=await Promise.all([chosen?privateApi<InboxDetail>('/admin/inbox/'+chosen):Promise.resolve(null),chosen&&canManage?privateApi<{staff:{id:string;name:string;email:string}[]}>('/admin/inbox/staff'):Promise.resolve({staff:[]})]);
 const href=(path:string,patch:Record<string,string>={})=>{const next=new URLSearchParams(query);for(const [key,value] of Object.entries(patch)){if(value&&value!=='all')next.set(key,value);else next.delete(key);}const text=next.toString();return path+(text?'?'+text:'');};
 const listHref=(patch:Record<string,string>={})=>href('/admin/inbox',patch),threadHref=(item:InboxListItem)=>href('/admin/inbox/'+item.id);
 const unread=data.counts.reduce((total,entry)=>total+entry.unread,0);
 const narrowed=[filters.status!=='all'?statusNames[filters.status]+' messages':'',filters.assigned==='me'?'Assigned to me':filters.assigned==='unassigned'?'Unassigned':''].filter(Boolean).join(' · ');
 return <>
  <PageHead title="Inbox" desc={unread+' unread · '+(data.replyFrom?'replies go from '+data.replyFrom:'email replies are not set up yet')}/>
  <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] xl:grid-cols-[400px_minmax(0,1fr)]">
   <section aria-label="Messages" className={clsx('min-w-0 overflow-hidden rounded-[22px] bg-white shadow-soft',selectedId&&'hidden lg:block')}>
    <div className="space-y-3 border-b border-line p-4">
     <InboxSearch query={query.toString()} value={filters.ip||filters.q} canViewIp={canViewIp}/>
     <PillTabs size="sm" label="Message sources" items={sources.map(([key,label])=>({label,href:listHref({source:key,page:''}),active:filters.source===key}))}/>
     {narrowed&&<p className="m-0 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-canvas px-3.5 py-2 text-[13px] font-semibold">{narrowed}<Link prefetch={false} className="text-brand-700" href={listHref({status:'',assigned:'',page:''})}>Clear</Link></p>}
    </div>
    {data.items.length?<ul className="m-0 list-none divide-y divide-line p-0">{data.items.map(item=>{const kind=inboxKind(item.source),unreadItem=item.status==='new';return <li key={item.id}><Link prefetch={false} href={threadHref(item)} aria-current={item.id===chosen?'true':undefined} className={clsx('flex w-full gap-3 p-4 text-left text-ink-900 no-underline transition',item.id===chosen?'bg-mint-100/60':'hover:bg-canvas')}>
      <Initials i={initials(item.name)} tone={unreadItem?'brand':'grey'}/>
      <span className="min-w-0 flex-1">
       <span className="flex items-center justify-between gap-2"><span className={clsx('truncate text-[14.5px]',unreadItem?'font-bold':'font-semibold')}>{item.name}{unreadItem&&<span className="sr-only"> (unread)</span>}</span><time dateTime={item.createdAt} className="shrink-0 text-[12px] text-ink-500">{inboxListTime(item.createdAt)}</time></span>
       <span className="mt-0.5 block truncate text-[14px]">{item.subject}</span>
       {item.preview&&<span className="block truncate text-[13px] text-ink-500">{item.preview}</span>}
       {canViewIp&&item.ip&&<span className="mt-0.5 block truncate font-mono text-[11.5px] text-ink-400">IP {item.ip}</span>}
       <span className="mt-1.5 inline-block"><Tag tone={kind.tone}>{kind.label}</Tag></span>
      </span>
     </Link></li>;})}</ul>:<div className="px-5 py-10 text-center"><InboxIcon className="mx-auto size-6 text-ink-400" aria-hidden/><p className="mb-0 mt-3 font-semibold">No messages in this view</p><p className="mb-0 mt-1 text-[13.5px] text-ink-500">{query.size?'Try another search or tab.':'New enquiries appear here when a reader sends a form.'}</p></div>}
    {data.pageCount>1&&<nav aria-label="Messages pagination" className="flex items-center justify-between gap-3 border-t border-line p-4 text-[13px] text-ink-500">{data.page>1?<Link prefetch={false} className="font-semibold text-brand-700" href={listHref({page:String(data.page-1)})}>Previous</Link>:<span/>}<span>Page {data.page} of {data.pageCount}</span>{data.page<data.pageCount?<Link prefetch={false} className="font-semibold text-brand-700" href={listHref({page:String(data.page+1)})}>Next</Link>:<span/>}</nav>}
   </section>
   <section aria-label="Selected message" className={clsx('min-w-0 rounded-[22px] bg-white p-5 shadow-soft sm:p-7',!selectedId&&'hidden lg:block')}>
    {detail?<InboxThread key={detail.id} initial={detail} canManage={canManage} staff={people.staff} backHref={listHref()} campaignHref={detail.source==='advertise'&&detail.status!=='spam'&&user.permissions.includes('ads.view')&&user.permissions.includes('ads.manage')?'/admin/ads/campaigns/new?enquiry='+detail.id:undefined}/>:<div className="py-12 text-center"><InboxIcon className="mx-auto size-7 text-ink-400" aria-hidden/><h2 className="mb-0 mt-3 text-[17px] font-semibold">Select a message</h2><p className="mb-0 mt-1 text-[14px] text-ink-500">Open an enquiry to read it and reply.</p></div>}
   </section>
  </div>
 </>;
}
