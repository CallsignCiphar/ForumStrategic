import { PageHead } from './WorkspaceKit';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {isIP} from 'node:net';
import {Inbox as InboxIcon,Table2} from 'lucide-react';
import type {InboxList,InboxDetail,InboxListItem} from '@psf/contracts';
import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
import {workspaceDate} from '@/lib/workspace';
import {InboxThread} from './Inbox';
import {InboxSearch} from './InboxSearch';
import {WorkspaceTabs} from './WorkspaceTabs';
import {InboxTable} from './InboxTable';
import '@/styles/inbox.css';
const sources=[['all','All'],['corrections','Corrections'],['advertise','Advertise'],['copyright','Copyright'],['contact','Contact']];
type Params=Record<string,string|string[]|undefined>;
export async function InboxWorkspace({searchParams,selectedId}:{searchParams:Promise<Params>;selectedId?:string}){
 const user=await requireWorkspaceUser('inbox.view'),raw=await searchParams,val=(key:string)=>typeof raw[key]==='string'?raw[key] as string:'';
 const conversationQuery=new URLSearchParams(Object.entries(raw).flatMap(([key,value])=>key!=='layout'&&typeof value==='string'?[[key,value]]:[]));
 if(val('layout')==='table'&&!selectedId)return <><div className="inbox-layout-switch"><Link className="btn btn-outline" href={"/admin/inbox?"+conversationQuery}><InboxIcon size={16} aria-hidden/>Conversation view</Link></div><InboxTable searchParams={searchParams}/></>;
 if(selectedId&&!/^[0-9a-f-]{36}$/i.test(selectedId))notFound();
 const filters={q:isIP(val('q'))?'':val('q').slice(0,120),ip:val('ip')||(isIP(val('q'))?val('q'):''),source:sources.some(([key])=>key===val('source'))?val('source'):'all',status:['new','open','replied','closed','spam'].includes(val('status'))?val('status'):'all',assigned:['me','unassigned'].includes(val('assigned'))?val('assigned'):'all',pageSize:['25','50','100'].includes(val('pageSize'))?val('pageSize'):'25',page:/^\d{1,6}$/.test(val('page'))?String(Math.max(1,Math.min(100000,Number(val('page'))))):'1'};
 const query=new URLSearchParams(filters),data=await privateApi<InboxList>('/admin/inbox?'+query),chosen=selectedId||data.items[0]?.id,canManage=user.permissions.includes('inbox.manage');
 const [detail,people]=await Promise.all([chosen?privateApi<InboxDetail>('/admin/inbox/'+chosen):Promise.resolve(null),chosen&&canManage?privateApi<{staff:{id:string;name:string;email:string}[]}>('/admin/inbox/staff'):Promise.resolve({staff:[]})]);
 const listHref=(patch:Record<string,string>={})=>'/admin/inbox?'+new URLSearchParams({...filters,...patch}),threadHref=(item:InboxListItem)=>'/admin/inbox/'+item.id+'?'+query;
 const unread=data.counts.reduce((total,entry)=>total+entry.unread,0);
 return <>{selectedId&&<h1 className="sr-only lg:hidden">Inbox message</h1>}
 <div className={"inbox-workspace-heading"+(selectedId?" inbox-message-heading":"")}>
  <PageHead title="Inbox" desc={unread+' unread · Public enquiries, corrections, advertising and rights correspondence'}
   actions={<Link href={listHref({layout:'table'})} prefetch={false} className="btn btn-outline"><Table2 size={16} aria-hidden/>Table, filters and export</Link>}/>
 </div>
 <div className={'inbox-workspace'+(selectedId?' inbox-has-selection':'')}>
  <section className="inbox-message-list" aria-label="Messages"><div className="inbox-list-header"><InboxSearch query={query.toString()} value={filters.ip||filters.q} canViewIp={user.permissions.includes('users.view_ip')}/><WorkspaceTabs label="Message sources" active={filters.source} className="inbox-source-tabs">{sources.map(([key,label])=><Link key={key} href={listHref({source:key,page:'1'})} aria-current={filters.source===key?'page':undefined}>{label}{(key==='all'?data.counts.reduce((n,c)=>n+c.unread,0):data.counts.find(c=>c.source===key)?.unread||0)>0&&<span className="inbox-unread-count">{key==='all'?data.counts.reduce((n,c)=>n+c.unread,0):data.counts.find(c=>c.source===key)?.unread}</span>}</Link>)}</WorkspaceTabs></div>
  {data.items.length?<ul className="inbox-cards">{data.items.map(item=><li key={item.id}><Link href={threadHref(item)} className={'inbox-card'+(item.status==='new'?' is-unread':'')} aria-current={item.id===chosen?'page':undefined}><span className="inbox-initials" aria-hidden>{item.name.trim().split(/\s+/).map(s=>s[0]).slice(0,2).join('')}</span><div className="inbox-card-body"><div className="inbox-card-meta"><strong>{item.name}</strong><time dateTime={item.createdAt}>{workspaceDate(item.createdAt)}</time></div><p className="inbox-card-subject">{item.subject}</p>{item.preview&&<p className="inbox-card-preview">{item.preview}</p>}{user.permissions.includes('users.view_ip')&&<p className="inbox-card-ip">IP {item.ip||'Not available or expired'}</p>}<div className="inbox-card-tags"><span className={'inbox-source inbox-source-'+item.source}>{sources.find(([key])=>key===item.source)?.[1]}</span><span className={'inbox-status inbox-status-'+item.status}>{item.status[0].toUpperCase()+item.status.slice(1)}</span></div></div></Link></li>)}</ul>:<div className="workspace-empty"><InboxIcon size={28} aria-hidden/><h2>No messages in this view</h2><p>{filters.q||filters.ip||filters.source!=='all'||filters.status!=='all'?'Try another search or clear the filters.':'New enquiries appear here when a reader sends a form.'}</p>{(filters.q||filters.ip||filters.source!=='all'||filters.status!=='all')&&<Link className="text-link" href="/admin/inbox">Clear filters</Link>}</div>}
  <div className="inbox-list-pagination"><p>{data.total} message{data.total===1?'':'s'} · Page {data.page} of {data.pageCount}</p><nav aria-label="Messages pagination">{data.page>1&&<Link className="btn btn-outline" href={listHref({page:String(data.page-1)})}>Previous</Link>}{data.page<data.pageCount&&<Link className="btn btn-outline" href={listHref({page:String(data.page+1)})}>Next</Link>}</nav></div>
  </section>
  <div className="inbox-selected-message">{detail?<><InboxThread key={detail.id} initial={detail} canManage={canManage} staff={people.staff} backHref={listHref()} campaignHref={detail.source==='advertise'&&detail.status!=='spam'&&user.permissions.includes('ads.view')&&user.permissions.includes('ads.manage')?'/admin/ads/campaigns/new?enquiry='+detail.id:undefined} embedded/></>:<section className="workspace-panel workspace-empty"><InboxIcon size={32} aria-hidden/><h2>Select a message</h2><p>Open an enquiry to read it and manage the conversation.</p></section>}</div>
 </div></>;
}
