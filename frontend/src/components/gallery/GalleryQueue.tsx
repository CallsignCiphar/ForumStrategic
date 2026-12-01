"use client";
import Link from 'next/link';
import {useCallback,useEffect,useState,useTransition,type FormEvent} from 'react';
import {usePathname,useRouter,useSearchParams} from 'next/navigation';
import {Camera,Clock,Download,Eye,Images,Info,Pencil,Search,Upload,Users} from 'lucide-react';
import {Empty,Note,Person,Stat,Tag} from '@/components/workspace/WorkspaceKit';
import {GALLERY_STATUS,type GalleryQueue as Queue} from '@/lib/gallery-workspace';
import {workspaceDate} from '@/lib/workspace';
import {Pagination} from '@/components/PageParts';
import {inputCls} from '@/components/form';
import {btn} from '@/components/ui';
import {accountApi} from '@/lib/auth-client';
import {RowActionsMenu} from '@/components/workspace/RowActionsMenu';
import {WorkspaceDialog} from '@/components/workspace/WorkspaceDialog';
export function GalleryStatus({status,active,deleted}:{status:string;active:boolean;deleted?:boolean}){
 const text=deleted?'Deleted':!active&&status==='published'?'Inactive':GALLERY_STATUS[status]||status;
 const colour=deleted||status==='rejected'||status==='removed_ban'?'bg-danger-50 text-danger-700':status==='published'&&active?'bg-mint-100 text-brand-800':status==='changes_requested'||status==='pending_review'?'bg-attn-50 text-attn-700':'bg-canvas text-ink-700';
 return <span className={'inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold '+colour}>{text}</span>;
}
export function GalleryQueue({initial,admin=false,actorPermissions=[]}:{initial:Queue;admin?:boolean;actorPermissions?:string[]}){
 const params=useSearchParams(),pathname=usePathname(),router=useRouter(),[pending,startTransition]=useTransition(),[query,setQuery]=useState(params.get('q')||'');
 const change=useCallback((values:Record<string,string|null>)=>{const next=new URLSearchParams(params.toString());for(const [key,value] of Object.entries(values))value?next.set(key,value):next.delete(key);next.delete('page');startTransition(()=>router.replace(pathname+(next.size?'?'+next:''),{scroll:false}));},[params,pathname,router]);
 useEffect(()=>{if(query===(params.get('q')||''))return;const timeout=setTimeout(()=>change({q:query||null}),300);return()=>clearTimeout(timeout);},[query,params,change]);
 useEffect(()=>{const sync=()=>setQuery(new URLSearchParams(location.search).get('q')||'');window.addEventListener('popstate',sync);return()=>window.removeEventListener('popstate',sync);},[]);
 useEffect(()=>{const refresh=()=>{if(document.visibilityState==='visible'&&!pending)router.refresh();};const timer=setInterval(refresh,30000);window.addEventListener('focus',refresh);return()=>{clearInterval(timer);window.removeEventListener('focus',refresh);};},[pending,router]);
 const count=(status:string)=>initial.counts.find(value=>value.status===status)?.count||0,all=initial.counts.reduce((sum,value)=>sum+value.count,0),href=(id:string)=>(admin?'/admin/gallery/':'/portal/contributions/')+id;
 const pageHref=(page:number)=>{const next=new URLSearchParams(params.toString());next.set('page',String(page));return pathname+'?'+next;};
 const tabs=[['all','All',all],['pending_review','Pending review',count('pending_review')],['changes_requested','Changes requested',count('changes_requested')],['published','Live',count('published')],['inactive','Inactive',count('inactive')],['draft','Drafts',count('draft')],['rejected','Rejected',count('rejected')],['deleted','Deleted',null]] as const;
 const extraTabs=[['pending_reactivation','Reactivation requests',count('pending_reactivation')],['approved','Publishing',count('approved')],['withdrawn','Withdrawn',count('withdrawn')],['unpublished','Unpublished',count('unpublished')],['removed_ban','Removed',count('removed_ban')]] as const;
 const visibleTabs=[...tabs.slice(0,-1),...extraTabs.filter(([value,,total])=>total>0||params.get('status')===value),tabs[tabs.length-1]];
 const showFilters=admin||all>0||['status','q','category','sort'].some(key=>params.has(key));
 return <div aria-busy={pending}>
  {admin&&<div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
   <Stat label="Waiting for review" value={count('pending_review')+count('pending_reactivation')} icon={Clock} tone="brand"/>
   <Stat label="Published photos" value={count('published')} icon={Images}/>
   <Stat label="Contributing photographers" value={initial.photographers.length} icon={Users}/>
   <Stat label="Views, 30 days" value={initial.views30d.toLocaleString('en-GB')} icon={Eye}/>
  </div>}
  {!admin&&all>0&&<div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
   <Stat label="Live in the gallery" value={count('published')} icon={Images} tone="brand"/>
   <Stat label="In review" value={count('pending_review')+count('pending_reactivation')} icon={Clock}/>
   <Stat label="Views, 30 days" value={initial.views30d.toLocaleString('en-GB')} icon={Eye}/>
   {initial.quota&&<Stat label="Monthly uploads" value={initial.quota.used+' / '+initial.quota.limit} icon={Upload}/>}
  </div>}
  {showFilters&&<><div className="mb-5 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Photograph status">{visibleTabs.map(([value,label,total])=><button key={value} type="button" aria-pressed={(params.get('status')||'all')===value} onClick={()=>change({status:value==='all'?null:value,q:query||null})} className={'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold '+((params.get('status')||'all')===value?'bg-brand-800 text-white':'bg-white text-ink-600 shadow-soft hover:text-brand-800')}>{label}{total!==null&&<span className="text-xs tabular-nums opacity-70">{total}</span>}</button>)}</div>
  <div className="rounded-[22px] bg-white p-4 shadow-soft"><div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-4"><label className="min-w-0 text-xs font-semibold text-ink-600">Search photographs<span className="relative mt-2 block"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" aria-hidden/><input type="search" value={query} maxLength={200} onChange={event=>setQuery(event.target.value)} placeholder={admin?'Title, ID or photographer':'Title or ID'} className={inputCls+' pl-10'}/></span></label>
   <label className="text-xs font-semibold text-ink-600">Category<select className={inputCls+' mt-2'} value={params.get('category')||''} onChange={event=>change({category:event.target.value||null,q:query||null})}><option value="">All categories</option>{initial.categories.map(category=><option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
   {admin&&<label className="text-xs font-semibold text-ink-600">Photographer<select className={inputCls+' mt-2'} value={params.get('photographer')||''} onChange={event=>change({photographer:event.target.value||null,q:query||null})}><option value="">All photographers</option>{initial.photographers.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}</select></label>}
   <label className="text-xs font-semibold text-ink-600">Sort<select className={inputCls+' mt-2'} value={params.get('sort')||(admin?'oldest':'newest')} onChange={event=>change({sort:event.target.value,q:query||null})}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label>
  </div>{admin&&<details className="mt-4 border-t border-line pt-2" open={params.has('from')||params.has('to')||undefined}>
   <summary className="cursor-pointer py-2 font-semibold">Created date (PKT)</summary>
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="text-xs font-semibold text-ink-600">From<input type="date" className={inputCls+' mt-2'} value={params.get('from')||''} max={params.get('to')||undefined} onChange={event=>change({from:event.target.value||null,q:query||null})}/></label>
    <label className="text-xs font-semibold text-ink-600">To<input type="date" className={inputCls+' mt-2'} value={params.get('to')||''} min={params.get('from')||undefined} onChange={event=>change({to:event.target.value||null,q:query||null})}/></label>
   </div>
  </details>}<p role="status" className="mt-4 text-sm text-ink-500">{pending?'Updating photographs…':initial.total+' '+(initial.total===1?'photograph':'photographs')}</p></div></>}
  {initial.items.length===0?<div className="mt-5 rounded-[22px] bg-white shadow-soft"><Empty icon={admin?Camera:Images}
   title={params.has('q')||params.has('category')||all>0?'No photographs match these filters':admin?'No photographs yet':'No photos yet'}
   desc={admin?'Photographer submissions will appear here for editorial review.':showFilters?'Try another search or filter.':'Upload your first photograph. Editors review each one before it appears in the gallery with your name.'}
   action={all>0||params.has('q')||params.has('category')||params.has('status')?<button type="button" className={btn('secondary','md','rounded-full')} onClick={()=>{setQuery('');startTransition(()=>router.replace(pathname));}}>Clear filters</button>:!admin?<Link prefetch={false} href="/portal/contributions/upload" className={btn('primary','lg','rounded-full')}><Upload className="size-4" aria-hidden />Upload a photo</Link>:undefined}/></div>:
   admin?<AdminGalleryRows key={params.toString()} data={initial} permissions={actorPermissions}/>:
   <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{initial.items.map(photo=>
    <article key={photo.id} className="flex flex-col overflow-hidden rounded-[22px] bg-white shadow-soft">
     <Link prefetch={false} href={href(photo.id)} className="relative block aspect-[3/2] bg-brand-950" aria-label={photo.title}>
      <img src={'/api/v1/me/photos/'+photo.id+'/preview'} alt="" className="h-full w-full object-cover" loading="lazy"/>
      <span className="absolute left-3 top-3"><GalleryStatus status={photo.status} active={photo.active} deleted={!!photo.deletedAt}/></span>
     </Link>
     <div className="flex flex-1 flex-col p-4">
      <p className="font-mono text-xs text-ink-600">{photo.reference} · {initial.categories.find(category=>category.id===photo.categoryId)?.name||'Category unavailable'}</p>
      <h2 className="mt-1"><Link prefetch={false} href={href(photo.id)} className="text-[15.5px] font-semibold leading-snug hover:text-brand-700 wrap-anywhere">{photo.title}</Link></h2>
      <div className="mt-auto flex flex-wrap items-center gap-3 pt-4 text-[13px] text-ink-600">
       <span>{workspaceDate(photo.createdAt)}</span>
       {photo.status==='published'&&<><span className="inline-flex items-center gap-1 tabular-nums"><Eye className="size-3.5" aria-hidden/>{photo.views.toLocaleString('en-GB')}<span className="sr-only"> views</span></span><span className="inline-flex items-center gap-1 tabular-nums"><Download className="size-3.5" aria-hidden/>{photo.downloads.toLocaleString('en-GB')}<span className="sr-only"> downloads</span></span></>}
       <span className="ml-auto inline-flex flex-wrap items-center gap-2">
        {!photo.deletedAt&&['draft','changes_requested'].includes(photo.status)&&<Link prefetch={false} href={'/portal/contributions/upload?edit='+photo.id} className={btn('primary','sm','min-h-11 rounded-full')}><Pencil className="size-3.5" aria-hidden />Edit<span className="sr-only"> {photo.title}</span></Link>}
        <Link prefetch={false} href={href(photo.id)} className="inline-flex min-h-11 items-center font-semibold text-brand-800 hover:underline">View details<span className="sr-only"> for {photo.title}</span> →</Link>
       </span>
      </div>
     </div>
    </article>)}</div>}
  <Pagination page={initial.page} pageCount={initial.pageCount} hrefFor={pageHref}/>
  {!admin&&initial.quota&&<div className="mt-6"><Note icon={Info} title={'Upload rules: JPEG, PNG or WebP, up to '+(initial.quota.maxBytes/1048576)+' MB'}>
   One photo at a time. The long side must be 1,200 to 8,000 px and the short side at least 800 px. Your allowance is {initial.quota.limit} uploads a month. PSF adds the credit strip after approval.
  </Note></div>}

 </div>;
}


type PhotoRow = Queue['items'][number];
const galleryActions=[
 {key:'assign',label:'Assign to me',permission:'gallery.decide',eligible:(photo:PhotoRow)=>['pending_review','pending_reactivation'].includes(photo.status)},
 {key:'move_category',label:'Move category',permission:'gallery.edit_any',eligible:(photo:PhotoRow)=>photo.status!=='approved'},
 {key:'deactivate',label:'Deactivate',permission:'gallery.deactivate',eligible:(photo:PhotoRow)=>photo.status==='published'&&photo.active},
 {key:'delete',label:'Move to Deleted',permission:'gallery.delete',eligible:()=>true},
] as const;
type GalleryAction = (typeof galleryActions)[number];

function AdminGalleryRows({data,permissions}:{data:Queue;permissions:string[]}){
 const router=useRouter();
 const [selected,setSelected]=useState<string[]>([]);
 const [dialog,setDialog]=useState<{action:GalleryAction;photos:PhotoRow[];trigger:HTMLElement}|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const category=(id:string)=>data.categories.find(entry=>entry.id===id)?.name||'Category unavailable';
 const canApply=(action:GalleryAction,photo:PhotoRow)=>permissions.includes(action.permission)&&!photo.deletedAt&&photo.status!=='removed_ban'&&action.eligible(photo);
 const selectable=data.items.filter(photo=>galleryActions.some(action=>canApply(action,photo)));
 const chosen=selectable.filter(photo=>selected.includes(photo.id));
 const toggle=(id:string)=>setSelected(ids=>ids.includes(id)?ids.filter(entry=>entry!==id):[...ids,id]);
 const choose=(action:GalleryAction,photos:PhotoRow[],trigger:HTMLElement)=>{setError('');setDialog({action,photos,trigger});};
 const rowSelect=(photo:PhotoRow)=>selectable.some(row=>row.id===photo.id)&&<input type="checkbox" aria-label={'Select '+photo.title} checked={selected.includes(photo.id)} onChange={()=>toggle(photo.id)}/>;
 async function confirm(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!dialog||busy)return;
  const form=new FormData(event.currentTarget),action=dialog.action.key;
  setBusy(true);setError('');setMessage('');
  try{
   const {count}=await accountApi<{count:number}>('/admin/gallery/queue-actions','POST',{
    action,selection:dialog.photos.map(({id,version})=>({id,version})),
    ...(action==='move_category'?{categoryId:form.get('category')}:action==='delete'?{note:form.get('note')}:{}),
   });
   setDialog(null);setSelected([]);setMessage(count?count+' '+(count===1?'photograph updated.':'photographs updated.'):'The selected photographs already match this action.');router.refresh();
  } catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 const actions=(photo:PhotoRow)=><div className="flex flex-wrap items-center gap-2"><GalleryReviewLink photo={photo}/><RowActionsMenu name={photo.title} actions={[
  {label:'View photograph',href:'/admin/gallery/'+photo.id},
  ...galleryActions.filter(action=>canApply(action,photo)).map(action=>({label:action.label,run:(trigger:HTMLButtonElement)=>choose(action,[photo],trigger),danger:action.key==='delete'})),
 ]}/></div>;
 return <div className="mt-5 rounded-[22px] bg-white shadow-soft">
  {selectable.length>0&&<div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
   <label className="flex items-center gap-2"><input type="checkbox" checked={chosen.length===selectable.length} onChange={()=>setSelected(chosen.length===selectable.length?[]:selectable.map(photo=>photo.id))}/>Select all on this page</label>
   {chosen.length>0&&<><span role="status">{chosen.length} selected</span>
    {galleryActions.filter(action=>permissions.includes(action.permission)).map(action=><button key={action.key} className="btn btn-outline" type="button" disabled={!chosen.every(photo=>canApply(action,photo))} onClick={event=>choose(action,chosen,event.currentTarget)}>{action.label}</button>)}
   </>}
  </div>}
  {message&&<p className="auth-success m-4" role="status">{message}</p>}
  <div className="relative hidden overflow-x-auto md:block" tabIndex={0} role="region" aria-label="Gallery photographs">
   <table className="min-w-[680px] w-full text-left text-[14px]">
    <thead className="bg-canvas text-[12.5px] text-ink-600"><tr><th scope="col" className="pl-4"><span className="sr-only">Select photograph</span></th>{['Photo','Photographer','Category','Created (PKT)','Status','Actions'].map(label=><th key={label} scope="col" className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead>
    <tbody className="divide-y divide-line">{data.items.map(photo=><tr key={photo.id}>
     <td className="pl-4">{rowSelect(photo)}</td>
     <th scope="row" className="px-4 py-3 font-normal"><AdminPhotoTitle photo={photo}/></th>
     <td className="px-4 py-3">{photo.ownerName?<Person i={photo.ownerName.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('')} name={photo.ownerName}/>:<span className="text-ink-500">—</span>}</td>
     <td className="px-4 py-3"><Tag>{category(photo.categoryId)}</Tag></td>
     <td className="px-4 py-3"><time dateTime={photo.createdAt}>{workspaceDate(photo.createdAt)}</time></td>
     <td className="px-4 py-3"><GalleryStatus status={photo.status} active={photo.active} deleted={!!photo.deletedAt}/>{photo.lastError&&<p className="mt-1 text-xs text-danger-700">Publication needs attention</p>}</td>
     <td className="px-4 py-3">{actions(photo)}{photo.assignedTo&&<p className="mt-1 text-xs text-ink-600">Assigned to {photo.assignedTo}</p>}</td>
    </tr>)}</tbody>
   </table>
  </div>
  <ul className="divide-y divide-line md:hidden" aria-label="Gallery photographs">{data.items.map(photo=><li key={photo.id} className="px-4 py-3">
   <div className="flex items-center gap-3">{rowSelect(photo)}<AdminPhotoTitle photo={photo}/></div>
   <div className="mt-2 flex flex-wrap items-center gap-2 text-[12.5px] text-ink-600">
    <GalleryStatus status={photo.status} active={photo.active} deleted={!!photo.deletedAt}/><Tag>{category(photo.categoryId)}</Tag>
    {photo.ownerName&&<span>{photo.ownerName}</span>}<time dateTime={photo.createdAt}>{workspaceDate(photo.createdAt)}</time>
   </div>
   {photo.lastError&&<p className="mt-1 text-xs text-danger-700">Publication needs attention</p>}
   <div className="mt-2">{actions(photo)}{photo.assignedTo&&<p className="mt-1 text-xs text-ink-600">Assigned to {photo.assignedTo}</p>}</div>
  </li>)}</ul>
  {dialog&&<WorkspaceDialog title={dialog.action.label} trigger={dialog.trigger} onClose={()=>{if(!busy)setDialog(null);}}>
   <form onSubmit={confirm}>
    <div className="workspace-modal-body space-y-4">
     <p>{dialog.photos.length===1?dialog.photos[0].title:dialog.photos.length+' selected photographs'}</p>
     {dialog.action.key==='move_category'&&<label className="block">Destination category<select className={inputCls+' mt-2'} name="category" required defaultValue=""><option value="" disabled>Choose a category</option>{(data.uploadCategories??data.categories).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
     {dialog.action.key==='delete'&&<label className="block">Reason <span className="text-sm text-ink-600">(at least 10 characters)</span><textarea className={inputCls+' mt-2'} name="note" required minLength={10} maxLength={2000} rows={3}/></label>}
     {error&&<p className="auth-error" role="alert">{error}</p>}
    </div>
    <footer className="workspace-modal-actions"><div className="btn-row"><button className="btn btn-outline" type="button" data-dialog-cancel disabled={busy} onClick={()=>setDialog(null)}>Cancel</button><button className="btn btn-primary" disabled={busy}>{busy?'Saving…':dialog.action.label}</button></div></footer>
   </form>
  </WorkspaceDialog>}
 </div>;
}

function AdminPhotoTitle({photo}:{photo:Queue['items'][number]}){
 return <Link prefetch={false} href={'/admin/gallery/'+photo.id} className="flex items-center gap-3 rounded-xl hover:text-brand-700">
  <span className="block aspect-[3/2] w-20 shrink-0 overflow-hidden rounded-xl bg-brand-950 md:w-24"><img src={'/api/v1/admin/gallery/'+photo.id+'/preview'} alt="" className="h-full w-full object-cover" loading="lazy"/></span>
  <span className="min-w-0"><span className="block text-[14.5px] leading-snug font-semibold wrap-anywhere">{photo.title}</span><span className="block font-mono text-[12px] text-ink-500">{photo.reference}</span></span>
 </Link>;
}
function GalleryReviewLink({photo}:{photo:Queue['items'][number]}){
 const review=['pending_review','pending_reactivation'].includes(photo.status)&&!photo.deletedAt;
 return <Link prefetch={false} href={'/admin/gallery/'+photo.id} className={btn(review?'primary':'secondary','sm','rounded-full')}>{review?'Review':'View details'}<span className="sr-only"> {photo.title}</span></Link>;
}
