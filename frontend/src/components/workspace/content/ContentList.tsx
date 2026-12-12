"use client";
/* The prototype's "Articles and reports" and "Reports" lists, on the real editorial queue. */
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import clsx from 'clsx';
import {Download,Eye,PenLine} from 'lucide-react';
import {btn} from '@/components/ui';
import {formatShortDate} from '@/lib/format';
import {STATUS_LABEL} from '@/lib/workspace';
import {editorialStatus} from '@/lib/content-status';
import type {ManagedContentRow} from '@/lib/editorial';
import {ListFilters,type FilterSelect,type FilterChoice} from '@/components/proto/ListFilters';
import {PillTabs,type PillTab} from '@/components/proto/PillTabs';
import {Pagination} from '@/components/proto/Pagination';
import {toast} from '@/components/proto/toast';
import {PageHead,Status,Tag} from '../WorkspaceKit';
import {ContentRowActions} from '../ContentRowActions';
import {ContentBulkDialog,type BulkAction} from '../ContentBulkActions';

const day=(value:string|null)=>value?formatShortDate(value).replace(/\bSept\b/,'Sep'):'None';
const key=(row:ManagedContentRow)=>row.kind+':'+row.id;
type Props={view:'editorial'|'articles'|'reports';rows:(ManagedContentRow&{family:'articles'|'reports';topicName:string})[];total:number;page:number;pageCount:number;query:string;exportQuery:string;tabs:PillTab[];selects:FilterSelect[];sorts:FilterChoice[];permissions:string[];canFeature:boolean};

