"use client";
import {FilterBar} from '@/components/proto/FilterBar';
import {formatShortDate} from '@/lib/format';
import {trapModalTab} from '@/lib/modal-focus';
import Image from "next/image";
import {GripVertical,Plus,TriangleAlert} from "lucide-react";
import {GalleryFeaturedManager} from "./GalleryFeaturedManager";
import Link from "next/link";
import {useEffect,useRef,useState,useTransition} from "react";
import {createPortal} from "react-dom";
import {useRouter} from "next/navigation";
import {accountApi} from "@/lib/auth-client";
import {workspaceDate} from "@/lib/workspace";
import type {FeaturedCandidate,FeaturedOverview,FeaturedPlacement,FeaturedPreview,FeaturedSlot} from "@/lib/featured";
const homeSlotNames:Record<string,string>={home_hero_lead:"Homepage hero",home_top_stories:"Top Stories",home_latest_featured:"Latest coverage",home_reports_featured:"Home reports",home_research_featured:"Home research"};
const labels:Record<string,string>={active:"Active",holding:"Holding after expiry",scheduled:"Scheduled",fallback:"Automatic",ended:"Ended",cancelled:"Cancelled"};
const localTime=(value:string|Date)=>new Date(new Date(value).getTime()+5*3600000).toISOString().slice(0,16);
type Choice={slot?:FeaturedSlot;position?:number;placement?:FeaturedPlacement;remove?:boolean;postId?:string};
function PlacementDialog({slots,choice,trigger,onClose,onSaved}:{slots:FeaturedSlot[];choice:Choice;trigger:HTMLElement|null;onClose:()=>void;onSaved:(text:string)=>void}){
 const p=choice.placement,locked=!!p&&p.state!=="scheduled",dialog=useRef<HTMLDialogElement>(null),cancel=useRef<HTMLButtonElement>(null),heading=useRef<HTMLHeadingElement>(null),errorRef=useRef<HTMLParagraphElement>(null);
 const [step,setStep]=useState(choice.remove?0:locked?2:0),[page,setPage]=useState(choice.slot?.page||"Home"),[slotKey,setSlotKey]=useState(choice.slot?.key||slots[0].key),[position,setPosition]=useState(choice.position||p?.position||1);
 const [selected,setSelected]=useState<FeaturedCandidate|null>(p?{id:(p.postId??p.itemId)||"",title:p.title,status:p.contentStatus,slug:"",href:p.href||"",kind:"",summary:"",author:null,image:null,publishedAt:null,scheduledAt:null}:null);
 const [query,setQuery]=useState(""),[candidates,setCandidates]=useState<FeaturedCandidate[]>([]),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[preview,setPreview]=useState<FeaturedPreview|null>(null),[replace,setReplace]=useState(false);
 const [start,setStart]=useState(localTime(p?.startsAt||new Date())),[end,setEnd]=useState(localTime(p?.endsAt||new Date(Date.now()+7*86400000))),[noEnd,setNoEnd]=useState(p? !p.endsAt:false);
 const previousStep=useRef(step);
 const slot=slots.find(s=>s.key===slotKey)!,pages=[...new Set(slots.map(s=>s.page))];
 useEffect(()=>{const d=dialog.current,previous=trigger,overflow=document.body.style.overflow;document.body.style.overflow="hidden";d?.showModal();cancel.current?.focus();return()=>{d?.close();document.body.style.overflow=overflow;requestAnimationFrame(()=>{if(previous?.isConnected)previous.focus();});};},[]);
 useEffect(()=>{if(previousStep.current!==step)heading.current?.focus();previousStep.current=step;},[step]);
 useEffect(()=>{if(error)errorRef.current?.focus();},[error]);
 useEffect(()=>{if(step!==1)return;let active=true;setLoading(true);const timer=setTimeout(()=>{accountApi<{items:FeaturedCandidate[]}>("/admin/featured?candidates=true&slot="+encodeURIComponent(slotKey)+"&q="+encodeURIComponent(query)+(choice.postId?"&selected="+encodeURIComponent(choice.postId):"")).then(r=>{if(active){setCandidates(r.items);if(choice.postId&&!selected){const preselected=r.items.find(i=>i.id===choice.postId);if(preselected)setSelected(preselected);}}}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});},250);return()=>{active=false;clearTimeout(timer);};},[step,slotKey,query]);
 const payload=()=>({slotKey,position,...selected&&["gallery","fact_check"].includes(selected.kind)||!selected&&p?.itemKind?{item:{kind:selected?.kind||p!.itemKind,id:selected?.id||p!.itemId}}:{postId:selected?.id},startsAt:locked?p!.startsAt:new Date(start+"+05:00").toISOString(),endsAt:noEnd?null:new Date(end+"+05:00").toISOString(),...(p?{id:p.id,version:p.version}:{})});
 const title=choice.remove?"Remove placement":p?"Edit placement":"Add placement";
 return createPortal(<dialog onKeyDown={e=>trapModalTab(e.currentTarget,e.nativeEvent)} ref={dialog} className="workspace-dialog publication-dialog featured-dialog" aria-labelledby="featured-dialog-title" onCancel={e=>{e.preventDefault();if(!busy)onClose();}}><form method="post" onSubmit={async e=>{
  e.preventDefault();setError("");
  if(choice.remove){setBusy(true);try{await accountApi("/admin/featured","POST",{action:"remove",id:p!.id,version:p!.version});onSaved("Placement removed. The section now uses its next selection or automatic fallback.");}catch(e){setError((e as Error).message);}finally{setBusy(false);}return;}
  if(step===0){setStep(1);return;}if(step===1){if(!selected){setError("Select a publication to continue.");return;}setStep(2);return;}
  setBusy(true);try{if(step===2){const value=await accountApi<FeaturedPreview>("/admin/featured","POST",{action:"preview",...payload()});setPreview(value);setReplace(false);setStep(3);}else{if(preview?.conflicts.length&&!replace){setError("Confirm the replacement or go back to choose another time.");return;}await accountApi("/admin/featured","POST",{action:"save",...payload(),replace:replace?preview?.conflicts:[]});onSaved(p?"Placement updated.":"Placement saved.");}}catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }}>
  <div className="workspace-dialog-inner"><h2 id="featured-dialog-title" ref={heading} tabIndex={-1}>{title}</h2>
  {!choice.remove&&<ol className="featured-steps" aria-label="Placement steps">{["Location","Content","Timing","Review"].map((name,i)=><li key={name} aria-current={i===step?"step":undefined}><span>{i+1}</span>{name}</li>)}</ol>}
  <div className="auth-form">
  {choice.remove?<><p>Remove <strong>{p?.title}</strong> from {slot.name}, position {position}?</p><p>The publication stays available on the website. This placement remains in the editorial history.</p></>:<>
   {step===0&&<><label>Page<select value={page} disabled={busy} onChange={e=>{const page=e.target.value;setPage(page);setSlotKey(slots.find(s=>s.page===page)!.key);setPosition(1);setSelected(null);}}>{pages.map(page=><option key={page}>{page}</option>)}</select></label><label>Section<select value={slotKey} disabled={busy} onChange={e=>{setSlotKey(e.target.value);setPosition(1);setSelected(null);}}>{slots.filter(s=>s.page===page).map(s=><option key={s.key} value={s.key}>{s.name}</option>)}</select></label><label>Position<select value={position} onChange={e=>setPosition(Number(e.target.value))}>{slot.positions.map(p=><option key={p.position} value={p.position}>Position {p.position}</option>)}</select></label><p className="featured-help">Accepts {slot.kinds.join(", ")}. Automatic fallback: {slot.fallback.toLowerCase()}.</p>{slot.positions[position-1]?.current&&<div className="featured-notice"><strong>Currently featured</strong><p>{slot.positions[position-1].current!.title}</p><small>{labels[slot.positions[position-1].state]}</small></div>}</>}
   {step===1&&<><label>Find content<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search title or web address" autoComplete="off"/></label><p className="featured-help">Published items and eligible scheduled items are shown. The item must be live by the placement start.</p>{loading?<p role="status">Finding publications…</p>:<fieldset className="featured-picker"><legend className="sr-only">Choose content</legend>{candidates.length?candidates.map(item=><label key={item.id} className="featured-choice" data-selected={selected?.id===item.id}><input type="radio" name="publication" checked={selected?.id===item.id} onChange={()=>setSelected(item)}/>{item.image&&<Image src={item.image.url} alt="" width={72} height={48} unoptimized={item.image.url.startsWith("/api/")}/>}<span><strong>{item.title}</strong><small>{item.kind==="gallery"?"Photograph":item.kind==="fact_check"?"Fact check":item.kind} · {item.status==="scheduled"?"Publishes "+workspaceDate(item.scheduledAt):workspaceDate(item.publishedAt)}{item.author?" · "+item.author:""}</small></span></label>):<p>No matching publications. Try another search or section.</p>}</fieldset>}</>}
   {step===2&&<>{selected&&<div className="featured-notice"><strong>{selected.title}</strong><p>{slot.page} / {slot.name} · Position {position}</p></div>}{locked&&<p>For a placement already running, you can change the end time. Add a replacement to change the item.</p>}<label>Start date and time (PKT)<input type="datetime-local" value={start} onChange={e=>setStart(e.target.value)} required disabled={busy||locked}/></label><label className="auth-check"><input type="checkbox" checked={noEnd} onChange={e=>setNoEnd(e.target.checked)} disabled={busy}/>No end date</label>{!noEnd&&<label>End date and time (PKT)<input type="datetime-local" value={end} onChange={e=>setEnd(e.target.value)} required disabled={busy}/></label>}<p className="featured-help">All times are Pakistan Standard Time (UTC+5). After expiry, the item stays featured until it is replaced or removed.</p></>}
   {step===3&&preview&&<><div className="featured-review-card">{preview.content.image&&<Image src={preview.content.image.url} alt={preview.content.image.alt||""} width={480} height={270} unoptimized={preview.content.image.url.startsWith("/api/")}/>}<strong>{preview.content.title}</strong><p>{preview.content.summary}</p></div><dl className="editorial-record"><div><dt>Location</dt><dd>{slot.page} / {slot.name} · Position {position}</dd></div><div><dt>Starts</dt><dd>{workspaceDate(new Date(start+"+05:00").toISOString())}</dd></div><div><dt>Ends</dt><dd>{noEnd?"No end date":workspaceDate(new Date(end+"+05:00").toISOString())}</dd></div></dl>{preview.conflicts.length>0&&<div className="featured-notice" data-warning="true"><strong>{preview.conflicts.length} overlapping {preview.conflicts.length===1?"placement":"placements"}</strong><ul>{preview.conflicts.map(c=><li key={c.id}>{workspaceDate(c.startsAt)} → {c.endsAt?workspaceDate(c.endsAt):"No end date"}</li>)}</ul><label className="auth-check"><input type="checkbox" checked={replace} onChange={e=>setReplace(e.target.checked)}/>Replace these placements from the chosen start. Later overlapping placements will be cancelled.</label></div>}{preview.duplicateInSection&&<p className="featured-notice">This item appears in another position during this period. It will be shown once in this section; the other position uses an automatic fallback.</p>}</>}
  </>}
  {error&&<p ref={errorRef} tabIndex={-1} className="auth-error" role="alert">{error}</p>}
  </div></div>
  <div className="workspace-dialog-actions"><button ref={cancel} className="btn btn-outline" type="button" disabled={busy} onClick={onClose}>Cancel</button>{!choice.remove&&step>0&&!locked&&<button className="btn btn-outline" type="button" disabled={busy} onClick={()=>{setError("");setStep(s=>s-1);}}>Back</button>}{locked&&step===3&&<button className="btn btn-outline" type="button" disabled={busy} onClick={()=>setStep(2)}>Back</button>}<button className={"btn "+(choice.remove?"btn-danger":"btn-primary")} disabled={busy||(!choice.remove&&step===1&&loading)}>{busy?(choice.remove?"Removing…":step===2?"Checking placement…":"Saving…"):choice.remove?"Remove placement":step===3?"Save placement":step===2?"Review placement":"Continue"}</button></div>
 </form></dialog>,document.body);
}

