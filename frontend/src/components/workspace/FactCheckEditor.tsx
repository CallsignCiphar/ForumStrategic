"use client";
/* Fact check editor: Story, Myth, Truth, sources, search and sharing, and the publish panel.
   Uses the same cards, fields, upload dialog and crop tool as the rest of the admin. */
import {useEffect,useId,useMemo,useRef,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {Check,Circle,ExternalLink,ImagePlus,Trash2} from 'lucide-react';
import {ImageUpload} from '@psf/editor/image-upload';
import {DEFAULT_STAMP,FACT_MIN_WORDS,FACT_SUMMARY_MIN,FACT_TITLE_MIN,FACT_VERDICTS,VERDICT_TONE,wordCount,type FactCheckAdminItem,type FactImage,type FactStamp,type FactVerdict} from '../../../../shared/fact-check';
import {IMAGE_RULES,imageRuleHint} from '../../../../shared/image-rules';
import {accountApi} from '@/lib/auth-client';
import {btn} from '@/components/ui';
import {toast} from '@/components/proto/toast';
import {Card,PageHead,Status} from './WorkspaceKit';
import {WorkspaceDialog} from './WorkspaceDialog';
import '@/styles/fact-check.css';

type Img=(FactImage&{id:string})|null;
type Topic={slug:string;name:string};
const TODAY=()=>new Date(Date.now()+5*3600000).toISOString().slice(0,10);
const pkt=(local:string)=>new Date(local+':00+05:00').toISOString();
const clamp=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n));
const initial=(item?:FactCheckAdminItem)=>({
 title:item?.title||'',summary:item?.summary||'',verdict:(item?.verdict||'False') as FactVerdict,topicSlug:item?.topicSlug||'',byline:item?.byline||'PSF Desk',
 mythText:item?.mythText||'',truthText:item?.truthText||'',mythImage:(item?.mythImage||null) as Img,truthImage:(item?.truthImage||null) as Img,
 mythStamp:item?.mythStamp||DEFAULT_STAMP,truthStamp:item?.truthStamp||DEFAULT_STAMP,
 mythSourceLabel:item?.mythSource.label||'',mythSourceUrl:item?.mythSource.url||'',truthSourceLabel:item?.truthSource.label||'',truthSourceUrl:item?.truthSource.url||'',
 spreadOn:item?.spreadOn||'',firstSeen:item?.firstSeen||'',relatedPath:item?.relatedPath||'',seoTitle:item?.seoTitle||'',seoDescription:item?.seoDescription||'',
});
type Form=ReturnType<typeof initial>;

