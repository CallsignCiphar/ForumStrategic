"use client";
/* The prototype's Tags screen on the real tag inventory. Merges and deletes keep the reviewed server plan. */
import {useEffect,useRef,useState,useTransition,type FormEvent} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
import {GitMerge,Plus} from 'lucide-react';
import type {TaxonomyBulkTagPlan,TaxonomyTag,TaxonomyTagPlan,TaxonomyTags} from '@psf/contracts';
import {accountApi} from '@/lib/auth-client';
import {formatShortDate} from '@/lib/format';
import {btn} from '@/components/ui';
import {inputCls} from '@/components/form';
import {DataTable} from '@/components/proto/DataTable';
import {ListFilters,type FilterChoice,type FilterSelect} from '@/components/proto/ListFilters';
import {Pagination} from '@/components/proto/Pagination';
import {toast} from '@/components/proto/toast';
import {PageHead,Tag} from './WorkspaceKit';
import {WorkspaceDialog} from './WorkspaceDialog';

type Row=TaxonomyTags['items'][number];
type Ask={kind:'add';trigger:HTMLElement}|{kind:'rename';tag:Row;trigger:HTMLElement}|{kind:'merge';tags:Row[];trigger:HTMLElement}|{kind:'delete';tags:Row[];trigger:HTMLElement};
const count=(n:number,word:string)=>n+' '+word+(n===1?'':'s');

export function TagManager({data}:{data:TaxonomyTags}){
 const router=useRouter(),sp=useSearchParams(),[pending,startTransition]=useTransition();
 const [selected,setSelected]=useState<Row[]>([]),[ask,setAsk]=useState<Ask|null>(null);
 const ids=selected.map(t=>t.id);
 function done(message:string){setAsk(null);setSelected([]);toast(message);startTransition(()=>router.refresh());}
 const toggle=(id:string)=>setSelected(list=>list.some(t=>t.id===id)?list.filter(t=>t.id!==id):[...list,...data.items.filter(t=>t.id===id)]);
 const toggleAll=()=>setSelected(list=>data.items.every(t=>list.some(x=>x.id===t.id))?list.filter(x=>!data.items.some(t=>t.id===x.id)):[...list,...data.items.filter(t=>!list.some(x=>x.id===t.id))]);
 const merge=(trigger:HTMLElement)=>{if(!selected.length){toast('Select the tags to merge first.');return;}if(selected.length>100){toast('Merge up to 100 tags at a time.');return;}setAsk({kind:'merge',tags:selected,trigger});};
 const selects:FilterSelect[]=[{key:'unused',label:'Unused only',options:[{label:'Yes',params:{usage:'unused'}},{label:'No',params:{usage:'used'}}]}];
 const sorts:FilterChoice[]=[{label:'Most used',params:{}},{label:'Newest',params:{sort:'newest'}},{label:'A to Z',params:{sort:'name'}}];
 const rows=data.items.map(tag=>({id:tag.id,label:tag.name,cells:{
  t:<button type="button" aria-label={'Rename '+tag.name} title="Rename" className="border-0 bg-transparent p-0 text-left font-semibold text-ink-900 cursor-pointer hover:text-brand-800 wrap-anywhere" onClick={e=>setAsk({kind:'rename',tag,trigger:e.currentTarget})}>{tag.name}</button>,
  slug:<span className="font-mono text-[12.5px] text-ink-500 wrap-anywhere">{tag.slug}</span>,
  u:<span className="font-semibold tabular-nums">{tag.contentCount.toLocaleString('en-GB')}</span>,
  c:<span className="text-ink-600 whitespace-nowrap">{tag.createdAt?formatShortDate(tag.createdAt).replace(/\bSept\b/,'Sep'):'None'}</span>,
 }}));
 return <>
  <PageHead title="Tags" crumbs={[{label:'Taxonomy',href:'/admin/taxonomy/topics'},{label:'Tags'}]} desc="Writers can add up to 10 tags per item. Merge near-duplicates to keep search clean." actions={<>
   <button type="button" className={btn('secondary','md','rounded-full')} onClick={e=>merge(e.currentTarget)}><GitMerge className="size-4" aria-hidden/>Merge tags</button>
   <button type="button" className={btn('primary','md','rounded-full')} onClick={e=>setAsk({kind:'add',trigger:e.currentTarget})}><Plus className="size-4" aria-hidden/>Add tag</button>
  </>}/>
  <div className="min-w-0" aria-busy={pending||undefined}>
   <ListFilters search={{placeholder:'Search tags',maxLength:80}} selects={selects} sorts={sorts} count={data.total} noun="tags"/>
   {selected.length>0&&<div role="group" aria-label="Selected tags" className="sticky top-[72px] z-10 mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-brand-900 text-white p-2 pl-4 shadow-pop animate-fade-in">
    <span role="status" className="text-sm font-semibold mr-auto">{selected.length} selected</span>
    <button type="button" className="h-9 px-3.5 rounded-full border-0 bg-white/12 text-[13px] font-semibold text-white cursor-pointer hover:bg-white/20" onClick={e=>merge(e.currentTarget)}>Merge into...</button>
    <button type="button" className="h-9 px-3.5 rounded-full border-0 bg-danger-700 text-[13px] font-semibold text-white cursor-pointer hover:bg-[#9a1d14]" onClick={e=>setAsk({kind:'delete',tags:selected,trigger:e.currentTarget})}>Delete</button>
    <button type="button" className="h-9 px-3 rounded-full border-0 bg-transparent text-[13px] font-semibold text-white/70 cursor-pointer hover:text-white" onClick={()=>setSelected([])}>Clear</button>
   </div>}
   <DataTable noun="tags" rows={rows} selection={{selected:ids,toggle,toggleAll}} mobile={{title:'t',meta:['slug','c'],end:'u'}}
    cols={[{key:'t',label:'Tag'},{key:'slug',label:'Slug'},{key:'u',label:'Uses',align:'right'},{key:'c',label:'Created'}]}/>
   <Pagination path="/admin/taxonomy/tags" query={sp.toString()} page={data.page} pageCount={data.pageCount} total={data.total} shown={data.items.length} pageSize={data.pageSize}/>
  </div>
  {(ask?.kind==='add'||ask?.kind==='rename')&&<NameDialog tag={ask.kind==='rename'?ask.tag:null} trigger={ask.trigger} onClose={()=>setAsk(null)} onSaved={done}/>}
  {ask?.kind==='merge'&&<MergeDialog tags={ask.tags} trigger={ask.trigger} onClose={()=>setAsk(null)} onSaved={done}/>}
  {ask?.kind==='delete'&&<DeleteDialog tags={ask.tags} trigger={ask.trigger} onClose={()=>setAsk(null)} onSaved={done} onPartial={()=>startTransition(()=>router.refresh())}/>}
 </>;
}

