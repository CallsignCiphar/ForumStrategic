"use client";
import {ImageUpload} from '@psf/editor/image-upload';
import {IconLibraryPicker} from './IconLibraryPicker';
import {useCallback,useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {ArrowDown,ArrowUp,GripVertical,Plus,Trash2} from 'lucide-react';
import type {Image,TaxonomyAdmin,TaxonomyCategory,TaxonomyKind} from '@psf/contracts';
import {AccountError,accountApi} from '@/lib/auth-client';
import {WorkspaceDialog} from './WorkspaceDialog';
import {guardHistory} from '@/lib/navigation-guard';

type Item=TaxonomyAdmin['items'][number];
type Asset={id:string}&Image;
const titles:Record<TaxonomyKind,string>={topic:'Topic',subtopic:'Subtopic',report_category:'Report category',research_category:'Research category',gallery_category:'Gallery category',content_label:'Content label'};
function values(item:TaxonomyCategory|null,kind:TaxonomyKind,parentId:string|null){
 const gallery=kind==='gallery_category';
 return {
  kind:item?.kind||kind, parentId:item?.parentId||parentId,
  name:item?.name||'', slug:item?.slug||'', description:item?.description||'',
  heroMediaId:item?.heroMediaId||null, iconMediaId:item?.iconMediaId||null,
  seoTitle:item?.seoTitle||'', seoDescription:item?.seoDescription||'',
  active:item?.active??gallery, showInNav:item?.showInNav??false,
  showQuickAccess:item?.showQuickAccess??false, showHomeDesk:item?.showHomeDesk??false,
  ...(gallery?{showGalleryFilter:item?.showGalleryFilter??true,acceptGalleryUploads:item?.acceptGalleryUploads??true}:{}),
 };
}
const slugify=(v:string)=>v.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80);