/** One side of the story: text, image with a draggable stamp, optional source. */
function Side({kind,form,set,locked}:{kind:'myth'|'truth';form:Form;set:(next:Partial<Form>)=>void;locked:boolean}){
 const myth=kind==='myth',Name=myth?'Myth':'Truth',text=myth?form.mythText:form.truthText,image=myth?form.mythImage:form.truthImage,stamp=myth?form.mythStamp:form.truthStamp;
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),actions=useId(),add=useRef<HTMLButtonElement>(null),frame=useRef<HTMLDivElement>(null),drag=useRef<{dx:number;dy:number}|null>(null);
 const words=wordCount(text),short=words<FACT_MIN_WORDS;
 const patch=(next:Record<string,unknown>)=>set(next as Partial<Form>);
 const setStamp=(next:Partial<FactStamp>)=>patch({[kind+'Stamp']:{...stamp,...next}});
 function move(event:React.PointerEvent){
  if(!drag.current||!frame.current)return;const box=frame.current.getBoundingClientRect();
  setStamp({x:clamp(Math.round((event.clientX-box.left-drag.current.dx)/box.width*100),0,100-stamp.scale/2),y:clamp(Math.round((event.clientY-box.top-drag.current.dy)/box.height*100),0,92)});
 }
 return <Card title={Name} desc={myth?'The false claim as it circulated.':'What the evidence shows.'}>
  <div className="fc-side auth-form">
   <label className="fc-field">{myth?'What is being claimed':'What is true'}
    <textarea rows={7} value={text} maxLength={12000} disabled={locked} onChange={e=>patch({[kind+'Text']:e.target.value})} aria-describedby={kind+'-words'}/>
    <small id={kind+'-words'} className={short?'fc-count fc-count-short':'fc-count fc-count-ok'}>{words} / {FACT_MIN_WORDS} words minimum{short?'':' reached'}</small>
   </label>
   <div className="fc-image">
    <span className="fc-label">{Name} image <small>{imageRuleHint(IMAGE_RULES['fact-check'])}</small></span>
    {image?<div ref={frame} className="fc-frame" onPointerMove={move} onPointerUp={()=>{drag.current=null;}} onPointerLeave={()=>{drag.current=null;}}>
     <img src={image.url} alt={image.alt} draggable={false}/>
     <span className={'fc-stamp fc-stamp-'+kind} role="img" aria-label={Name+' stamp, drag to move'} style={{left:stamp.x+'%',top:stamp.y+'%',width:stamp.scale+'%'}}
      onPointerDown={e=>{if(locked)return;const box=e.currentTarget.getBoundingClientRect();drag.current={dx:e.clientX-box.left,dy:e.clientY-box.top};e.currentTarget.setPointerCapture(e.pointerId);}}>{Name.toUpperCase()}</span>
    </div>:<div className="fc-frame fc-empty"><ImagePlus aria-hidden className="size-6"/><span>No image yet</span></div>}
    <div className="btn-row">
     <button ref={add} type="button" className="btn btn-outline" disabled={locked} onClick={()=>setOpen(true)}>{image?'Replace image':'Upload image'}</button>
     {image&&<button type="button" className="btn btn-ghost" disabled={locked} onClick={()=>patch({[kind+'Image']:null})}><Trash2 className="size-4" aria-hidden/>Remove</button>}
    </div>
    {image&&<fieldset className="fc-stamp-controls" disabled={locked}><legend>{Name} stamp</legend>
     <label>Size<input type="range" min={14} max={60} value={stamp.scale} onChange={e=>setStamp({scale:Number(e.target.value)})}/></label>
     <label>Left<input type="range" min={0} max={90} value={stamp.x} onChange={e=>setStamp({x:Number(e.target.value)})}/></label>
     <label>Top<input type="range" min={0} max={90} value={stamp.y} onChange={e=>setStamp({y:Number(e.target.value)})}/></label>
     <small>You can also drag the stamp on the image. It is added automatically and appears on the page and the share image.</small>
    </fieldset>}
   </div>
   <div className="fc-grid-2">
    <label className="fc-field">Source name (optional)<input value={myth?form.mythSourceLabel:form.truthSourceLabel} maxLength={120} disabled={locked} onChange={e=>patch({[kind+'SourceLabel']:e.target.value})}/></label>
    <label className="fc-field">Source link (optional)<input type="url" inputMode="url" placeholder="https://" value={myth?form.mythSourceUrl:form.truthSourceUrl} maxLength={1000} disabled={locked} onChange={e=>patch({[kind+'SourceUrl']:e.target.value})}/></label>
   </div>
  </div>
  {open&&<WorkspaceDialog title={'Upload '+kind+' image'} trigger={add.current} className="media-upload-dialog" onClose={()=>{if(!busy)setOpen(false);}}>
   <div className="workspace-modal-body"><ImageUpload actionsTarget={actions} kind="fact-check" endpoint="/api/v1/admin/fact-checks/media" initial={{alt:image?.alt||'',credit:'PSF'}} onBusy={setBusy} onUploaded={d=>{patch({[kind+'Image']:d.media});setOpen(false);}}/></div>
   <footer className="workspace-modal-actions media-action-footer"><button type="button" className="btn btn-outline" data-dialog-cancel disabled={busy} onClick={()=>setOpen(false)}>Cancel</button><div id={actions} className="media-action-slot"/></footer>
  </WorkspaceDialog>}
 </Card>;
}