export function ContentList({view,rows,total,page,pageCount,query,exportQuery,tabs,selects,sorts,permissions,canFeature}:Props){
 const router=useRouter(),[selected,setSelected]=useState<string[]>([]),[exporting,setExporting]=useState(false),[bulk,setBulk]=useState<{action:BulkAction;trigger:HTMLElement}|null>(null),request=useRef<AbortController|null>(null);
 const path=view==='reports'?'/admin/reports':'/admin/articles',module=view==='reports'?'reports':'articles';
 const signature=rows.map(key).join('|');
 useEffect(()=>{setSelected([]);setBulk(null);},[query,signature]);
 useEffect(()=>()=>request.current?.abort(),[]);
 const chosen=rows.filter(r=>selected.includes(key(r))),all=rows.length>0&&chosen.length===rows.length;
 const toggle=(value:string)=>setSelected(current=>current.includes(value)?current.filter(v=>v!==value):[...current,value]);
 const families=[...new Set(chosen.map(r=>r.family))];
 const can=(action:'decide'|'edit_any'|'deactivate'|'delete')=>(families.length?families:view==='reports'?['reports']:['articles']).every(f=>permissions.includes(f+'.'+action));
 const assignable=chosen.every(r=>r.kind==='submission'&&['submitted','desk_review','in_review','editor_decision'].includes(r.status));
 async function download(){
  setExporting(true);request.current?.abort();const controller=new AbortController();request.current=controller;
  try{
   const response=await fetch('/api/v1/admin/listings/export',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({module,query:exportQuery,scope:selected.length?'selected':'all',selected}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(60000)])});
   if(!response.ok){const data=await response.json().catch(()=>null);throw Error(data?.error?.message||'The export could not be prepared. Try again.');}
   const url=URL.createObjectURL(await response.blob()),a=document.createElement('a');a.href=url;a.download='psf-'+module+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
   toast(selected.length?`Exported ${selected.length} selected ${selected.length===1?'item':'items'}`:'Export downloaded with the current filters');
  }catch(e){if(!controller.signal.aborted)toast((e as Error).message);}finally{if(request.current===controller)setExporting(false);}
 }
 const check=(r:ManagedContentRow,size:string)=><input type="checkbox" aria-label={'Select '+r.title} checked={selected.includes(key(r))} onChange={()=>toggle(key(r))} className={clsx('accent-[#04411f]',size)}/>;
 const href=(r:ManagedContentRow&{family:string})=>'/admin/'+r.family+(r.kind==='publication'?'/published':'')+'/'+r.id;
 const open=(event:React.MouseEvent,target:string)=>{if(!(event.target as HTMLElement).closest('a,button,input,label,[role=menu],[role=dialog],dialog'))router.push(target);};
 const title=(r:ManagedContentRow&{family:string})=><span className="block min-w-0"><Link prefetch={false} href={href(r)} className="block font-semibold text-[14.5px] leading-snug text-ink-900 no-underline wrap-anywhere">{r.title}</Link><span className="block text-[12.5px] text-ink-500 wrap-anywhere">{r.author||'Identity restricted'}</span></span>;
 const type=(r:{family:string})=><Tag>{r.family==='reports'?'Report':'Article'}</Tag>;
 const editor=(r:ManagedContentRow)=><span className={r.editorName?'text-ink-600':'text-attn-700 font-semibold'}>{r.editorName||'Unassigned'}</span>;
 const status=(r:ManagedContentRow&{family:string})=><span className="inline-flex flex-col items-start gap-1" title={STATUS_LABEL[r.status]||r.status}><Status s={editorialStatus(r.status)}/>{r.pendingUpdates>0&&<Link prefetch={false} className="text-[12px] font-semibold text-brand-700" href={href(r)+'#update-requests'}>{r.pendingUpdates} update {r.pendingUpdates===1?'request':'requests'}</Link>}</span>;
 const actions=(r:ManagedContentRow&{family:'articles'|'reports'})=><span className="inline-flex items-center gap-1.5 justify-end">{editorialStatus(r.status)==='Pending review'&&<Link prefetch={false} href={href(r)} aria-label={'Review '+r.title} className="hidden lg:inline-flex h-9 px-4 rounded-full bg-brand-800 text-white text-[13px] font-semibold items-center gap-1.5 no-underline"><Eye className="size-4" aria-hidden/>Review</Link>}<ContentRowActions item={r} family={r.family} admin canFeature={canFeature}/></span>;
 const bulkButton=(label:string,action:BulkAction,danger:boolean,disabled=false)=><button type="button" disabled={disabled} title={disabled?'Select only submitted manuscripts to assign an editor.':undefined} onClick={e=>setBulk({action,trigger:e.currentTarget})} className={clsx('h-9 px-3.5 rounded-full border-0 text-[13px] font-semibold text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',danger?'bg-danger-700 hover:bg-[#9a1d14]':'bg-white/12 hover:bg-white/20')}>{label}</button>;
 return <>
  <PageHead title={view==='reports'?'Reports':view==='articles'?'Articles':'Articles and reports'} desc="Oldest first in Pending review" actions={<>{(view==='editorial'?['articles','reports'] as const:view==='articles'?['articles'] as const:['reports'] as const).filter(f=>permissions.includes(f+'.write_direct')).map(f=><Link key={f} prefetch={false} href={'/admin/'+f+'/write'} className={btn('primary','md','rounded-full')}><PenLine className="size-4" aria-hidden/>{f==='articles'?'Write article':'Write report'}</Link>)}<button type="button" className={btn('secondary','md','rounded-full')} disabled={exporting||!total} aria-busy={exporting} onClick={()=>void download()}><Download className="size-4" aria-hidden/>{exporting?'Exporting…':'Export'}</button></>}/>
  <div className="min-w-0">
   <PillTabs items={tabs} label="Editorial status"/>
   <div className="mt-4"><ListFilters search={{placeholder:'Search title or author',maxLength:100}} selects={selects} sorts={sorts} count={total} noun="items"/></div>
   {chosen.length>0&&<div role="group" aria-label="Selected items" className="sticky top-[72px] z-10 mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-brand-900 text-white p-2 pl-4 shadow-pop animate-fade-in">
    <span role="status" className="text-sm font-semibold mr-auto">{chosen.length} selected</span>
    {can('decide')&&bulkButton('Assign editor','assign_editor',false,!assignable)}
    {can('edit_any')&&bulkButton('Move to topic','move',false)}
    {can('deactivate')&&bulkButton('Deactivate','deactivate',true)}
    {can('delete')&&bulkButton('Delete','delete',true)}
    <button type="button" onClick={()=>setSelected([])} className="h-9 px-3 rounded-full border-0 bg-transparent text-[13px] font-semibold text-white/70 hover:text-white cursor-pointer">Clear</button>
   </div>}
   <div id="content-results" className="mt-4 bg-white rounded-[22px] shadow-soft overflow-hidden">
    {!rows.length?<p className="m-0 p-10 text-center text-ink-500">No items match these filters.</p>:<>
     <table className="hidden md:table w-full text-[14px] border-collapse">
      <thead><tr className="text-left text-[12.5px] text-ink-500 border-b border-line">
       <th scope="col" className="w-12 pl-5"><input type="checkbox" aria-label="Select all" checked={all} onChange={()=>setSelected(all?[]:rows.map(key))} className="size-4 accent-[#04411f]"/></th>
       {['Title','Type','Topic','Submitted','Editor','Status'].map(label=><th scope="col" key={label} className={clsx('px-3 xl:px-4 py-3.5 font-semibold',['Type','Editor'].includes(label)&&'hidden lg:table-cell',label==='Submitted'&&'hidden xl:table-cell')}>{label}</th>)}
       <th scope="col" className="pr-4"><span className="sr-only">Actions</span></th>
      </tr></thead>
      <tbody>{rows.map(r=><tr key={key(r)} onClick={e=>open(e,href(r))} className={clsx('border-b border-line last:border-0 transition cursor-pointer hover:bg-brand-50/50',selected.includes(key(r))&&'bg-mint-100/40')}>
       <td className="pl-5">{check(r,'size-4')}</td>
       <td className="px-3 xl:px-4 py-3.5 align-middle">{title(r)}</td>
       <td className="hidden lg:table-cell px-3 xl:px-4 py-3.5">{type(r)}</td>
       <td className="px-3 xl:px-4 py-3.5 text-ink-600">{r.topicName}</td>
       <td className="hidden xl:table-cell px-4 py-3.5 text-ink-600 whitespace-nowrap">{day(r.submittedAt)}</td>
       <td className="hidden lg:table-cell px-3 xl:px-4 py-3.5">{editor(r)}</td>
       <td className="px-3 xl:px-4 py-3.5">{status(r)}</td>
       <td className="py-3.5 pr-4 pl-2 text-right whitespace-nowrap">{actions(r)}</td>
      </tr>)}</tbody>
     </table>
     <ul role="list" className="md:hidden m-0 p-0 list-none divide-y divide-line">{rows.map(r=><li key={key(r)} className={clsx('flex gap-3 p-4',selected.includes(key(r))&&'bg-mint-100/40')}>
      {check(r,'mt-1 size-5 shrink-0')}
      <div className="min-w-0 flex-1" onClick={e=>open(e,href(r))}>{title(r)}<div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-ink-500">{status(r)}{type(r)}{editor(r)}</div></div>
      <div className="shrink-0 self-center">{actions(r)}</div>
     </li>)}</ul>
    </>}
   </div>
   <Pagination path={path} query={query} page={page} pageCount={pageCount} total={total} shown={rows.length}/>
  </div>
  {bulk&&<ContentBulkDialog family={families.length===1?families[0]:view==='reports'?'reports':'editorial'} action={bulk.action} items={chosen.map(({kind,id,version})=>({kind,id,version}))} trigger={bulk.trigger} onClose={()=>setBulk(null)} onSaved={count=>{const action=bulk.action;setBulk(null);setSelected([]);toast(`${count} ${count===1?'item':'items'} ${action==='assign_editor'?'assigned':action==='move'?'moved':action==='deactivate'?'deactivated':'deleted'}`);router.refresh();}}/>}
 </>;
}
