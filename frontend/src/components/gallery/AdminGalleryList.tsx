"use client";
/* The prototype's staff Gallery screen on the real queue: same tiles, allowance control, tabs, filters, bulk bar and row menu. */
import Link from 'next/link';
import {useEffect,useState,useTransition,type FormEvent} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
import {Clock,Eye,EyeOff,Images,Lock,Pencil,RotateCcw,Trash2,Users} from 'lucide-react';
import clsx from 'clsx';
import {accountApi} from '@/lib/auth-client';
import {GALLERY_STATUS,type GalleryQueue as Queue} from '@/lib/gallery-workspace';
import {formatShortDate} from '@/lib/format';
import {daysSince,initials} from '@/lib/list-format';
import {btn} from '@/components/ui';
import {inputCls} from '@/components/form';
import {DataTable} from '@/components/proto/DataTable';
import {ListFilters,type FilterChoice,type FilterSelect} from '@/components/proto/ListFilters';
import {PillTabs} from '@/components/proto/PillTabs';
import {Pagination} from '@/components/proto/Pagination';
import {RowMenu,type RowMenuItem} from '@/components/proto/RowMenu';
import {toast} from '@/components/proto/toast';
import {Person,Stat,Status,Tag} from '@/components/workspace/WorkspaceKit';
import {WorkspaceDialog} from '@/components/workspace/WorkspaceDialog';

type Photo=Queue['items'][number];
type Kind='assign'|'move_category'|'deactivate'|'delete'|'reactivate'|'restore';
type Ask={kind:Kind;photos:Photo[];trigger:HTMLElement};
export type GallerySetting={version:number;value:{monthlyUploadLimit:number;allowDownloads:boolean}};
const waiting=['pending_review','pending_reactivation'];
const eligible:Record<Kind,{permission:string;test:(p:Photo)=>boolean}>={
 assign:{permission:'gallery.decide',test:p=>!p.deletedAt&&waiting.includes(p.status)},
 move_category:{permission:'gallery.edit_any',test:p=>!p.deletedAt&&p.status!=='approved'&&p.status!=='removed_ban'},
 deactivate:{permission:'gallery.deactivate',test:p=>!p.deletedAt&&p.status==='published'&&p.active},
 delete:{permission:'gallery.delete',test:p=>!p.deletedAt&&p.status!=='removed_ban'},
 reactivate:{permission:'gallery.deactivate',test:p=>!p.deletedAt&&p.status==='published'&&!p.active},
 restore:{permission:'gallery.delete',test:p=>!!p.deletedAt},
};
const label=(p:Photo)=>p.deletedAt?'Deleted':p.status==='published'?p.active?'Live':'Inactive':GALLERY_STATUS[p.status]||p.status;
const day=(value:string)=>formatShortDate(value).replace(/\bSept\b/,'Sep');
const size=(bytes?:number)=>bytes?(bytes/1048576).toFixed(1)+' MB':'';

