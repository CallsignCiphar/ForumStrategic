"use client";
/* The prototype's Newsroom list on the real posts. Editing and every state change use the reviewed dialogs. */
import {useEffect,useRef,useState,useTransition} from 'react';
import Link from 'next/link';
import {useRouter,useSearchParams} from 'next/navigation';
import {Eye,EyeOff,Pencil,Pin,Plus,RotateCcw,Trash2} from 'lucide-react';
import type {Topic} from '@psf/contracts';
import {NEWSROOM_TYPES} from '../../../../shared/newsroom-types';
import {accountApi} from '@/lib/auth-client';
import {formatPakistanDateTime,formatShortDate} from '@/lib/format';
import {btn} from '@/components/ui';
import {DataTable} from '@/components/proto/DataTable';
import {ListFilters,type FilterChoice,type FilterSelect} from '@/components/proto/ListFilters';
import {PillTabs} from '@/components/proto/PillTabs';
import {Pagination} from '@/components/proto/Pagination';
import {RowMenu,type RowMenuItem} from '@/components/proto/RowMenu';
import {toast} from '@/components/proto/toast';
import {PageHead,Status,Tag} from './WorkspaceKit';
import {NewsroomEditor,type NewsroomAdminData,type NewsroomRecord,type LocationOption} from './NewsroomEditor';
import {AvailabilityConfirmation} from './ContentAvailability';
import {WorkspaceDialog} from './WorkspaceDialog';
import {RecoveryConfirmation} from './ContentRecovery';
import {PermanentConfirmation} from './ContentPermanentDeletion';

const TABS=[['All','','all'],['Live','published','published'],['Scheduled','scheduled','scheduled'],['Drafts','draft','draft'],['Inactive','inactive','inactive'],['Archived','past','past'],['Deleted','deleted','deleted']] as const;
const STATE:Record<string,string>={published:'Live',scheduled:'Scheduled',draft:'Draft',inactive:'Inactive',archived:'Archived',expired:'Expired',deleted:'Deleted'};
type Change={type:'availability'|'delete'|'restore'|'purge';item:NewsroomRecord;trigger:HTMLElement};
type Pinning={item:NewsroomRecord;trigger:HTMLElement;replacement:{id:string;version:number;headline:string}};
const day=(value:string)=>formatShortDate(value).replace(/\bSept\b/,'Sep');