export function FactCheckEditor({item,topics,canDelete}:{item?:FactCheckAdminItem;topics:Topic[];canDelete:boolean}){
 const router=useRouter(),[record,setRecord]=useState(item),[form,setForm]=useState(()=>initial(item)),[base,setBase]=useState(()=>JSON.stringify(initial(item))),[busy,setBusy]=useState(''),[error,setError]=useState(''),[schedule,setSchedule]=useState(false),[when,setWhen]=useState(''),errorRef=useRef<HTMLParagraphElement>(null);
 const dirty=JSON.stringify(form)!==base,locked=!!busy||record?.status==='deleted';
 const set=(next:Partial<Form>)=>setForm(f=>({...f,...next}));
 useEffect(()=>{if(error)errorRef.current?.focus();},[error]);
 useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>e.preventDefault();window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
 const gaps=useMemo(()=>[
  ...form.title.trim().length<FACT_TITLE_MIN?['Title ('+FACT_TITLE_MIN+'+ characters)']:[],
  ...form.summary.trim().length<FACT_SUMMARY_MIN?['Summary ('+FACT_SUMMARY_MIN+'+ characters)']:[],
  ...wordCount(form.mythText)<FACT_MIN_WORDS?['Myth text ('+FACT_MIN_WORDS+'+ words)']:[],
  ...wordCount(form.truthText)<FACT_MIN_WORDS?['Truth text ('+FACT_MIN_WORDS+'+ words)']:[],
  ...!form.mythImage?['Myth image']:[],...!form.truthImage?['Truth image']:[],
 ],[form]);
 const payload=()=>({
  title:form.title.trim(),summary:form.summary.trim(),verdict:form.verdict,topicSlug:form.topicSlug||null,byline:form.byline.trim()||'PSF Desk',
  mythText:form.mythText,truthText:form.truthText,mythImageId:form.mythImage?.id||null,truthImageId:form.truthImage?.id||null,mythStamp:form.mythStamp,truthStamp:form.truthStamp,
  mythSourceLabel:form.mythSourceLabel||null,mythSourceUrl:form.mythSourceUrl||null,truthSourceLabel:form.truthSourceLabel||null,truthSourceUrl:form.truthSourceUrl||null,
  spreadOn:form.spreadOn||null,firstSeen:form.firstSeen||null,relatedPath:form.relatedPath||null,seoTitle:form.seoTitle||null,seoDescription:form.seoDescription||null,
 });
 async function save(then?:'publish'|'schedule'|'unpublish'){
  setError('');setBusy(then||'save');
  try{
   if(then==='schedule'&&!when)throw new Error('Choose the date and time to publish.');
   const saved=await accountApi<{item:FactCheckAdminItem}>('/admin/fact-checks'+(record?'/'+record.id:''),record?'PATCH':'POST',record?{...payload(),version:record.version}:payload());
   let current=saved.item;
   if(then)current=(await accountApi<{item:FactCheckAdminItem}>('/admin/fact-checks/'+current.id+'/actions','POST',{action:then,version:current.version,publishAt:then==='schedule'?pkt(when):null})).item;
   setRecord(current);const next=initial(current);setForm(next);setBase(JSON.stringify(next));
   toast(then==='publish'?'Fact check published':then==='schedule'?'Fact check scheduled':then==='unpublish'?'Fact check unpublished':'Draft saved');
   if(!record)router.replace('/admin/fact-checks/'+current.id);else router.refresh();
  }catch(e){setError((e as Error).message);}
  finally{setBusy('');}
 }
 const state=!record?'draft':record.status==='published'&&record.publishedAt&&new Date(record.publishedAt)>new Date()?'scheduled':record.status;
 const live=state==='published';
 const verdictTone=VERDICT_TONE[form.verdict];
 return <form className="fc-editor" onSubmit={e=>{e.preventDefault();void save();}}>
  <PageHead crumbs={[{label:'Fact checks',href:'/admin/fact-checks'},{label:record?'Edit':'New'}]} title={record?'Edit fact check':'New fact check'} desc="Write the claim and the truth. A single share image with both is made when you publish."
   badge={record?<Status s={({published:'Live',scheduled:'Scheduled',draft:'Draft',unpublished:'Inactive',deleted:'Deleted'} as Record<string,string>)[state]}/>:undefined}
   actions={record?.publicPath?<Link className={btn('secondary','md','rounded-full')} href={record.publicPath} target="_blank">View on site<ExternalLink className="size-4" aria-hidden/></Link>:undefined}/>
  {error&&<p ref={errorRef} role="alert" tabIndex={-1} className="auth-error">{error}</p>}
  {record?.status==='deleted'&&<p className="auth-error">This fact check is in Deleted. Restore it from the list to edit it.</p>}
  <div className="fc-layout">
   <div className="fc-main">
    <Card title="Story">
     <div className="fc-side auth-form">
      <label className="fc-field">Title<input value={form.title} minLength={FACT_TITLE_MIN} maxLength={120} required disabled={locked} onChange={e=>set({title:e.target.value})}/><small className="fc-count">{form.title.length} / 120 characters, {FACT_TITLE_MIN} minimum. State the claim being checked.</small></label>
      <label className="fc-field">Summary<textarea rows={2} value={form.summary} minLength={FACT_SUMMARY_MIN} maxLength={200} disabled={locked} onChange={e=>set({summary:e.target.value})}/><small className="fc-count">{form.summary.length} / 200 characters, {FACT_SUMMARY_MIN} minimum. Shown on cards and the share image.</small></label>
      <div className="fc-grid-2">
       <fieldset className="fc-field fc-verdicts" disabled={locked}><legend>Verdict</legend>
        <div className="flex flex-wrap gap-2">{FACT_VERDICTS.map(v=><label key={v} className={'fc-verdict'+(form.verdict===v?' is-on':'')} style={form.verdict===v?{background:VERDICT_TONE[v].bg,color:VERDICT_TONE[v].fg,borderColor:VERDICT_TONE[v].fg}:undefined}><input type="radio" name="verdict" className="sr-only" checked={form.verdict===v} onChange={()=>set({verdict:v})}/>{v}</label>)}</div>
       </fieldset>
       <label className="fc-field">Topic<select value={form.topicSlug} disabled={locked} onChange={e=>set({topicSlug:e.target.value})}><option value="">No topic selected</option>{topics.map(t=><option key={t.slug} value={t.slug}>{t.name}</option>)}</select></label>
      </div>
     </div>
    </Card>
    <Side kind="myth" form={form} set={set} locked={locked}/>
    <Side kind="truth" form={form} set={set} locked={locked}/>
    <Card title="Details" desc="All optional.">
     <div className="fc-side auth-form">
      <div className="fc-grid-2">
       <label className="fc-field">Published by<input value={form.byline} minLength={2} maxLength={80} disabled={locked} onChange={e=>set({byline:e.target.value})}/><small className="fc-count">Shown as the byline. Defaults to PSF Desk.</small></label>
       <label className="fc-field">First seen<input type="date" max={TODAY()} value={form.firstSeen} disabled={locked} onChange={e=>set({firstSeen:e.target.value})}/></label>
      </div>
      <label className="fc-field">Where it spread<input value={form.spreadOn} maxLength={200} placeholder="For example, X, WhatsApp, Facebook" disabled={locked} onChange={e=>set({spreadOn:e.target.value})}/></label>
      <label className="fc-field">Related PSF article or report<input value={form.relatedPath} placeholder="/articles/example-article" disabled={locked} onChange={e=>set({relatedPath:e.target.value})}/><small className="fc-count">Paste the page path. It appears as a link on the fact check.</small></label>
     </div>
    </Card>
    <Card title="Search and sharing" desc="Made from the title and summary. Change them only if you need to.">
     <div className="fc-side auth-form">
      <label className="fc-field">Search title<input value={form.seoTitle} maxLength={70} placeholder={form.title||'Uses the title'} disabled={locked} onChange={e=>set({seoTitle:e.target.value})}/><small className="fc-count">{(form.seoTitle||form.title).length} / 70</small></label>
      <label className="fc-field">Search description<textarea rows={2} value={form.seoDescription} maxLength={170} placeholder={form.summary||'Uses the summary'} disabled={locked} onChange={e=>set({seoDescription:e.target.value})}/><small className="fc-count">{(form.seoDescription||form.summary).length} / 170</small></label>
     </div>
    </Card>
   </div>
   <aside className="fc-side-panel" aria-label="Publish">
    <Card title="Publish">
     <p className="fc-preview" style={{background:verdictTone.bg,color:verdictTone.fg}}>{form.verdict}</p>
     <ul className="fc-checklist" aria-label="Before publishing">
      {['Title','Summary','Myth text','Truth text','Myth image','Truth image'].map(label=>{const missing=gaps.some(g=>g.startsWith(label));return <li key={label} className={missing?'':'is-done'}>{missing?<Circle className="size-4" aria-hidden/>:<Check className="size-4" aria-hidden/>}{label}</li>;})}
     </ul>
     {schedule&&<label className="fc-field">Publish at (PKT)<input type="datetime-local" value={when} onChange={e=>setWhen(e.target.value)} disabled={locked}/></label>}
     <div className="fc-actions">
      <button type="submit" className="btn btn-outline" disabled={locked||!dirty&&!!record}>{busy==='save'?'Saving…':'Save draft'}</button>
      {!live&&!schedule&&<button type="button" className="btn btn-primary" disabled={locked||gaps.length>0} onClick={()=>void save('publish')}>{busy==='publish'?'Publishing…':state==='scheduled'?'Publish now':'Publish now'}</button>}
      {!live&&!schedule&&<button type="button" className="btn btn-outline" disabled={locked||gaps.length>0} onClick={()=>setSchedule(true)}>Schedule</button>}
      {!live&&schedule&&<button type="button" className="btn btn-primary" disabled={locked||gaps.length>0||!when} onClick={()=>void save('schedule')}>{busy==='schedule'?'Scheduling…':'Confirm schedule'}</button>}
      {!live&&schedule&&<button type="button" className="btn btn-ghost" disabled={!!busy} onClick={()=>setSchedule(false)}>Cancel schedule</button>}
      {live&&<button type="button" className="btn btn-primary" disabled={locked||gaps.length>0||!dirty} onClick={()=>void save()}>{busy==='save'?'Saving…':'Update live page'}</button>}
      {live&&<button type="button" className="btn btn-outline" disabled={locked} onClick={()=>void save('unpublish')}>Unpublish</button>}
     </div>
     {gaps.length>0&&<p className="fc-note">To publish: {gaps.join(', ')}.</p>}
     <p className="fc-note">{live?'Saving changes updates the public page and the share image.':'Publishing creates the shareable Myth and Truth image and the public page.'}</p>
     {record?.publicPath&&<div className="fc-note"><p><strong>Share image</strong></p><a href={"/fact-check/"+record.slug+"/share.png"} target="_blank" rel="noreferrer"><img src={"/fact-check/"+record.slug+"/share.png"} alt="Share image preview" loading="lazy" style={{width:'100%',maxWidth:240,borderRadius:8,border:'1px solid #d4ddd7',display:'block',margin:'6px 0'}}/></a><a href={"/fact-check/"+record.slug+"/share.png"} download={record.slug+"-share.png"}>Download the share image</a></div>}
     {record&&canDelete&&state!=='deleted'&&<button type="button" className="btn btn-ghost fc-delete" disabled={locked} onClick={async()=>{setBusy('delete');setError('');try{await accountApi('/admin/fact-checks/'+record.id+'/actions','POST',{action:'delete',version:record.version,publishAt:null});toast('Fact check moved to Deleted');router.replace('/admin/fact-checks');router.refresh();}catch(e){setError((e as Error).message);}finally{setBusy('');}}}><Trash2 className="size-4" aria-hidden/>Delete</button>}
    </Card>
   </aside>
  </div>
 </form>;
}
