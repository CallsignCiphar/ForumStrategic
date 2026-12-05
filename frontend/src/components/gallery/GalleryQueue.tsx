"use client";
/* The prototype's "My Contributions": stat tiles, status pills and photo cards with a three-dot menu, on the real records. */
import Link from 'next/link';
import {useEffect,useState,useTransition,type FormEvent} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
import {Clock,Download,Eye,EyeOff,Images,Info,Pencil,RotateCcw,Trash2,Undo2,Upload} from 'lucide-react';
import {Empty,Note,Stat,Status} from '@/components/workspace/WorkspaceKit';
import {GALLERY_STATUS,type GalleryQueue as Queue} from '@/lib/gallery-workspace';
import {formatShortDate} from '@/lib/format';
import {btn} from '@/components/ui';
import {accountApi} from '@/lib/auth-client';
import {PillTabs} from '@/components/proto/PillTabs';
import {Pagination} from '@/components/proto/Pagination';
import {RowMenu,type RowMenuItem} from '@/components/proto/RowMenu';
import {toast} from '@/components/proto/toast';
import {WorkspaceDialog} from '@/components/workspace/WorkspaceDialog';

export function GalleryStatus({status,active,deleted}:{status:string;active:boolean;deleted?:boolean}){
 const text=deleted?'Deleted':!active&&status==='published'?'Inactive':GALLERY_STATUS[status]||status;
 const colour=deleted||status==='rejected'||status==='removed_ban'?'bg-danger-50 text-danger-700':status==='published'&&active?'bg-mint-100 text-brand-800':status==='changes_requested'||status==='pending_review'?'bg-attn-50 text-attn-700':'bg-canvas text-ink-700';
 return <span className={'inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold '+colour}>{text}</span>;
}

type Photo=Queue['items'][number];
type Action='withdraw'|'deactivate'|'delete'|'reopen'|'reactivate'|'restore';
const day=(value:string)=>formatShortDate(value).replace(/\bSept\b/,'Sep');
const label=(p:Photo)=>p.deletedAt?'Deleted':p.status==='published'?p.active?'Live':'Inactive':GALLERY_STATUS[p.status]||p.status;
const editable=(p:Photo)=>!p.deletedAt&&['draft','changes_requested'].includes(p.status);
const DONE:Record<Action,string>={withdraw:'Photograph withdrawn',deactivate:'Photograph deactivated',delete:'Moved to deleted items',reopen:'Reopened as a draft',reactivate:'Reactivation requested',restore:'Photograph restored'};
const CONFIRM:Partial<Record<Action,{title:string;cta:string;body:(p:Photo)=>string}>>={
 withdraw:{title:'Withdraw this photograph?',cta:'Withdraw',body:()=>'Review will stop. You can reopen this photograph as a draft and submit it again.'},
 deactivate:{title:'Deactivate this photograph?',cta:'Deactivate',body:()=>'Public access will end. The private record remains available for review or restoration.'},
 delete:{title:'Delete this photograph?',cta:'Delete',body:p=>(p.publishedAt?'Public access will end. ':'')+'It moves to Deleted, where you can restore it.'},
};