function PlacementOrder({slot,placements,onSaved}:{slot:FeaturedSlot;placements:FeaturedPlacement[];onSaved:()=>void}){
 const [order,setOrder]=useState(placements),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const alert=useRef<HTMLParagraphElement>(null);
 const positions=placements.map(row=>row.position);
 const dirty=order.some((row,index)=>row.id!==placements[index].id);
 useEffect(()=>{if(error)alert.current?.focus();},[error]);
 function move(from:number,to:number){
  setOrder(current=>{
   const draft=[...current];
   [draft[from],draft[to]]=[draft[to],draft[from]];
   return draft;
  });
  setError('');
 }
 return <form method="post" className="auth-form mt-5" aria-label={slot.name+' placement order'} onSubmit={async event=>{
  event.preventDefault();
  if(!dirty||busy)return;
  setBusy(true);setError('');
  try{
   await accountApi('/admin/featured','POST',{action:'reorder',slotKey:slot.key,order:order.map(({id,version})=>({id,version}))});
   onSaved();
  }catch(cause){setError((cause as Error).message);}
  finally{setBusy(false);}
 }}>
  <h3>Reorder current placements</h3>
  {error&&<p className="auth-error" role="alert" ref={alert} tabIndex={-1}>{error}</p>}
  <ol className="workspace-user-activity">
   {order.map((row,index)=><li key={row.id} className="flex flex-wrap items-center gap-3">
    <span className="min-w-0 break-words">Position {positions[index]} · {row.title}</span>
    <div className="btn-row">
     <button className="btn btn-outline" type="button" disabled={busy||index===0} aria-label={'Move '+row.title+' up'} onClick={()=>move(index,index-1)}>Move up</button>
     <button className="btn btn-outline" type="button" disabled={busy||index===order.length-1} aria-label={'Move '+row.title+' down'} onClick={()=>move(index,index+1)}>Move down</button>
    </div>
   </li>)}
  </ol>
  <div className="btn-row"><button className="btn btn-primary" disabled={!dirty||busy}>{busy?'Saving…':'Save order'}</button></div>
 </form>;
}