export function NewsroomManager({data,topics,locations,dateErrors=[]}:{data:NewsroomAdminData;topics:Topic[];locations:LocationOption[];dateErrors?:string[]}){
 const sp=useSearchParams(),router=useRouter(),[choice,setChoice]=useState<{item?:NewsroomRecord}|null>(null),[change,setChange]=useState<Change|null>(null),[pinning,setPinning]=useState<Pinning|null>(null),[loading,setLoading]=useState(''),[pending,startTransition]=useTransition(),[ready,setReady]=useState(false);
 const trigger=useRef<HTMLElement|null>(null),abort=useRef<AbortController|null>(null),createButton=useRef<HTMLButtonElement>(null);
 useEffect(()=>{setReady(true);return()=>abort.current?.abort();},[]);
 const createRequested=sp.get('new')==='1';
 useEffect(()=>{
  if(!createRequested)return;
  trigger.current=createButton.current;setChoice({});
  const url=new URL(window.location.href);url.searchParams.delete('new');window.history.replaceState(null,'',url);
 },[createRequested]);
 async function edit(element:HTMLElement,item:NewsroomRecord){
  trigger.current=element;setLoading(item.id);abort.current?.abort();const c=new AbortController();abort.current=c;
  try{const result=await accountApi<{item:NewsroomRecord}>('/admin/newsroom/'+item.id,'GET',undefined,c.signal);if(!c.signal.aborted)setChoice({item:result.item});}
  catch(e){if(!c.signal.aborted)toast((e as Error).message);}
  finally{if(!c.signal.aborted)setLoading('');}
 }
 async function pin(element:HTMLElement,item:NewsroomRecord,replacement?:Pinning['replacement']){
  setLoading(item.id);
  try{
   const want=!item.pinned;
   if(want&&!replacement){const plan=await accountApi<{replacement:Pinning['replacement']|null}>('/admin/newsroom/pin-plan?id='+item.id);if(plan.replacement){setPinning({item,trigger:element,replacement:plan.replacement});return;}}
   await accountApi('/admin/newsroom/'+item.id+'/pin','POST',{version:item.version,pinned:want,replacePin:replacement?{id:replacement.id,version:replacement.version}:null});
   setPinning(null);toast(want?'Post pinned':'Post unpinned');startTransition(()=>router.refresh());
  }catch(e){setPinning(null);toast((e as Error).message);startTransition(()=>router.refresh());}
  finally{setLoading('');}
 }
 const shown=new URLSearchParams(sp.toString());shown.delete('new');
 const active=data.filters.status;
 const tabs=TABS.map(([label,status,key])=>{const next=new URLSearchParams(shown);next.delete('page');if(status)next.set('status',status);else next.delete('status');return {label,href:'/admin/newsroom'+(next.size?'?'+next:''),active:status===active||status==='past'&&(active==='archived'||active==='expired'),count:data.counts[key]??0};});
 const selects:FilterSelect[]=[{key:'type',label:'Type',options:NEWSROOM_TYPES.map(type=>({label:type,params:{type}}))}];
 const sorts:FilterChoice[]=[{label:'Newest',params:{}},{label:'Most viewed',params:{sort:'most_viewed'}}];
 function menu(i:NewsroomRecord):RowMenuItem[]{
  const open=(type:Change['type'])=>(element:HTMLButtonElement)=>setChange({type,item:i,trigger:element});
  const gone=i.status==='deleted';
  return [
   {label:'View',icon:Eye,href:'/admin/newsroom/'+i.id},
   ...!i.restricted&&!gone?[{label:'Edit',icon:Pencil,run:(element:HTMLButtonElement)=>void edit(element,i)}]:[],
   ...i.active&&!i.restricted&&i.effectiveStatus==='published'?[{label:i.pinned?'Unpin from top':'Pin to top',icon:Pin,run:(element:HTMLButtonElement)=>void pin(element,i)}]:[],
   ...i.availability.canDeactivate?[{label:'Deactivate',icon:EyeOff,run:open('availability')}]:[],
   ...i.availability.canReactivate?[{label:'Reactivate',icon:RotateCcw,run:open('availability')}]:[],
   ...i.deletion.canRestore?[{label:'Restore',icon:RotateCcw,run:open('restore')}]:[],
   ...i.deletion.canDelete?[{label:'Delete',icon:Trash2,danger:true,run:open('delete')}]:[],
   ...i.deletion.canHardDelete?[{label:'Delete permanently',icon:Trash2,danger:true,run:open('purge')}]:[],
  ];
 }
 const done=(message:string)=>{setChange(null);toast(message);startTransition(()=>router.refresh());};
 const rows=data.items.map(i=>{
  const when=i.status==='scheduled'&&i.scheduledAt?formatPakistanDateTime(i.scheduledAt).replace(/\bSept\b/,'Sep'):day(i.publishedAt||i.scheduledAt||i.updatedAt);
  const notes=[i.creatorName,i.pinned?'Pinned':'',i.breakingUntil&&i.status==='published'&&new Date(i.breakingUntil)>new Date()?'Breaking':'',i.restricted?'Read-only':''].filter(Boolean).join(' · ');
  return {id:i.id,href:'/admin/newsroom/'+i.id,label:i.headline,cells:{
   t:<span className="block min-w-0"><Link prefetch={false} href={'/admin/newsroom/'+i.id} className="block font-semibold text-[14.5px] leading-snug text-ink-900 no-underline wrap-anywhere">{i.headline}</Link><span className="block text-[12.5px] text-ink-500">{notes}</span></span>,
   type:<Tag>{i.type}</Tag>,
   s:<Status s={STATE[i.effectiveStatus]||i.effectiveStatus}/>,
   d:<span className="text-ink-600 whitespace-nowrap">{when}</span>,
   v:<span className="font-semibold tabular-nums">{i.reads.toLocaleString('en-GB')}<span className="md:hidden font-normal"> views</span></span>,
   act:<RowMenu title={i.headline} disabled={!ready||!!loading||pending} items={menu(i)}/>,
  }};
 });
 const thing='post';
 return <>
  <PageHead title="Newsroom" desc="Press releases, events and announcements" actions={<button ref={createButton} type="button" className={btn('primary','md','rounded-full')} disabled={!ready||!!loading||pending} onClick={event=>{trigger.current=event.currentTarget;setChoice({});}}><Plus className="size-4" aria-hidden/>New post</button>}/>
  {dateErrors.length>0&&<p className="auth-error" role="alert">{dateErrors.join(' ')} Correct the dates to apply this filter.</p>}
  <div className="min-w-0" aria-busy={!!loading||pending||undefined}>
   <PillTabs items={tabs} label="Newsroom states"/>
   <div className="mt-4"><ListFilters search={{placeholder:'Search posts',maxLength:120}} selects={selects} sorts={sorts} count={data.total} noun="posts"/></div>
   <DataTable noun="posts" rows={rows} mobile={{title:'t',meta:['s','type','d','v'],end:'act'}}
    cols={[{key:'t',label:'Title'},{key:'type',label:'Type',className:'hidden lg:table-cell'},{key:'s',label:'Status'},{key:'d',label:'Publish date'},{key:'v',label:'Views',align:'right',className:'hidden lg:table-cell'},{key:'act',label:'',className:'w-16 text-right'}]}/>
   <Pagination path="/admin/newsroom" query={shown.toString()} page={data.page} pageCount={data.pageCount} total={data.total} shown={data.items.length} pageSize={data.pageSize}/>
  </div>
  {change?.type==='availability'&&<AvailabilityConfirmation cta={change.item.active?'Deactivate':'Reactivate'} action={change.item.active?'deactivate':'reactivate'} title={(change.item.active?'Deactivate':'Reactivate')+' this '+thing} path={'/admin/newsroom/'+change.item.id+'/availability'} recordLabel="newsroom post" state={change.item.availability} owner={false} trigger={change.trigger} onClose={()=>setChange(null)} onSaved={()=>done(change.item.active?'Post deactivated':'Post reactivated')}/>}
  {(change?.type==='delete'||change?.type==='restore')&&<RecoveryConfirmation noun={thing} id={change.item.id} state={change.item.deletion} action={change.type} trigger={change.trigger} onClose={()=>setChange(null)} onReload={()=>done('Record reloaded. Review it before trying again.')} onSaved={()=>done(change.type==='delete'?'Post deleted. You can find it under Deleted.':'Post restored')}/>}
  {change?.type==='purge'&&<PermanentConfirmation id={change.item.id} kind="newsroom" family="newsroom" title={change.item.headline} version={change.item.deletion.version} trigger={change.trigger} onClose={()=>setChange(null)} onSaved={()=>done('Post permanently deleted')}/>}
  {pinning&&<WorkspaceDialog className="confirmation-dialog" title="Replace a pinned post?" trigger={pinning.trigger} onClose={()=>setPinning(null)}>
   <div className="workspace-modal-form">
    <div className="workspace-modal-body"><p className="m-0">All three pin positions are in use. Pinning this post will unpin “{pinning.replacement.headline}”, the oldest pin.</p></div>
    <footer className="workspace-modal-actions"><button type="button" data-dialog-cancel className="btn btn-outline" onClick={()=>setPinning(null)}>Cancel</button><button type="button" className="btn btn-primary" disabled={!!loading} onClick={()=>void pin(pinning.trigger,pinning.item,pinning.replacement)}>{loading?'Saving…':'Replace pin'}</button></footer>
   </div>
  </WorkspaceDialog>}
  {choice&&<NewsroomEditor item={choice.item} locations={locations} topics={topics} trigger={trigger.current} onClose={()=>setChoice(null)} onSaved={item=>{setChoice(null);toast(item.status==='deleted'?'Post moved to Deleted':item.status==='scheduled'?'Post scheduled':item.status==='published'?'Post published':'Draft saved');startTransition(()=>router.refresh());}}/>}
 </>;
}