export function GalleryQueue({initial}:{initial:Queue}){
 const params=useSearchParams(),router=useRouter(),[pending,startTransition]=useTransition();
 const [ask,setAsk]=useState<{action:Action;photo:Photo;trigger:HTMLElement}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{const refresh=()=>{if(document.visibilityState==='visible'&&!ask&&!pending)router.refresh();};const timer=setInterval(refresh,30000);window.addEventListener('focus',refresh);return()=>{clearInterval(timer);window.removeEventListener('focus',refresh);};},[ask,pending,router]);
 const count=(status:string)=>initial.counts.find(value=>value.status===status)?.count||0,all=initial.counts.reduce((sum,value)=>sum+value.count,0);
 const shown=new URLSearchParams(params.toString()),current=shown.get('status')||'all';
 const tab=(value:string,text:string,total?:number)=>{const next=new URLSearchParams(shown);next.delete('page');if(value==='all')next.delete('status');else next.set('status',value);return {label:text,href:'/portal/contributions'+(next.size?'?'+next:''),active:current===value,count:total};};
 // The prototype's five tabs, then the states this platform also records, shown only when they hold something.
 const tabs=[tab('all','All',all),tab('published','Live',count('published')),tab('pending_review','Pending review',count('pending_review')),tab('changes_requested','Changes requested',count('changes_requested')),tab('rejected','Rejected',count('rejected')),
  ...([['draft','Drafts'],['inactive','Inactive'],['pending_reactivation','Reactivation requests'],['approved','Publishing'],['withdrawn','Withdrawn'],['unpublished','Unpublished'],['removed_ban','Removed']] as const).filter(([value])=>count(value)>0||current===value).map(([value,text])=>tab(value,text,count(value))),
  tab('deleted','Deleted')];
 async function run(action:Action,photo:Photo){
  if(busy)return;setBusy(true);setError('');
  try{await accountApi('/me/photos/'+photo.id+'/actions','POST',{action,version:photo.version});setAsk(null);toast(DONE[action]);startTransition(()=>router.refresh());}
  catch(e){const message=(e as Error).message;if(CONFIRM[action])setError(message);else toast(message);}
  finally{setBusy(false);}
 }
 const menu=(p:Photo):RowMenuItem[]=>{
  const act=(action:Action)=>(trigger:HTMLButtonElement)=>{if(CONFIRM[action]){setError('');setAsk({action,photo:p,trigger});}else void run(action,p);};
  return [
   {label:'View',icon:Eye,href:'/portal/contributions/'+p.id},
   ...editable(p)?[{label:'Edit',icon:Pencil,href:'/portal/contributions/upload?edit='+p.id}]:[],
   ...!p.deletedAt&&['pending_review','changes_requested'].includes(p.status)?[{label:'Withdraw',icon:Undo2,run:act('withdraw')}]:[],
   ...!p.deletedAt&&['rejected','withdrawn','unpublished'].includes(p.status)?[{label:'Reopen as a draft',icon:RotateCcw,run:act('reopen')}]:[],
   ...!p.deletedAt&&p.status==='published'&&p.active?[{label:'Deactivate',icon:EyeOff,run:act('deactivate')}]:[],
   ...!p.deletedAt&&p.status==='published'&&!p.active?[{label:'Reactivate (sends for approval)',icon:RotateCcw,run:act('reactivate')}]:[],
   p.deletedAt?{label:'Restore',icon:RotateCcw,run:act('restore')}:{label:'Delete',icon:Trash2,danger:true,run:act('delete')},
  ];
 };
 const category=(id:string)=>initial.categories.find(value=>value.id===id)?.name||'Category unavailable';
 const first=all===0&&current==='all';
 const confirm=ask&&CONFIRM[ask.action];
 return <div aria-busy={pending||busy}>
  {!first&&<div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
   <Stat label="Live in the gallery" value={count('published')} icon={Images} tone="brand"/>
   <Stat label="In review" value={count('pending_review')+count('changes_requested')+count('pending_reactivation')} icon={Info}/>
   <Stat label="Views" value={(initial.totals?.views||0).toLocaleString('en-GB')} icon={Eye}/>
   <Stat label="Downloads" value={(initial.totals?.downloads||0).toLocaleString('en-GB')} icon={Download}/>
  </div>}
  {first?<div className="rounded-[22px] bg-white shadow-soft"><Empty icon={Images} title="No photos yet" desc="Upload your first photograph. Editors review each one before it appears in the gallery with your name." action={<Link prefetch={false} href="/portal/contributions/upload" className={btn('primary','lg','rounded-full')}><Upload className="size-4" aria-hidden/>Upload a photo</Link>}/></div>:<>
   <PillTabs items={tabs} label="Photograph status"/>
   {initial.items.length===0?<p className="mt-5 rounded-[22px] bg-white p-10 text-center text-ink-500 shadow-soft">Nothing here right now.</p>:
   <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{initial.items.map(photo=>
    <article key={photo.id} className="flex flex-col overflow-hidden rounded-[22px] bg-white shadow-soft">
     <Link prefetch={false} href={'/portal/contributions/'+photo.id} className="relative block aspect-[3/2] bg-brand-950" aria-label={photo.title}>
      <img src={'/api/v1/me/photos/'+photo.id+'/preview'} alt="" className="h-full w-full object-cover" loading="lazy"/>
      <span className="absolute left-3 top-3"><Status s={label(photo)} className="bg-white/95"/></span>
     </Link>
     <div className="flex flex-1 flex-col p-4">
      <p className="m-0 font-mono text-[12px] text-ink-500">{photo.reference} · {category(photo.categoryId)}</p>
      <h2 className="m-0 mt-1"><Link prefetch={false} href={'/portal/contributions/'+photo.id} className="text-[15.5px] font-semibold leading-snug text-ink-900 no-underline hover:text-brand-700 wrap-anywhere">{photo.title}</Link></h2>
      {photo.lastNote&&['changes_requested','rejected','unpublished'].includes(photo.status)&&<p className="mb-0 mt-2 line-clamp-2 rounded-xl bg-canvas px-3 py-2 text-[13px] text-ink-600">{photo.lastNote}</p>}
      <div className="mt-auto flex flex-wrap items-center gap-3 pt-4 text-[13px] text-ink-500">
       <span>{day(photo.createdAt)}</span>
       {photo.status==='published'&&<><span className="inline-flex items-center gap-1 tabular-nums"><Eye className="size-3.5" aria-hidden/>{photo.views.toLocaleString('en-GB')}<span className="sr-only"> views</span></span><span className="inline-flex items-center gap-1 tabular-nums"><Download className="size-3.5" aria-hidden/>{photo.downloads.toLocaleString('en-GB')}<span className="sr-only"> downloads</span></span></>}
       <span className="ml-auto inline-flex items-center gap-1.5">
        {editable(photo)&&<Link prefetch={false} href={'/portal/contributions/upload?edit='+photo.id} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-800 px-3.5 text-[13px] font-semibold text-white no-underline"><Pencil className="size-3.5" aria-hidden/>Edit<span className="sr-only"> {photo.title}</span></Link>}
        <RowMenu title={photo.title} items={menu(photo)}/>
       </span>
      </div>
     </div>
    </article>)}</div>}
   <Pagination path="/portal/contributions" query={shown.toString()} page={initial.page} pageCount={initial.pageCount} total={initial.total} shown={initial.items.length} pageSize={24}/>
  </>}
  {initial.quota&&<div className="mt-6"><Note icon={Info} title={'Upload rules: JPEG, PNG or WebP, up to '+(initial.quota.maxBytes/1048576)+' MB'}>
   One photo at a time. The long side must be 1,200 to 8,000 px and the short side at least 800 px. Your allowance is {initial.quota.limit} uploads a month. PSF adds the credit strip after approval.
  </Note></div>}
  {ask&&confirm&&<WorkspaceDialog title={confirm.title} trigger={ask.trigger} onClose={()=>{if(!busy)setAsk(null);}}>
   <form onSubmit={(event:FormEvent)=>{event.preventDefault();void run(ask.action,ask.photo);}}>
    <div className="workspace-modal-body space-y-3"><p className="font-semibold wrap-anywhere">{ask.photo.title}</p><p>{confirm.body(ask.photo)}</p>{error&&<p className="auth-error" role="alert">{error}</p>}</div>
    <footer className="workspace-modal-actions"><div className="btn-row"><button type="button" className="btn btn-outline" data-dialog-cancel disabled={busy} onClick={()=>setAsk(null)}>Cancel</button><button className={'btn '+(ask.action==='delete'?'btn-danger':'btn-primary')} disabled={busy}>{busy?'Saving…':confirm.cta}</button></div></footer>
   </form>
  </WorkspaceDialog>}
 </div>;
}
