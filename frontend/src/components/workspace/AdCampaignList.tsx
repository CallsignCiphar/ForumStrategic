"use client";
/* The prototype's Campaigns screen on the real inventory: same tiles, filter bar, table and three-dot menu. */
import Link from 'next/link';
import {useState,useTransition,type FormEvent} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
import {CalendarCheck,Download,Eye,EyeOff,Megaphone,MousePointerClick,Pencil,Percent,RotateCcw,Trash2,X} from 'lucide-react';
import type {AdCampaignList as Data} from '@psf/contracts';
import {accountApi} from '@/lib/auth-client';
import {adCampaignStateLabel,adCtr} from '@/lib/advertising';
import {formatShortDate} from '@/lib/format';
import {inputCls} from '@/components/form';
import {useSensitiveAction} from '@/components/auth/SensitiveAction';
import {DataTable} from '@/components/proto/DataTable';
import {ListFilters,type FilterChoice,type FilterSelect} from '@/components/proto/ListFilters';
import {Pagination} from '@/components/proto/Pagination';
import {RowMenu,type RowMenuItem} from '@/components/proto/RowMenu';
import {toast} from '@/components/proto/toast';
import {Stat,Status} from './WorkspaceKit';
import {WorkspaceDialog} from './WorkspaceDialog';

type Campaign=Data['items'][number];
type Kind='pause'|'resume'|'delete'|'restore'|'hard_delete';
type Ask={kind:Kind;campaign:Campaign;trigger:HTMLElement};
const label=(state:string)=>state==='live'?'Active':state==='paused'?'Deactivated':adCampaignStateLabel(state);
const statuses:[string,string][]=[['Active','live'],['Scheduled','scheduled'],['Ended','ended'],['Draft','draft'],['Deactivated','paused'],['Archived','archived'],['Deleted','deleted']];