type EditState={item:Item|null;kind:TaxonomyKind;parentId:string|null};
export function TaxonomyManager({initial,kind}:{initial:TaxonomyAdmin;kind:TaxonomyKind}) {
 const router=useRouter(),first=initial.items.find(row=>row.kind===kind&&!row.parentId);
 const [data,setData]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [edit,setEdit]=useState<EditState>({item:first||null,kind,parentId:null}),[epoch,setEpoch]=useState(0),[editorDirty,setEditorDirty]=useState(false),[editorBusy,setEditorBusy]=useState(false),[discard,setDiscard]=useState(false),[action,setAction]=useState<{type:'merge'|'delete';item:Item}|null>(null);
 const trigger=useRef<HTMLElement|null>(null),notice=useRef<HTMLParagraphElement>(null),editorDirtyRef=useRef(false),blockedRef=useRef(false),continuation=useRef<(()=>void)|null>(null),editorColumn=useRef<HTMLDivElement>(null),focusEditor=useRef(false);blockedRef.current=busy||editorBusy;
 const onEditorState=useCallback((dirty:boolean,blocked:boolean)=>{editorDirtyRef.current=dirty;setEditorDirty(dirty);setEditorBusy(blocked);if(dirty||blocked){setMessage('');setError('');}},[]);
 const requestChange=(next:()=>void)=>{if(blockedRef.current)return;if(editorDirtyRef.current){continuation.current=next;setDiscard(true);}else next();};
 useEffect(()=>setData(initial),[initial]);
 useEffect(()=>{if(!message&&!error)return;const frame=requestAnimationFrame(()=>notice.current?.focus());return()=>cancelAnimationFrame(frame);},[message,error]);
 useEffect(()=>{const ask=(next:()=>void)=>{trigger.current=document.activeElement as HTMLElement;continuation.current=next;setDiscard(true);},stop=guardHistory({dirty:()=>editorDirtyRef.current||blockedRef.current,ask}),click=(e:MouseEvent)=>{const a=(e.target as Element).closest<HTMLAnchorElement>('a[href]');if(!a||a.target||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!editorDirtyRef.current&&!blockedRef.current)return;const url=new URL(a.href);if(url.pathname===location.pathname&&url.search===location.search)return;e.preventDefault();e.stopPropagation();ask(()=>location.assign(a.href));};document.addEventListener('click',click,true);return()=>{stop();document.removeEventListener('click',click,true);};},[]);
 const openEditor=(next:EditState)=>{focusEditor.current=true;setEdit(next);setEpoch(value=>value+1);};
 useLayoutEffect(()=>{
  const column=editorColumn.current;
  if(!focusEditor.current||!column)return;
  focusEditor.current=false;
  column.querySelector<HTMLElement>('#taxonomy-form-title')?.focus({preventScroll:true});
  if(matchMedia('(max-width:1023px)').matches){
   const topbar=document.querySelector('.workspace-topbar')?.getBoundingClientRect().bottom||64;
   window.scrollTo({top:Math.max(0,window.scrollY+column.getBoundingClientRect().top-topbar-16),behavior:'instant'});
  }
 },[edit,epoch]);
 const rows=data.items.filter(r=>r.kind===kind||kind==='topic'&&r.kind==='subtopic');
 const remember=(e:React.MouseEvent<HTMLButtonElement>)=>{setMessage('');setError('');trigger.current=e.currentTarget;};
 async function refresh(message:string,selectedId=edit.item?.id){const fresh=await accountApi<TaxonomyAdmin>('/admin/taxonomy'),selected=fresh.items.find(row=>row.id===selectedId)||fresh.items.find(row=>row.kind===kind&&!row.parentId);setData(fresh);setEdit({item:selected||null,kind:selected?.kind||kind,parentId:selected?.parentId||null});setEpoch(value=>value+1);editorDirtyRef.current=false;setEditorDirty(false);setAction(null);setMessage(message);router.refresh();}
 async function cancel(){try{await refresh('Changes discarded. The saved category is shown.');}catch(e){setError((e as Error).message);}}
 async function reorder(item:Item,direction:number,toId?:string){
  if(busy||editorDirty||editorBusy)return;const siblings=rows.filter(r=>r.parentId===item.parentId&&r.kind===item.kind),from=siblings.findIndex(r=>r.id===item.id),to=toId?siblings.findIndex(r=>r.id===toId):from+direction;
  if(to<0||to>=siblings.length||from===to)return;const ordered=[...siblings];ordered.splice(to,0,ordered.splice(from,1)[0]);
  setBusy(true);setError('');setMessage('');try{await accountApi('/admin/taxonomy/reorder','POST',{items:ordered.map(r=>({id:r.id,version:r.version}))});await refresh('Category order saved.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 function tree(parentId:string|null):React.ReactNode {
  const siblings=rows.filter(r=>r.parentId===parentId);
  return <ol className="taxonomy-tree" role="list">{siblings.map((r,index)=><li key={r.id} onDragOver={e=>{if(!busy&&!editorDirty&&!editorBusy)e.preventDefault();}} onDrop={e=>{e.preventDefault();e.stopPropagation();const source=rows.find(x=>x.id===e.dataTransfer.getData('text/psf-category'));if(source&&source.parentId===r.parentId&&source.kind===r.kind)void reorder(source,0,r.id);}}>
   <div className="taxonomy-list-row" data-selected={edit.item?.id===r.id}><span className="taxonomy-drag" draggable={!busy&&!editorDirty&&!editorBusy} aria-hidden onDragStart={e=>{e.dataTransfer.setData('text/psf-category',r.id);e.dataTransfer.effectAllowed='move';}}><GripVertical size={16}/></span><button type="button" className="taxonomy-select" aria-current={edit.item?.id===r.id?'true':undefined} disabled={busy||editorBusy} onClick={e=>{remember(e);requestChange(()=>openEditor({item:r,kind:r.kind,parentId:r.parentId}));}}>{r.icon&&<img src={r.icon.url} alt="" width={24} height={24}/>}<span>{r.name}<small className={r.active&&r.effectiveActive?"sr-only":undefined}>{r.active?(r.effectiveActive?'Active':'Parent inactive'):'Inactive'}</small></span><span className="taxonomy-item-count" aria-label={r.contentCount+' content items'}>{r.contentCount}</span></button><span className="taxonomy-order"><button type="button" className="icon-btn" aria-label={'Move '+r.name+' up'} disabled={busy||editorBusy||editorDirty||index===0} onClick={()=>void reorder(r,-1)}><ArrowUp size={15}/></button><button type="button" className="icon-btn" aria-label={'Move '+r.name+' down'} disabled={busy||editorBusy||editorDirty||index===siblings.length-1} onClick={()=>void reorder(r,1)}><ArrowDown size={15}/></button></span></div>{tree(r.id)}
  </li>)}</ol>;
 }
 const selected=edit.item,locked=busy||editorBusy||editorDirty;
 return <>{(error||message)&&<p ref={notice} tabIndex={-1} role={error?'alert':'status'} className={error?'auth-error':'auth-success'}>{error||message}</p>}<div className="taxonomy-workbench"><section className="taxonomy-catalogue" aria-label="Categories"><div className="taxonomy-catalogue-heading"><h2>{kind==='topic'?'Topics':kind==='content_label'?'Content labels':titles[kind].replace(/category$/i,'categories')}</h2><button className="btn btn-outline" disabled={busy||editorBusy} onClick={e=>{remember(e);requestChange(()=>openEditor({item:null,kind,parentId:null}));}}><Plus size={16}/>Add</button></div>{rows.length?tree(null):<p className="taxonomy-help">{kind==='content_label'?'Add a content label and activate it to make it available in article editors.':'Add the first category and its required artwork.'}</p>}<p className="taxonomy-catalogue-help">Use the arrows to change the order. Save or cancel edits before reordering.</p></section><div ref={editorColumn} className="taxonomy-editor-column"><button type="button" className="taxonomy-back text-link" onClick={()=>{trigger.current?.focus({preventScroll:true});trigger.current?.scrollIntoView({block:'center',behavior:'instant'});}}>← Back to categories</button><CategoryEditor key={(selected?.id||'new-'+edit.kind)+':'+(selected?.version||0)+':'+epoch} {...edit} items={data.items} onStateChange={onEditorState} onRemoveGallery={selected?.kind==='gallery_category'?e=>{
  remember(e);setAction({type:selected.contentCount?'merge':'delete',item:selected});
 }:undefined} onClose={()=>void cancel()} onSaved={id=>refresh('Category saved. Navigation and content views have been updated.',id)}/>{selected&&<section className="taxonomy-record-actions" aria-label="Category actions">{(selected.kind==='topic'||selected.kind==='report_category'&&!selected.parentId)&&<button type="button" className="btn btn-outline" disabled={busy||editorBusy} onClick={e=>{remember(e);requestChange(()=>openEditor({item:null,kind:selected.kind==='topic'?'subtopic':'report_category',parentId:selected.id}));}}>Add {selected.kind==='topic'?'subtopic':'subcategory'}</button>}<button type="button" className="btn btn-outline" disabled={locked} onClick={e=>{remember(e);setAction({type:'merge',item:selected});}}>Merge</button>{selected.kind!=='gallery_category'&&<button type="button" className="btn btn-ghost" disabled={locked||!!selected.contentCount||rows.some(row=>row.parentId===selected.id)} title={selected.contentCount?'Categories with content can be deactivated or merged.':undefined} onClick={e=>{remember(e);setAction({type:'delete',item:selected});}}>Delete empty {titles[selected.kind].toLowerCase()}</button>}</section>}</div></div>
  {discard&&<WorkspaceDialog title="Discard unsaved category changes?" trigger={trigger.current} onClose={()=>setDiscard(false)}><div className="workspace-modal-body"><p>Your entered changes will be discarded. Save the category first if you want to keep them.</p></div><footer className="workspace-modal-actions"><div className="btn-row"><button data-dialog-initial-focus className="btn btn-outline" disabled={editorBusy||busy} onClick={()=>setDiscard(false)}>Keep editing</button><button className="btn btn-primary" disabled={editorBusy||busy} onClick={()=>{editorDirtyRef.current=false;setEditorDirty(false);setDiscard(false);continuation.current?.();continuation.current=null;}}>Discard changes</button></div></footer></WorkspaceDialog>}
  {action&&<CategoryAction {...action} items={data.items} trigger={trigger.current} onClose={()=>setAction(null)} onSaved={()=>refresh(action.type==='merge'?'Categories merged. Existing labels and addresses resolve to the destination.':'Empty category removed. Its identity remains reserved.')}/>}
 </>;
}

function CategoryEditor({item,kind,parentId,items,onStateChange,onRemoveGallery,onClose,onSaved}:{item:Item|null;kind:TaxonomyKind;parentId:string|null;items:Item[];onStateChange:(dirty:boolean,blocked:boolean)=>void;onRemoveGallery?:(event:React.MouseEvent<HTMLButtonElement>)=>void;onClose:()=>void;onSaved:(id?:string)=>Promise<void>}) {
 const [data,setData]=useState(()=>values(item,kind,parentId)),[busy,setBusy]=useState(false),[uploading,setUploading]=useState(false),[error,setError]=useState(''),[field,setField]=useState(''),[discard,setDiscard]=useState(false),[stale,setStale]=useState(false),[pendingAssets,setPendingAssets]=useState({hero:false,icon:false});
 const [hero,setHero]=useState<Asset|null>(item?.hero&&item.heroMediaId?{...item.hero,id:item.heroMediaId}:null),[icon,setIcon]=useState<Asset|null>(item?.icon&&item.iconMediaId?{...item.icon,id:item.iconMediaId}:null);
 const baseline=useRef(JSON.stringify(values(item,kind,parentId))),form=useRef<HTMLFormElement>(null),errorRef=useRef<HTMLParagraphElement>(null),dirty=JSON.stringify(data)!==baseline.current||pendingAssets.hero||pendingAssets.icon;
 useEffect(()=>{if(error){const control=field?form.current?.elements.namedItem(field) as HTMLElement|null:null;(control||errorRef.current)?.focus();}},[error,field]);
 useEffect(()=>{onStateChange(dirty,busy||uploading);},[dirty,busy,uploading,onStateChange]);
 useEffect(()=>{if(!dirty&&!busy&&!uploading)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty,busy,uploading]);
 const update=(patch:Partial<typeof data>)=>{setData(d=>({...d,...patch}));setDiscard(false);setError('');setField('');};
 const close=()=>{if(busy||uploading)return;if(dirty){setDiscard(true);return;}onClose();};
 async function save(e:React.FormEvent){
  e.preventDefault();
  if(pendingAssets.hero||pendingAssets.icon){setError('Upload the selected image or clear the file before saving this category.');setField('');return;}
  setBusy(true);setError('');setField('');
  try{
   const payload={...data,...item?{version:item.version}:{}};
   if(item&&kind==='gallery_category'){
    if(data.showGalleryFilter===(item.showGalleryFilter??true)) delete payload.showGalleryFilter;
    if(data.acceptGalleryUploads===(item.acceptGalleryUploads??true)) delete payload.acceptGalleryUploads;
   }
   const saved=await accountApi<{item:Item}>('/admin/taxonomy'+(item?'/'+item.id:''),item?'PATCH':'POST',payload);
   baseline.current=JSON.stringify(data);await onSaved(saved.item.id);
  }catch(e){
   setError((e as Error).message);
   if(e instanceof AccountError){setField(e.field||'');if(e.code==='conflict'&&!e.field)setStale(true);}
  }finally{setBusy(false);}
 }
 const gallery=kind==="gallery_category";
 const parents=items.filter(r=>data.kind==='subtopic'?r.kind==='topic':r.kind==='report_category'&&!r.parentId&&r.id!==item?.id);
 return <section className="taxonomy-editor-panel"><h2 id="taxonomy-form-title" tabIndex={-1}>{(item?'Edit ':'New ')+titles[kind].toLowerCase()}</h2><form method="post" ref={form} aria-labelledby="taxonomy-form-title" onSubmit={save} className="taxonomy-form"><div className="taxonomy-editor-body">
 {gallery&&<p className="mb-5 rounded-2xl bg-mint-100 p-4 text-[14px] text-brand-900">Gallery categories are separate from article topics. Each one becomes a filter on the gallery page and a choice on the photo upload form.</p>}
 {error&&<p className="auth-error" role="alert" tabIndex={-1} ref={errorRef}>{error}</p>}{stale&&<p className="taxonomy-help">Your edits are retained here. Cancel when you are ready to load the current category.</p>}
 <fieldset disabled={busy||uploading||stale} className="taxonomy-fields auth-form">
 {(kind==='subtopic'||kind==='report_category')&&<label>Parent {kind==='subtopic'?'topic':'category'}<select name="parentId" value={data.parentId||''} required={kind==='subtopic'} onChange={e=>update({parentId:e.target.value||null})}><option value="">{kind==='subtopic'?'Choose topic':'Top-level category'}</option>{parents.map(r=><option value={r.id} key={r.id}>{r.name}{!r.active?' (inactive)':''}</option>)}</select></label>}
 <div className="taxonomy-form-pair"><label>Name <span className="text-danger-700" aria-hidden>*</span><input name="name" value={data.name} required minLength={2} maxLength={40} onChange={e=>update({name:e.target.value,...!item&&data.slug===slugify(data.name)?{slug:slugify(e.target.value)}:{}})}/></label><label>Slug <span className="text-danger-700" aria-hidden>*</span><input name="slug" value={data.slug} required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} onChange={e=>update({slug:e.target.value})}/><small>{gallery&&data.slug?<>{'forumstrategic.com/gallery?category='+data.slug}<br/></>:null}Lowercase words separated by hyphens. {kind==='content_label'?'Earlier names remain linked to this label.':'Old URLs keep redirecting after a rename.'}</small></label></div>
 <label>Description{kind==='topic'?(data.active?' *':' (required to activate)'):' (optional)'}<textarea required={kind==='topic'&&data.active} name="description" rows={3} value={data.description} maxLength={kind==='subtopic'?120:280} onChange={e=>update({description:e.target.value})}/><small>{data.description.length}/{kind==='subtopic'?120:280} characters</small></label>
 </fieldset>
 {!['gallery_category','content_label'].includes(kind)&&<div className="taxonomy-assets">{['topic','report_category'].includes(kind)&&<TaxonomyAsset kind="hero" value={hero} disabled={busy||uploading||stale} onBusy={setUploading} onPending={v=>setPendingAssets(p=>({...p,hero:v}))} onChange={v=>{setHero(v);update({heroMediaId:v?.id||null});}}/>}<TaxonomyAsset kind="icon" required={['topic','subtopic'].includes(kind)&&data.active} requiredForActivation={['topic','subtopic'].includes(kind)} value={icon} disabled={busy||uploading||stale} onBusy={setUploading} onPending={v=>setPendingAssets(p=>({...p,icon:v}))} onChange={v=>{setIcon(v);update({iconMediaId:v?.id||null});}}/></div>}
 {kind!=='content_label'&&<fieldset disabled={busy||uploading||stale} className="taxonomy-fields auth-form taxonomy-seo"><legend className="sr-only">Search appearance</legend><label>SEO title (optional)<input name="seoTitle" value={data.seoTitle} maxLength={60} onChange={e=>update({seoTitle:e.target.value})}/></label><details className="taxonomy-more-settings"><summary>SEO description</summary><label>SEO description (optional)<textarea name="seoDescription" value={data.seoDescription} maxLength={160} onChange={e=>update({seoDescription:e.target.value})}/></label></details></fieldset>}
 <fieldset disabled={busy||uploading||stale} className="taxonomy-fields auth-form taxonomy-visibility">
 <div className="taxonomy-flags">
  {gallery ? <>
   <VisibilitySwitch name="showGalleryFilter" checked={data.active&&!!data.showGalleryFilter} disabled={!data.active} onChange={showGalleryFilter=>update({showGalleryFilter})} label="Show as a gallery filter" desc="Visible"/>
   <VisibilitySwitch name="acceptGalleryUploads" checked={data.active&&!!data.acceptGalleryUploads} disabled={!data.active} onChange={acceptGalleryUploads=>update({acceptGalleryUploads})} label="Accept new uploads" desc="Off keeps existing photos but hides it from the upload form"/>
  </> : <>
   <VisibilitySwitch name="active" checked={data.active} onChange={active=>update({active})} label={kind==='content_label'?'Available in the editor':'Active'}/>
   {kind!=='content_label'&&<VisibilitySwitch checked={data.showInNav} onChange={showInNav=>update({showInNav})} disabled={!data.active} label="Show in main navigation" desc={!data.active?"Available after activation.":undefined}/>}
  </>}
  {kind==='topic'&&<>
   <VisibilitySwitch checked={data.showQuickAccess} onChange={showQuickAccess=>update({showQuickAccess})} label="Show in home quick access"/>
   <VisibilitySwitch checked={data.showHomeDesk} onChange={showHomeDesk=>update({showHomeDesk})} label="Show as home desk"/>
  </>}
 </div>
 {gallery ? (item&&<details className="taxonomy-more-settings" key={item.id} open={!item.active||undefined}><summary>Category availability</summary>
  <VisibilitySwitch name="active" checked={data.active} onChange={active=>update({active})} label="Active category" desc="An inactive category hides its published photos. Reactivating it makes those photos available again."/>
 </details>) : <p className="taxonomy-help">Inactive categories are hidden from navigation and new submissions. Existing publications and their addresses remain available.</p>}
 </fieldset>
 </div><footer className="taxonomy-editor-actions">{discard&&<p role="alert">You have unsaved changes. <button type="button" className="text-link" disabled={busy||uploading} onClick={onClose}>Discard changes</button></p>}<div className="btn-row">{onRemoveGallery&&<button type="button" className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 font-semibold text-danger-700 hover:bg-danger-50 sm:mr-auto" disabled={busy||dirty||uploading||stale} onClick={onRemoveGallery}><Trash2 className="size-4" aria-hidden/>Delete</button>}<button data-dialog-cancel type="button" className="btn btn-outline" disabled={busy||uploading} onClick={close}>Cancel</button><button className="btn btn-primary" disabled={busy||uploading||stale}>{busy?'Saving…':'Save'}</button></div></footer></form></section>;
}

function VisibilitySwitch({name,checked,onChange,label,desc,disabled}:{name?:string;checked:boolean;onChange:(checked:boolean)=>void;label:string;desc?:string;disabled?:boolean}){
 const descriptionId=useId();
 return <label className="taxonomy-switch">
  <span><span className="block font-semibold">{label}</span>{desc&&<small id={descriptionId} className="block text-[13px] text-ink-500">{desc}</small>}</span>
  <input className="peer sr-only" name={name} type="checkbox" role="switch" aria-label={label} aria-describedby={desc?descriptionId:undefined} disabled={disabled} checked={checked} onChange={event=>onChange(event.target.checked)}/>
  <span aria-hidden className="relative h-7 w-12 shrink-0 rounded-full bg-ink-300 transition-colors peer-checked:bg-brand-700 peer-disabled:opacity-50 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600 after:absolute after:top-1 after:left-1 after:size-4 after:rounded-full after:bg-white after:shadow-soft after:transition-transform peer-checked:after:translate-x-5"/>
 </label>;
}

function TaxonomyAsset({kind,value,required=false,requiredForActivation=false,disabled,onBusy,onPending,onChange}:{kind:'hero'|'icon';required?:boolean;requiredForActivation?:boolean;value:Asset|null;disabled:boolean;onBusy:(busy:boolean)=>void;onPending:(pending:boolean)=>void;onChange:(value:Asset|null)=>void}) {
 return <section className="taxonomy-asset"><h3>{kind==='hero'?'Hero image':'Category icon'}{required?' *':requiredForActivation?' (required to activate)':' (optional)'}</h3>{value&&<figure><img className={'taxonomy-asset-'+kind} src={value.url} alt={value.alt}/><figcaption>{value.alt}</figcaption></figure>}<ImageUpload kind={kind==='hero'?'topic-hero':'topic-icon'} endpoint="/api/v1/admin/taxonomy/media" disabled={disabled} onBusy={onBusy} onPending={onPending} onUploaded={d=>onChange(d.media)} publicUpload/>{kind==='icon'&&<IconLibraryPicker endpoint="/api/v1/admin/taxonomy/media" disabled={disabled} onBusy={onBusy} onPicked={d=>onChange(d)}/>}{value&&<button type="button" className="btn btn-ghost" disabled={disabled} onClick={()=>onChange(null)}>Remove {kind}</button>}</section>;
}

function CategoryAction({item,type,items,trigger,onClose,onSaved}:{item:Item;type:'merge'|'delete';items:Item[];trigger:HTMLElement|null;onClose:()=>void;onSaved:()=>Promise<void>}) {
 const [target,setTarget]=useState(''),[plan,setPlan]=useState<{token:string;contentCount:number;placementsEnding:number;children:{name:string;mergeInto:string|null}[]}|null>(null),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');const completed=useRef(false),impact=useRef<HTMLDivElement>(null),errorRef=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{if(error)errorRef.current?.focus();},[error]);
 useEffect(()=>{if(plan)impact.current?.focus();},[plan]);
 async function run(review=false){setBusy(true);setError('');try{if(review){setPlan(await accountApi('/admin/taxonomy/'+item.id+'/merge?target='+target));return;}if(type==='delete')await accountApi('/admin/taxonomy/'+item.id,'DELETE',{version:item.version});else await accountApi('/admin/taxonomy/'+item.id+'/merge','POST',{targetId:target,token:plan?.token});completed.current=true;await onSaved();}catch(e){completed.current=false;setError((e as Error).message);setPlan(null);setConfirmed(false);}finally{setBusy(false);}}
 return <WorkspaceDialog title={(type==='merge'?'Merge ':'Delete ')+item.name} trigger={trigger} restoreFocus={()=>!completed.current} onClose={()=>{if(!busy)onClose();}}><div className="workspace-modal-body auth-form">{error&&<p ref={errorRef} tabIndex={-1} role="alert" className="auth-error">{error}</p>}{type==='delete'?<p>{item.kind==='content_label'?'This label has no content. Its identity and earlier names remain reserved.':'This category has no content. Its URL will remain unavailable and cannot be reused by another category.'}</p>:<><p>Move this category’s content to an active destination. {item.kind==='content_label'?'Existing labels will resolve to the destination name. Publication dates and saved text are retained.':'Existing URLs will redirect there, and publication dates and saved text will be retained.'}</p><label>Destination category<select disabled={busy} value={target} onChange={e=>{setTarget(e.target.value);setPlan(null);setConfirmed(false);}}><option value="">Choose destination</option>{items.filter(r=>r.id!==item.id&&r.kind===item.kind&&r.effectiveActive&&r.parentId!==item.id).map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label><button className="btn btn-outline" disabled={busy||!target} onClick={()=>void run(true)}>Review merge</button>{plan&&<div className="taxonomy-merge-preview" tabIndex={-1} ref={impact}><h3>Review the impact</h3><p>{plan.contentCount} content items will use the destination category.</p>{plan.placementsEnding>0&&<p>{plan.placementsEnding} featured placements from the source will end. The destination’s placements remain.</p>}{plan.children.length>0&&<ul>{plan.children.map(c=><li key={c.name}>{c.name}: {c.mergeInto?'merge with the matching destination subcategory':'move to the destination'}</li>)}</ul>}<label className="auth-check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I have reviewed this merge and its redirects.</label></div>}</>}</div><footer className="workspace-modal-actions"><div className="btn-row"><button data-dialog-cancel type="button" className="btn btn-outline" disabled={busy} onClick={onClose}>Cancel</button><button type="button" className="btn btn-primary" disabled={busy||type==='merge'&&(!plan||!confirmed)} onClick={()=>void run()}>{busy?'Saving…':type==='merge'?'Merge categories':'Delete empty category'}</button></div></footer></WorkspaceDialog>;
}