export function AdminGalleryList({data,permissions,setting,userId,applicationsWaiting}:{data:Queue;permissions:string[];setting:GallerySetting|null;userId:string;applicationsWaiting:number|null}){
 const sp=useSearchParams(),router=useRouter(),[pending,startTransition]=useTransition();
 const [selected,setSelected]=useState<string[]>([]),[ask,setAsk]=useState<Ask|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const queryKey=sp.toString();
 useEffect(()=>{setSelected([]);},[queryKey]);
 useEffect(()=>{const refresh=()=>{if(document.visibilityState==='visible'&&!ask)router.refresh();};const timer=setInterval(refresh,30000);window.addEventListener('focus',refresh);return()=>{clearInterval(timer);window.removeEventListener('focus',refresh);};},[ask,router]);
 // Staff never decide on their own photograph: assigning and reactivating it stay with another editor.
 const can=(kind:Kind,p:Photo)=>permissions.includes(eligible[kind].permission)&&eligible[kind].test(p)&&!(p.ownerId===userId&&(kind==='assign'||kind==='reactivate'));
 const count=(status:string)=>data.counts.find(value=>value.status===status)?.count||0,all=data.counts.reduce((sum,value)=>sum+value.count,0);
 const category=(id:string)=>data.categories.find(entry=>entry.id===id)?.name||'Category unavailable';
 const shown=new URLSearchParams(queryKey),current=shown.get('status')||'all';
 const tab=(value:string,text:string,total?:number)=>{const next=new URLSearchParams(shown);next.delete('page');if(value==='all')next.delete('status');else next.set('status',value);return {label:text,href:'/admin/gallery'+(next.size?'?'+next:''),active:current===value,count:total};};
 // The prototype's five tabs, then the states this platform also records. The rarer ones appear only when they hold something.
 const tabs=[tab('all','All',all),tab('pending_review','Pending review',count('pending_review')),tab('changes_requested','Changes requested',count('changes_requested')),tab('published','Live',count('published')),tab('rejected','Rejected',count('rejected')),tab('inactive','Inactive',count('inactive')),
  ...([['pending_reactivation','Reactivation requests'],['approved','Publishing'],['draft','Drafts'],['withdrawn','Withdrawn'],['unpublished','Unpublished'],['removed_ban','Removed']] as const).filter(([value])=>count(value)>0||current===value).map(([value,text])=>tab(value,text,count(value))),
  tab('deleted','Deleted')];
 const selects:FilterSelect[]=[{key:'category',label:'Category',options:data.categories.map(c=>({label:c.name,params:{category:c.id}}))},{key:'photographer',label:'Photographer',searchable:true,options:data.photographers.map(p=>({label:p.name,params:{photographer:p.id}}))}];
 const sorts:FilterChoice[]=[{label:'Oldest first',params:{}},{label:'Newest first',params:{sort:'newest'}}];
 const selectable=data.items.filter(p=>(['assign','move_category','deactivate','delete'] as Kind[]).some(kind=>can(kind,p)));
 const chosen=selectable.filter(p=>selected.includes(p.id));
 const open=(kind:Kind,photos:Photo[],trigger:HTMLElement)=>{setError('');setAsk({kind,photos,trigger});};
 function menu(p:Photo):RowMenuItem[]{
  const run=(kind:Kind)=>(trigger:HTMLButtonElement)=>open(kind,[p],trigger),href='/admin/gallery/'+p.id;
  return [
   {label:'View',icon:Eye,href},
   ...!p.deletedAt&&permissions.includes('gallery.edit_any')&&['draft','pending_review','changes_requested'].includes(p.status)?[{label:'Edit',icon:Pencil,href}]:[],
   ...can('deactivate',p)?[{label:'Deactivate',icon:EyeOff,run:run('deactivate')}]:[],
   ...can('reactivate',p)?[{label:'Reactivate',icon:RotateCcw,run:run('reactivate')}]:[],
   ...can('restore',p)?[{label:'Restore',icon:RotateCcw,run:run('restore')}]:[],
   ...can('delete',p)?[{label:'Delete',icon:Trash2,danger:true,run:run('delete')}]:[],
   ...p.deletedAt&&permissions.includes('gallery.hard_delete')?[{label:'Delete permanently',icon:Trash2,danger:true,href}]:[],
  ];
 }
 const thumb=(p:Photo,cls:string)=><span className={clsx('relative block shrink-0 aspect-[3/2] rounded-xl overflow-hidden bg-brand-950',cls)}><img src={'/api/v1/admin/gallery/'+p.id+'/preview'} alt="" className="h-full w-full object-cover" loading="lazy"/></span>;
 const rows=data.items.map(p=>({id:p.id,href:'/admin/gallery/'+p.id,label:p.title,cells:{
  thumb:thumb(p,'w-20'),
  t:<span className="flex items-center gap-3 min-w-0">{thumb(p,'hidden md:block w-20 xl:w-24')}<span className="min-w-0"><Link prefetch={false} href={'/admin/gallery/'+p.id} className="block font-semibold text-[14.5px] leading-snug text-ink-900 no-underline wrap-anywhere">{p.title}</Link><span className="block font-mono text-[12px] text-ink-500">{p.reference}</span>{p.assignedTo&&<span className="block text-[12px] text-ink-500">Assigned to {p.assignedTo}</span>}{p.lastError&&<span className="block text-[12px] text-danger-700">Publication needs attention</span>}</span></span>,
  by:p.ownerName?<Person i={initials(p.ownerName)} name={p.ownerName}/>:<span className="text-ink-500">—</span>,
  cat:<Tag>{category(p.categoryId)}</Tag>,
  file:<span className="text-[13px] text-ink-600 whitespace-nowrap">{p.width&&p.height?<>{p.width.toLocaleString('en-GB')} × {p.height.toLocaleString('en-GB')}<br/>{size(p.originalBytes)}</>:'—'}</span>,
  sub:<span className="text-ink-600 text-[13px] whitespace-nowrap">{p.submittedAt?day(p.submittedAt):'Not submitted'}</span>,
  s:<Status s={label(p)}/>,
  act:<span className="inline-flex items-center gap-1.5 justify-end">{!p.deletedAt&&waiting.includes(p.status)&&<Link prefetch={false} href={'/admin/gallery/'+p.id} aria-label={'Review '+p.title} className="hidden xl:inline-flex h-9 px-4 rounded-full bg-brand-800 text-white text-[13px] font-semibold items-center no-underline">Review</Link>}<RowMenu title={p.title} disabled={pending} items={menu(p)}/></span>,
 }}));
 async function confirm(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!ask||busy)return;
  const form=new FormData(event.currentTarget),{kind,photos}=ask,note=String(form.get('note')||'').trim();
  setBusy(true);setError('');
  try{
   if(kind==='reactivate'||kind==='restore')await accountApi('/admin/gallery/'+photos[0].id+'/actions','POST',{action:kind,version:photos[0].version});
   else await accountApi('/admin/gallery/queue-actions','POST',{action:kind,selection:photos.map(({id,version})=>({id,version})),...(kind==='move_category'?{categoryId:form.get('category')}:kind==='delete'?{note}:{})});
   const n=photos.length,what=n===1?'Photo':n+' photos';
   setAsk(null);setSelected([]);
   toast(kind==='assign'?what+' assigned to you':kind==='move_category'?what+' moved':kind==='deactivate'?what+' deactivated':kind==='reactivate'?'Photo reactivated':kind==='restore'?'Photo restored':what+' deleted. You can find '+(n===1?'it':'them')+' under Deleted.');
   startTransition(()=>router.refresh());
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 const one=ask&&ask.photos.length===1?ask.photos[0]:null,what=ask?(one?'this photo':ask.photos.length+' photos'):'';
 const quoted=one?'“'+one.title+'”':'The selected photos';
 const copy:Record<Kind,{title:string;body:string;cta:string}>={
  assign:{title:'Assign '+what+' to you?',body:'You become the named editor for '+(one?'it':'them')+' in the review queue.',cta:'Assign to me'},
  move_category:{title:'Move '+what+' to another category',body:quoted+' will be listed under the category you choose.',cta:'Move'},
  deactivate:{title:'Deactivate '+what+'?',body:quoted+' will be hidden from the public site. Nothing is deleted.',cta:'Deactivate'},
  reactivate:{title:'Reactivate '+what+'?',body:quoted+' will go back to the public gallery. If it needs a second approval, it joins the review queue first.',cta:'Reactivate'},
  restore:{title:'Restore '+what+'?',body:quoted+' leaves Deleted. It stays hidden until it is published again.',cta:'Restore'},
  delete:{title:'Delete '+what+'?',body:quoted+' '+(one?'moves':'move')+' to Deleted and '+(one?'is':'are')+' removed from the site. '+(one?'It is':'They are')+' kept in our records and can be restored.',cta:'Delete'},
 };
 const bulkButton=(text:string,kind:Kind,danger:boolean)=>{const ok=chosen.every(p=>can(kind,p));return <button type="button" disabled={!ok} title={ok?undefined:'Not available for every selected photo.'} onClick={e=>open(kind,chosen,e.currentTarget)} className={clsx('h-9 px-3.5 rounded-full border-0 text-[13px] font-semibold text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',danger?'bg-danger-700 hover:bg-[#9a1d14]':'bg-white/12 hover:bg-white/20')}>{text}</button>;};
 const oldest=data.oldestPendingAt?daysSince(data.oldestPendingAt):null;
 const change=data.viewsPrevious30d?Math.round((data.views30d-data.viewsPrevious30d)/data.viewsPrevious30d*100):null;
 return <>
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
   <Stat label="Waiting for review" value={count('pending_review')+count('pending_reactivation')} icon={Clock} tone="brand" sub={oldest===null?'Nothing waiting':oldest<1?'Oldest today':'Oldest '+oldest+(oldest===1?' day':' days')}/>
   <Stat label="Live photos" value={count('published').toLocaleString('en-GB')} icon={Images}/>
   <Stat label="Photographers" value={data.photographers.length} icon={Users} sub={applicationsWaiting?applicationsWaiting+(applicationsWaiting===1?' application waiting':' applications waiting'):undefined}/>
   <Stat label="Views, 30 days" value={data.views30d.toLocaleString('en-GB')} icon={Eye} delta={change===null?undefined:(change<0?'':'+')+change+'%'}/>
  </div>
  <Allowance setting={setting} limit={data.monthlyUploadLimit??10}/>
  <div className="min-w-0" aria-busy={pending||undefined}>
   <PillTabs items={tabs} label="Photograph status"/>
   <div className="mt-4"><ListFilters search={{placeholder:'Search title, ID or photographer',maxLength:200}} selects={selects} sorts={sorts} count={data.total} noun="photos"/></div>
   {chosen.length>0&&<div role="group" aria-label="Selected photos" className="sticky top-[72px] z-10 mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-brand-900 text-white p-2 pl-4 shadow-pop animate-fade-in">
    <span role="status" className="text-sm font-semibold mr-auto">{chosen.length} selected</span>
    {permissions.includes('gallery.decide')&&bulkButton('Assign to me','assign',false)}
    {permissions.includes('gallery.edit_any')&&bulkButton('Move to category','move_category',false)}
    {permissions.includes('gallery.deactivate')&&bulkButton('Deactivate','deactivate',true)}
    {permissions.includes('gallery.delete')&&bulkButton('Delete','delete',true)}
    <button type="button" onClick={()=>setSelected([])} className="h-9 px-3 rounded-full border-0 bg-transparent text-[13px] font-semibold text-white/70 hover:text-white cursor-pointer">Clear</button>
   </div>}
   <DataTable noun="photos" rows={rows} mobile={{lead:'thumb',title:'t',meta:['s','cat','sub'],end:'act'}}
    selection={selectable.length?{selected,toggle:id=>setSelected(ids=>ids.includes(id)?ids.filter(x=>x!==id):selectable.some(p=>p.id===id)?[...ids,id]:ids),toggleAll:()=>setSelected(chosen.length===selectable.length?[]:selectable.map(p=>p.id))}:undefined}
    cols={[{key:'t',label:'Photo'},{key:'by',label:'Photographer',className:'hidden lg:table-cell'},{key:'cat',label:'Category',className:'hidden lg:table-cell'},{key:'file',label:'File',className:'hidden xl:table-cell'},{key:'sub',label:'Submitted'},{key:'s',label:'Status'},{key:'act',label:'',className:'text-right whitespace-nowrap'}]}/>
   <Pagination path="/admin/gallery" query={shown.toString()} page={data.page} pageCount={data.pageCount} total={data.total} shown={data.items.length} pageSize={24}/>
  </div>
  {ask&&<WorkspaceDialog className="confirmation-dialog" title={copy[ask.kind].title} trigger={ask.trigger} onClose={()=>{if(!busy)setAsk(null);}}>
   <form className="workspace-modal-form" onSubmit={confirm}>
    <div className="workspace-modal-body space-y-4">
     <p className="m-0">{copy[ask.kind].body}</p>
     {ask.kind==='move_category'&&<label className="block text-sm font-semibold">Destination category<select className={inputCls+' mt-2'} name="category" required defaultValue=""><option value="" disabled>Choose a category</option>{(data.uploadCategories??data.categories).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
     {ask.kind==='delete'&&<label className="block text-sm font-semibold">Reason<textarea className={inputCls+' mt-2'} name="note" required minLength={5} maxLength={2000} rows={3}/><small className="mt-1 block font-normal text-ink-500">At least 5 characters. Kept in the activity log.</small></label>}
     {error&&<p className="auth-error" role="alert">{error}</p>}
    </div>
    <footer className="workspace-modal-actions"><button className="btn btn-outline" type="button" data-dialog-cancel disabled={busy} onClick={()=>setAsk(null)}>Cancel</button><button className={ask.kind==='delete'?'btn btn-danger':'btn btn-primary'} disabled={busy}>{busy?'Saving…':copy[ask.kind].cta}</button></footer>
   </form>
  </WorkspaceDialog>}
 </>;
}

/* Monthly allowance, as in the prototype. Only a Super Admin can change it, and each change is logged with a reason. */
function Allowance({setting,limit}:{setting:GallerySetting|null;limit:number}){
 const router=useRouter(),[record,setRecord]=useState(setting),saved=record?.value.monthlyUploadLimit??limit;
 const [value,setValue]=useState(saved),[trigger,setTrigger]=useState<HTMLElement|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{setRecord(setting);setValue(setting?.value.monthlyUploadLimit??limit);},[setting?.version,limit]);
 const clamp=(n:number)=>Math.max(1,Math.min(200,Math.round(n)||1)),changed=value!==saved;
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!record||busy)return;
  const reason=String(new FormData(event.currentTarget).get('reason')||'').trim();
  setBusy(true);setError('');
  try{const next=await accountApi<GallerySetting>('/admin/settings/gallery','PUT',{version:record.version,value:{...record.value,monthlyUploadLimit:value},reason});setRecord(next);setValue(next.value.monthlyUploadLimit);setTrigger(null);toast('Upload allowance saved');router.refresh();}
  catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 const step='size-9 rounded-xl border-0 bg-white ring-1 ring-line-strong font-semibold hover:bg-canvas cursor-pointer disabled:opacity-40';
 const locked=(text:string)=><span className="h-9 px-3.5 rounded-xl bg-canvas ring-1 ring-line text-[14px] font-semibold inline-flex items-center gap-2 text-ink-600 whitespace-nowrap"><Lock className="size-3.5 text-ink-400" aria-hidden/>{text}</span>;
 return <div className="mb-6 bg-white rounded-[22px] shadow-soft px-5 sm:px-6 py-2">
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 border-b border-line">
   <div><p className="m-0 font-semibold text-[14.5px]">Uploads per photographer per month</p><p className="m-0 text-[13px] text-ink-500">Each photographer can upload this many photos a month. Change it here or in Settings.</p></div>
   {record?<div className="flex flex-wrap items-center gap-2 shrink-0">
    <button type="button" aria-label="Decrease" className={step} disabled={value<=1} onClick={()=>setValue(clamp(value-1))}>-</button>
    <input type="number" min={1} max={200} value={value} aria-label="Uploads per photographer per month" onChange={e=>setValue(clamp(Number(e.target.value)))} className="w-16 h-9 rounded-xl border-0 ring-1 ring-line-strong text-center font-semibold tabular-nums outline-none focus:ring-2 focus:ring-brand-400"/>
    <button type="button" aria-label="Increase" className={step} disabled={value>=200} onClick={()=>setValue(clamp(value+1))}>+</button>
    <span className="text-[13px] text-ink-500">photos</span>
    {changed&&<button type="button" className={btn('primary','sm','rounded-full')} onClick={e=>{setError('');setTrigger(e.currentTarget);}}>Save</button>}
   </div>:locked(saved+' photos')}
  </div>
  <div className="flex items-center justify-between gap-4 py-3.5"><p className="m-0 font-semibold text-[14.5px]">Maximum size per photo (fixed)</p>{locked('20 MB')}</div>
  {trigger&&<WorkspaceDialog className="confirmation-dialog" title="Change the upload allowance?" trigger={trigger} onClose={()=>{if(!busy)setTrigger(null);}}>
   <form className="workspace-modal-form" onSubmit={save}>
    <div className="workspace-modal-body space-y-4">
     <p className="m-0">Each photographer will be able to upload {value} photos a month instead of {saved}.</p>
     <label className="block text-sm font-semibold">Reason<textarea className={inputCls+' mt-2'} name="reason" required minLength={5} maxLength={1000} rows={3}/><small className="mt-1 block font-normal text-ink-500">At least 5 characters. Kept in the activity log.</small></label>
     {error&&<p className="auth-error" role="alert">{error}</p>}
    </div>
    <footer className="workspace-modal-actions"><button className="btn btn-outline" type="button" data-dialog-cancel disabled={busy} onClick={()=>setTrigger(null)}>Cancel</button><button className="btn btn-primary" disabled={busy}>{busy?'Saving…':'Save'}</button></footer>
   </form>
  </WorkspaceDialog>}
 </div>;
}