export function FeaturedManager({data,initialSlot,initialPost}:{data:FeaturedOverview;initialSlot?:string;initialPost?:string}){
 const [page,setPage]=useState(data.slots.find(s=>s.key===initialSlot)?.page||"Overview"),[selectedSlot,setSelectedSlot]=useState(initialSlot||""),[choice,setChoice]=useState<Choice|null>(null),[message,setMessage]=useState(""),[pending,startTransition]=useTransition(),[offset,setOffset]=useState(0);
 const router=useRouter(),trigger=useRef<HTMLElement|null>(null),notice=useRef<HTMLParagraphElement>(null),pages=[...new Set([...data.slots.map(s=>s.page),...data.gallery?["Gallery"]:[]])];
 useEffect(()=>{if(message)notice.current?.focus();},[message,data.generatedAt]);
 const open=(event:React.MouseEvent<HTMLButtonElement>,next:Choice)=>{trigger.current=event.currentTarget;setChoice(next);};
 const slots=data.slots.filter(s=>(page==="Overview"?Object.hasOwn(homeSlotNames,s.key):page==="All pages"||page===s.page)&&(!selectedSlot||s.key===selectedSlot));
 const from=new Date(new Date(data.generatedAt).getTime()+(offset*30-30)*86400000),to=new Date(from.getTime()+60*86400000),range=to.getTime()-from.getTime();
 const sections=data.slots.filter(s=>page==="Overview"?Object.hasOwn(homeSlotNames,s.key):page==="All pages"||s.page===page),sectionLabel=(key:string)=>{const s=data.slots.find(slot=>slot.key===key);return s?s.page+' / '+s.name:null;};
 const holding=data.slots.reduce((n,s)=>n+s.positions.filter(p=>p.state==="holding").length,0);
 return <>
  {message&&<p ref={notice} tabIndex={-1} className="editorial-success mb-5" role="status">{message}</p>}
  {holding>0&&<div className="mb-5 flex items-start gap-3 rounded-[20px] bg-danger-50 p-4"><TriangleAlert className="mt-0.5 size-5 shrink-0 text-danger-700" aria-hidden/><div><p className="font-semibold text-danger-700">{holding} {holding===1?"slot is holding an expired item":"slots are holding expired items"}</p><p className="text-[14px] text-ink-700">The current item stays visible until replaced or removed.</p></div></div>}
  <div className="mb-5"><FilterBar state={{q:'',sel:{page:page==="Overview"?[]:[page],section:selectedSlot&&sectionLabel(selectedSlot)?[sectionLabel(selectedSlot)!]:[]},seg:'',tog:{},sort:''}} setState={next=>{const nextPage=next.sel.page?.[0]||"Overview",section=next.sel.section?.[0];if(nextPage!==page){setPage(nextPage);setSelectedSlot("");}else setSelectedSlot(sections.find(s=>sectionLabel(s.key)===section)?.key||"");}} selects={[{key:'page',label:'Page',options:["All pages",...pages.filter(p=>p!=="Overview"&&p!=="All pages")]},{key:'section',label:'Section',options:sections.map(s=>sectionLabel(s.key)!)}]}/></div>
  {slots.map(slot=>{
  const current=slot.positions.flatMap(position=>position.current?[position.current]:[]);
  return <section key={slot.key} className="mb-5 rounded-[22px] bg-white p-5 shadow-soft sm:p-6">
   <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-[16.5px] font-semibold">{homeSlotNames[slot.key]||slot.name}</h2><p className="text-[13px] text-ink-500">{slot.positions.length===1?"1 item":"Up to "+slot.positions.length+" items"} · {slot.kinds.join(", ")}</p></div>
    <button type="button" className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-mint-100 px-3.5 text-[13px] font-semibold text-brand-800" disabled={pending} onClick={e=>open(e,{slot,position:slot.positions.find(p=>!p.current)?.position||1,postId:initialPost})}><Plus className="size-4" aria-hidden/>Add item</button></div>
   <ol className="space-y-2">{slot.positions.map(position=><li key={position.position} className="min-w-0 rounded-2xl bg-canvas/40 p-3 ring-1 ring-line">
    <div className="flex min-w-0 items-center gap-3"><GripVertical className="hidden size-5 shrink-0 text-ink-300 sm:block" aria-hidden/>
     <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-[13px] font-bold tabular-nums ring-1 ring-line" aria-label={"Position "+position.position}>{position.position}</span>
     <div className="min-w-0 flex-1"><strong className="block truncate text-[14.5px]">{position.current?.title||position.fallback?.title||"No eligible publication yet"}</strong><span className="block truncate text-[12.5px] text-ink-500">{position.current?(position.current.endsAt?"Until "+workspaceDate(position.current.endsAt):"No end date"):slot.fallback} · {labels[position.state]}</span></div>
     <button type="button" className="min-h-9 shrink-0 rounded-full px-3.5 text-[13px] font-semibold ring-1 ring-line hover:bg-canvas" disabled={pending} onClick={e=>open(e,{slot,position:position.position,postId:initialPost})}>{position.current||position.fallback?"Replace":"Add"}</button>
    </div>{position.next&&<p className="featured-next"><strong>Next:</strong> {position.next.title} · {workspaceDate(position.next.startsAt)}</p>}
    {position.current&&<details className="mt-2"><summary className="cursor-pointer text-[13px] font-semibold text-brand-700">Manage placement</summary><div className="featured-position-actions"><button className="btn btn-outline" disabled={pending||!position.current.editable} onClick={e=>open(e,{slot,position:position.position,placement:position.current!})}>Edit</button><button className="btn btn-outline" disabled={pending} onClick={e=>open(e,{slot,position:position.position,placement:position.current!,remove:true})}>Remove</button></div></details>}
  {position.history.length>0&&<details className="featured-history"><summary>Timeline and history ({position.history.length})</summary><div className="featured-range"><button type="button" className="btn btn-outline" onClick={()=>setOffset(n=>n-1)} aria-label="Previous timeline month">←</button><span>{formatShortDate(from,true)} – {formatShortDate(to)}</span><button type="button" className="btn btn-outline" onClick={()=>setOffset(n=>n+1)} aria-label="Next timeline month">→</button></div><div className="featured-timeline-scroll" tabIndex={0} role="region" aria-label={slot.name+" position "+position.position+" timeline"}><div className="featured-timeline">{position.history.map(p=>{const start=new Date(p.startsAt).getTime(),end=new Date(p.endedAt||p.endsAt||to).getTime(),left=Math.max(0,(start-from.getTime())/range*100),right=Math.min(100,((p.state==="holding"?to.getTime():end)-from.getTime())/range*100);return right>left?<div className="featured-timeline-row" key={p.id}><button type="button" className="featured-timeline-bar" data-status={p.state} disabled={pending||!["active","holding","scheduled"].includes(p.state)||!p.editable} style={{left:Math.min(left,92)+"%",width:Math.max(8,right-Math.min(left,92))+"%"}} title={p.title+" | "+workspaceDate(p.startsAt)} aria-label={"Edit placement: "+p.title} onClick={e=>open(e,{slot,position:position.position,placement:p})}>{p.title}</button></div>:null;})}</div></div><ul className="workspace-activity" role="list">{position.history.map(p=><li key={p.id}><strong>{p.title}</strong><small>{labels[p.state]} · {workspaceDate(p.startsAt)} → {p.endsAt?workspaceDate(p.endsAt):"No end date"}</small>{["active","holding","scheduled"].includes(p.state)&&<div className="featured-position-actions">{p.editable&&<button className="btn btn-outline" disabled={pending} onClick={e=>open(e,{slot,position:position.position,placement:p})}>Edit placement</button>}<button className="btn btn-outline" disabled={pending} onClick={e=>open(e,{slot,position:position.position,placement:p,remove:true})}>Remove placement</button></div>}{p.href&&<Link className="text-link" href={p.href} target="_blank">View publication ↗</Link>}</li>)}</ul></details>}
  </li>)}</ol>{current.length>1&&current.every(placement=>placement.editable)&&
   <PlacementOrder key={current.map(row=>row.id+':'+row.version).join(',')} slot={slot} placements={current}
    onSaved={()=>{setMessage('Placement order saved.');startTransition(()=>router.refresh());}}/>}
  </section>;
  })}
  {data.gallery&&(page==="Gallery"||page==="Overview"||page==="All pages")&&<GalleryFeaturedManager data={data.gallery}/>}
  {choice&&<PlacementDialog slots={data.slots} choice={choice} trigger={trigger.current} onClose={()=>setChoice(null)} onSaved={text=>{setChoice(null);setMessage(text);startTransition(()=>router.refresh());}}/>}
 </>;
}