type DialogProps={trigger:HTMLElement;onClose:()=>void;onSaved:(message:string)=>void};
function Shell({title,trigger,onClose,busy,onSubmit,confirm,disabled,danger,error,children}:{title:string;trigger:HTMLElement;onClose:()=>void;busy:boolean;onSubmit:(event:FormEvent<HTMLFormElement>)=>void;confirm:string;disabled?:boolean;danger?:boolean;error:string;children:React.ReactNode}){
 return <WorkspaceDialog className="confirmation-dialog" title={title} trigger={trigger} onClose={()=>{if(!busy)onClose();}}>
  <form className="workspace-modal-form" onSubmit={event=>{event.preventDefault();if(!busy&&!disabled)onSubmit(event);}}>
   <div className="workspace-modal-body space-y-4">{children}{error&&<p className="auth-error" role="alert">{error}</p>}</div>
   <footer className="workspace-modal-actions"><button type="button" className="btn btn-outline" data-dialog-cancel disabled={busy} onClick={onClose}>Cancel</button><button className={danger?'btn btn-danger':'btn btn-primary'} disabled={busy||disabled}>{busy?'Saving…':confirm}</button></footer>
  </form>
 </WorkspaceDialog>;
}
function NameDialog({tag,trigger,onClose,onSaved}:DialogProps&{tag:Row|null}){
 const [name,setName]=useState(tag?.name||''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function save(){
  setBusy(true);setError('');
  try{await accountApi('/admin/taxonomy/tags'+(tag?'/'+tag.id:''),tag?'PATCH':'POST',tag?{version:tag.version,name}:{name});onSaved(tag?'Tag renamed':'Tag added');}
  catch(e){setError((e as Error).message);setBusy(false);}
 }
 return <Shell title={tag?'Rename tag':'Add tag'} trigger={trigger} onClose={onClose} busy={busy} error={error} onSubmit={()=>void save()} confirm={tag?'Save name':'Add tag'} disabled={!name.trim()||name.trim()===tag?.name}>
  <label className="block text-sm font-semibold">Tag name <span className="text-danger-700" aria-hidden>*</span><input className={inputCls+' mt-2'} required maxLength={40} value={name} data-dialog-initial-focus onChange={e=>setName(e.target.value)}/></label>
 </Shell>;
}
function MergeDialog({tags,trigger,onClose,onSaved}:DialogProps&{tags:Row[]}){
 const [q,setQ]=useState(''),[options,setOptions]=useState<TaxonomyTag[]|null>(null),[target,setTarget]=useState(''),[plan,setPlan]=useState<{token:string;items:number;name:string}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const single=tags.length===1,sources=useRef(tags.map(t=>t.id)).current,round=useRef(0);
 useEffect(()=>{
  const controller=new AbortController(),timer=setTimeout(()=>{accountApi<TaxonomyTags>('/admin/taxonomy/tags?'+new URLSearchParams({q,sort:'usage',pageSize:'100'}),'GET',undefined,controller.signal).then(d=>setOptions(d.items.filter(t=>!sources.includes(t.id)))).catch(e=>{if(!controller.signal.aborted)setError((e as Error).message);});},q?250:0);
  return()=>{clearTimeout(timer);controller.abort();};
 },[q,sources]);
 const review=useRef(async(id:string)=>{
  const mine=++round.current;setPlan(null);if(!id)return;setError('');
  try{
   if(single){const p=await accountApi<TaxonomyTagPlan>('/admin/taxonomy/tags/'+sources[0]+'?target='+id);if(mine===round.current)setPlan({token:p.token,items:p.source.contentCount,name:p.target!.name});}
   else{const p=await accountApi<TaxonomyBulkTagPlan>('/admin/taxonomy/tags/bulk-merge','POST',{sourceIds:sources,targetId:id,action:'review'});if(mine===round.current)setPlan({token:p.token,items:p.sources.reduce((n,t)=>n+t.contentCount,0),name:p.target.name});}
  }catch(e){if(mine===round.current)setError((e as Error).message);}
 }).current;
 async function save(){
  if(!plan)return;setBusy(true);setError('');
  try{
   if(single)await accountApi('/admin/taxonomy/tags/'+sources[0],'POST',{token:plan.token,targetId:target});
   else await accountApi('/admin/taxonomy/tags/bulk-merge','POST',{sourceIds:sources,targetId:target,action:'merge',token:plan.token});
   onSaved('Tags merged into '+plan.name);
  }catch(e){setError((e as Error).message);setPlan(null);setTarget('');setBusy(false);}
 }
 return <Shell title={'Merge '+count(tags.length,'tag')} trigger={trigger} onClose={onClose} busy={busy} error={error} onSubmit={()=>void save()} confirm="Merge tags" disabled={!plan}>
  <div className="flex flex-wrap gap-2">{tags.map(t=><Tag key={t.id}>{t.name}</Tag>)}</div>
  <label className="block text-sm font-semibold">Find the tag to keep<input type="search" className={inputCls+' mt-2'} value={q} maxLength={80} onChange={e=>{setQ(e.target.value);setTarget('');void review('');}}/></label>
  <label className="block text-sm font-semibold">Merge into <span className="text-danger-700" aria-hidden>*</span><select className={inputCls+' mt-2'} required value={target} onChange={e=>{setTarget(e.target.value);void review(e.target.value);}}><option value="">{options?options.length?'Choose a tag':'No matching tags':'Loading tags…'}</option>{options?.map(t=><option key={t.id} value={t.id}>{t.name} ({count(t.contentCount,'use')})</option>)}</select></label>
  <p className="m-0 text-[14px] text-ink-600" aria-live="polite">{plan?`${plan.items} tagged ${plan.items===1?'use moves':'uses move'} to “${plan.name}”. Saved editorial versions stay unchanged.`:target?'Checking what will change…':'Choose the tag to keep.'}</p>
 </Shell>;
}
function DeleteDialog({tags,trigger,onClose,onSaved,onPartial}:DialogProps&{tags:Row[];onPartial:()=>void}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),left=useRef(tags);
 const uses=tags.reduce((n,t)=>n+t.contentCount,0),one=tags.length===1?tags[0].name:'';
 async function remove(){
  setBusy(true);setError('');
  try{
   for(const tag of left.current){
    const plan=await accountApi<TaxonomyTagPlan>('/admin/taxonomy/tags/'+tag.id);
    await accountApi('/admin/taxonomy/tags/'+tag.id,'DELETE',{token:plan.token});
    left.current=left.current.filter(t=>t.id!==tag.id);
   }
   onSaved(count(tags.length,'tag')+' deleted');
  }catch(e){const done=tags.length-left.current.length;setError((done?count(done,'tag')+' deleted. ':'')+(e as Error).message);setBusy(false);if(done)onPartial();}
 }
 return <Shell title={one?'Delete this tag?':'Delete '+count(tags.length,'tag')+'?'} trigger={trigger} onClose={onClose} busy={busy} error={error} onSubmit={()=>void remove()} confirm="Delete" danger>
  <p className="m-0">{one?`“${one}” is`:'The selected tags are'} removed from published pages and current drafts ({count(uses,'tagged use')}). Saved editorial versions stay unchanged.</p>
 </Shell>;
}