export function AdCampaignList({data,slots,permissions}:{data:Data;slots:{key:string;name:string}[];permissions:string[]}){
 const sp=useSearchParams(),router=useRouter(),[pending,startTransition]=useTransition(),security=useSensitiveAction();
 const [ask,setAsk]=useState<Ask|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[typed,setTyped]=useState('');
 const has=(permission:string)=>permissions.includes(permission),manage=has('ads.manage');
 const year=formatShortDate(new Date()).slice(-4);
 const day=(value:string)=>formatShortDate(value,formatShortDate(value).endsWith(year)).replace(/\bSept\b/,'Sep');
 const window_=(c:Campaign)=>c.startsAt&&c.endsAt?day(c.startsAt)+' to '+day(c.endsAt):'Not booked';
 const selects:FilterSelect[]=[{key:'status',label:'Status',options:statuses.map(([text,status])=>({label:text,params:{status}}))},{key:'slot',label:'Slot',options:slots.map(slot=>({label:slot.name,params:{slotKey:slot.key}}))}];
 const sorts:FilterChoice[]=[{label:'Newest',params:{}},{label:'Impressions',params:{sort:'impressions'}},{label:'CTR',params:{sort:'ctr'}}];
 const open=(kind:Kind,campaign:Campaign)=>(trigger:HTMLButtonElement)=>{setError('');setTyped('');setAsk({kind,campaign,trigger});};
 function download(c:Campaign){
  return async()=>{
   toast('Preparing the PDF report…');
   try{
    const response=await fetch('/api/v1/admin/ads/campaigns/'+c.id+'/report?format=pdf',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(45000)});
    if(!response.ok)throw new Error((await response.json().catch(()=>null))?.error?.message||'The report could not be created. Try again.');
    const url=URL.createObjectURL(await response.blob()),a=document.createElement('a');
    a.href=url;a.download=c.number+'-results.pdf';document.body.append(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),60000);
    toast('PDF report downloaded');
   }catch(e){toast((e as Error).message);}
  };
 }
 function menu(c:Campaign):RowMenuItem[]{
  const href='/admin/ads/campaigns/'+c.id,gone=c.status==='deleted';
  return [
   {label:'View',icon:Eye,href:gone?href:href+'/analytics'},
   ...manage&&!gone&&c.status!=='archived'?[{label:'Edit',icon:Pencil,href}]:[],
   ...has('ads.export')&&!gone?[{label:'Download PDF report',icon:Download,run:download(c)}]:[],
   ...manage&&has('ads.deactivate')&&['live','scheduled','ended'].includes(c.status)?[{label:'Deactivate',icon:EyeOff,run:open('pause',c)}]:[],
   ...manage&&has('ads.deactivate')&&c.status==='paused'?[{label:'Reactivate',icon:RotateCcw,run:open('resume',c)}]:[],
   ...gone&&manage&&has('ads.delete')?[{label:'Restore',icon:RotateCcw,run:open('restore',c)}]:[],
   ...!gone&&manage&&has('ads.delete')?[{label:'Delete',icon:Trash2,danger:true,run:open('delete',c)}]:[],
   ...gone&&manage&&has('ads.hard_delete')?[{label:'Delete permanently',icon:Trash2,danger:true,run:open('hard_delete',c)}]:[],
  ];
 }
 const rows=data.items.map(c=>{const href='/admin/ads/campaigns/'+c.id+(c.status==='deleted'?'':'/analytics');return {id:c.id,href,label:c.name,cells:{
  c:<span className="block min-w-0"><Link prefetch={false} href={href} className="block font-semibold text-[14.5px] leading-snug text-ink-900 no-underline wrap-anywhere">{c.name}</Link><span className="block text-[12.5px] text-ink-500">{c.brand} · <span className="font-mono">{c.number}</span></span></span>,
  s:<span className="text-ink-600">{c.slots.length?c.slots.join(', '):'None'}</span>,
  d:<span className="text-ink-600 whitespace-nowrap">{window_(c)}</span>,
  st:<Status s={label(c.status)}/>,
  i:<span className="font-semibold tabular-nums">{c.impressions.toLocaleString('en-GB')}</span>,
  k:<span className="tabular-nums">{c.clicks.toLocaleString('en-GB')}</span>,
  ctr:<span className="tabular-nums">{adCtr(c.impressions,c.ctr)}</span>,
  act:<RowMenu title={c.name} disabled={pending} items={menu(c)}/>,
 }};});
 async function confirm(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!ask||busy)return;
  const {kind,campaign}=ask,reason=String(new FormData(event.currentTarget).get('reason')||'').trim();
  if(reason.length<5){setError('Give a reason of at least 5 characters.');return;}
  setBusy(true);setError('');
  try{
   const proof=kind==='hard_delete'?await security.verify('bulk-hard-delete:ads'):undefined;
   await accountApi('/admin/ads/campaigns/'+campaign.id+'/status','POST',{version:campaign.version,action:kind,reason,...kind==='hard_delete'?{confirmation:typed}:{}},undefined,proof?{'x-psf-reauth':proof}:undefined);
   setAsk(null);
   toast(kind==='pause'?'Campaign deactivated':kind==='resume'?'Campaign reactivated':kind==='restore'?'Campaign restored':kind==='hard_delete'?'Campaign permanently deleted':'Campaign deleted. You can find it under Deleted.');
   startTransition(()=>router.refresh());
  }catch(e){if((e as Error).name!=='AbortError')setError((e as Error).message);}finally{setBusy(false);}
 }
 const copy:Record<Kind,{title:string;body:(name:string)=>string;cta:string}>={
  pause:{title:'Deactivate this campaign?',body:name=>`“${name}” stops showing on the public site. Nothing is deleted and its booked slots are kept.`,cta:'Deactivate'},
  resume:{title:'Reactivate this campaign?',body:name=>`“${name}” can show on the public site again during its booked dates.`,cta:'Reactivate'},
  delete:{title:'Delete this campaign?',body:name=>`“${name}” moves to Deleted and stops showing. It is kept in our records with its booked slots, and can be restored or deleted permanently later.`,cta:'Delete'},
  restore:{title:'Restore this campaign?',body:name=>`“${name}” leaves Deleted and returns to its previous status.`,cta:'Restore'},
  hard_delete:{title:'Delete this campaign permanently?',body:name=>`“${name}”, its bookings and the creative files only it uses are erased and cannot be restored. The activity log keeps a record that it was deleted. Type DELETE to confirm.`,cta:'Delete permanently'},
 };
 const summary=data.summary,change=(now:number,before:number)=>{if(!before)return undefined;const n=Math.round((now-before)/before*100);return (n<0?'':'+')+n+'%';};
 const query=new URLSearchParams(sp.toString());
 // Links from the overview and search can narrow the list in ways the prototype bar has no control for.
 const narrowed=[sp.get('ending')==='7'?'Ending within 7 days':'',sp.get('brand')?'Brand: '+sp.get('brand'):''].filter(Boolean);
 const cleared=new URLSearchParams(query);cleared.delete('ending');cleared.delete('brand');cleared.delete('page');
 return <>
  <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 mb-6">
   <Stat label="Active campaigns" value={summary.active.toLocaleString('en-GB')} icon={Megaphone} tone="brand"/>
   <Stat label="Impressions, 30 days" value={summary.impressions30d.toLocaleString('en-GB')} delta={change(summary.impressions30d,summary.impressionsPrevious30d)} icon={Eye}/>
   <Stat label="Clicks, 30 days" value={summary.clicks30d.toLocaleString('en-GB')} delta={change(summary.clicks30d,summary.clicksPrevious30d)} icon={MousePointerClick}/>
   <Stat label="CTR" value={adCtr(summary.impressions30d,summary.impressions30d?summary.clicks30d/summary.impressions30d*100:0)} icon={Percent}/>
   <Stat label="Slots booked this month" value={summary.slotsBookedPercent+'%'} icon={CalendarCheck}/>
  </div>
  <div className="min-w-0" aria-busy={pending||undefined}>
   <ListFilters search={{placeholder:'Search campaigns',maxLength:120}} selects={selects} sorts={sorts} count={data.total} noun="campaigns"/>
   {narrowed.length>0&&<p className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-ink-600">{narrowed.map(text=><span key={text} className="inline-flex h-7 items-center rounded-full bg-brand-50 px-3 font-semibold text-brand-800">{text}</span>)}<Link prefetch={false} href={'/admin/ads/campaigns'+(cleared.size?'?'+cleared:'')} className="inline-flex items-center gap-1 font-semibold"><X className="size-3.5" aria-hidden/>Clear</Link></p>}
   <DataTable noun="campaigns" rows={rows} mobile={{title:'c',meta:['st','d','i','ctr'],end:'act'}}
    cols={[{key:'c',label:'Campaign'},{key:'s',label:'Slots',className:'hidden lg:table-cell'},{key:'d',label:'Dates'},{key:'st',label:'Status'},{key:'i',label:'Impressions',align:'right'},{key:'k',label:'Clicks',align:'right',className:'hidden xl:table-cell'},{key:'ctr',label:'CTR',align:'right'},{key:'act',label:'',className:'w-16 text-right'}]}/>
   <Pagination path="/admin/ads/campaigns" query={query.toString()} page={data.page} pageCount={data.pageCount} total={data.total} shown={data.items.length} pageSize={data.pageSize}/>
  </div>
  {ask&&<WorkspaceDialog className="confirmation-dialog" title={copy[ask.kind].title} trigger={ask.trigger} onClose={()=>{if(!busy)setAsk(null);}}>
   <form className="workspace-modal-form" onSubmit={confirm}>
    <div className="workspace-modal-body space-y-4">
     <p className="m-0">{copy[ask.kind].body(ask.campaign.name)}</p>
     <label className="block text-sm font-semibold">Reason<textarea className={inputCls+' mt-2'} name="reason" required minLength={5} maxLength={ask.kind==='hard_delete'?2000:500} rows={3}/><small className="mt-1 block font-normal text-ink-500">At least 5 characters. Kept in the activity log.</small></label>
     {ask.kind==='hard_delete'&&<label className="block text-sm font-semibold">Type DELETE to confirm<input className={inputCls+' mt-2 font-mono'} value={typed} onChange={e=>setTyped(e.target.value)} autoComplete="off"/></label>}
     {error&&<p className="auth-error" role="alert">{error}</p>}
    </div>
    <footer className="workspace-modal-actions"><button className="btn btn-outline" type="button" data-dialog-cancel disabled={busy} onClick={()=>setAsk(null)}>Cancel</button><button className={['delete','hard_delete'].includes(ask.kind)?'btn btn-danger':'btn btn-primary'} disabled={busy||ask.kind==='hard_delete'&&typed!=='DELETE'}>{busy?'Saving…':copy[ask.kind].cta}</button></footer>
   </form>
  </WorkspaceDialog>}
  {security.dialog}
 </>;
}
