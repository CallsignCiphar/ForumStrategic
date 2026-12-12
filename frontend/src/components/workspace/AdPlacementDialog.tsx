"use client";
import {AdCreativeAdjust} from "./AdCreativeAdjust";
import {AdPagePreview} from "./AdPagePreview";
import {useEffect,useRef,useState} from "react";
import type {AdAvailability,AdCreative,AdPlacement,AdvertisingOptions,AdSlide} from "@psf/contracts";
import {accountApi,AccountError} from "@/lib/auth-client";
import {adDestination,adDate,adTargetSummary,overlap,pktDate,pktInput,nextWindowAfter} from "@/lib/advertising";
import {adTargetFields,adTargetsOverlap,isContextualAdSlot} from '../../../../shared/ad-targeting';
import {TopicTargeting} from './TopicTargeting';
import {AD_DEFAULT_ROTATION_SECONDS,AD_MAX_ROTATION_SECONDS,AD_MIN_ROTATION_SECONDS} from '../../../../shared/advertising-config';
import {WorkspaceDialog} from "./WorkspaceDialog";
const utmParameters = [
  { key: 'utm_source', label: 'Source' },
  { key: 'utm_medium', label: 'Medium' },
  { key: 'utm_campaign', label: 'Campaign' },
] as const;
const emptySlide=():AdSlide=>({id:crypto.randomUUID(),desktopId:"",mobileId:null,alt:"",url:"",newTab:true});
export function AdPlacementDialog({initial,defaults,duplicated=false,options,campaignId,others,trigger,onClose,onSave}:{initial?:AdPlacement;defaults?:{slotKey?:string;startsAt:string|null;endsAt:string|null};duplicated?:boolean;options:AdvertisingOptions;campaignId?:string;others:AdPlacement[];trigger:HTMLElement|null;onClose:()=>void;onSave:(value:AdPlacement)=>void}){
 const [draft,setDraft]=useState<AdPlacement>(()=>initial?{...structuredClone(initial),...adTargetFields(initial)}:{topicScope:'all',topicSlugs:[],subtopicPaths:[],id:crypto.randomUUID(),slotKey:defaults?.slotKey||options.slots.find(s=>s.active)?.key||"",startsAt:defaults?.startsAt||new Date().toISOString(),endsAt:defaults?.endsAt||new Date(Date.now()+7*86400000).toISOString(),slides:[emptySlide()]}),[start,setStart]=useState(()=>pktInput(initial?.startsAt||defaults?.startsAt||new Date().toISOString())),[end,setEnd]=useState(()=>pktInput(initial?.endsAt||defaults?.endsAt||new Date(Date.now()+7*86400000).toISOString())),[step,setStep]=useState(1),[error,setError]=useState(""),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false),[discard,setDiscard]=useState(false),[availability,setAvailability]=useState<AdAvailability|null>(null),[checking,setChecking]=useState(false),[checkError,setCheckError]=useState(""),[retry,setRetry]=useState(0),[preview,setPreview]=useState<"desktop"|"mobile">("desktop");
 const form=useRef<HTMLFormElement>(null),feedback=useRef<HTMLDivElement>(null),stepTitle=useRef<HTMLHeadingElement>(null),mounted=useRef(true),uploadController=useRef<AbortController|null>(null),keepEditing=useRef<HTMLButtonElement>(null);
 const slot=options.slots.find(s=>s.key===draft.slotKey),validTime=!!start&&!!end&&Number.isFinite(new Date(start+"+05:00").getTime())&&new Date(end+"+05:00")>new Date(start+"+05:00"),window=validTime?{startsAt:pktDate(start),endsAt:pktDate(end)}:null;
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;uploadController.current?.abort();};},[]);
 useEffect(()=>{if(error)feedback.current?.focus();},[error]);useEffect(()=>{stepTitle.current?.focus();},[step]);useEffect(()=>{if(discard)keepEditing.current?.focus();},[discard]);
 useEffect(()=>{
  if(step!==2||!window||!slot)return;const controller=new AbortController();setChecking(true);setCheckError("");setAvailability(null);
  const timer=setTimeout(()=>{const query=new URLSearchParams({slotKey:slot.key,startsAt:window.startsAt,endsAt:window.endsAt,topicScope:draft.topicScope||'all',topicSlugs:(draft.topicSlugs||[]).join(','),subtopicPaths:(draft.subtopicPaths||[]).join(','),...campaignId?{excludeCampaign:campaignId}:{}});accountApi<AdAvailability>("/admin/ads/availability?"+query,"GET",undefined,controller.signal).then(setAvailability).catch(e=>{if(!controller.signal.aborted)setCheckError((e as Error).message);}).finally(()=>{if(!controller.signal.aborted)setChecking(false);});},250);
  return()=>{clearTimeout(timer);controller.abort();};
 },[step,start,end,draft.slotKey,draft.topicScope,JSON.stringify(draft.topicSlugs),JSON.stringify(draft.subtopicPaths),campaignId,retry]);
 const localConflicts=window?others.filter(p=>p.id!==draft.id&&p.slotKey===draft.slotKey&&overlap(p,window)&&adTargetsOverlap(p,draft)):[];
 const blocked=!!availability?.bookings.length||!!availability?.truncated||localConflicts.length>0;
 function close(){if(busy)return;if(discard){setDiscard(false);requestAnimationFrame(()=>stepTitle.current?.focus());return;}if(dirty){setDiscard(true);return;}onClose();}
 function slideChange(id:string,patch:Partial<AdSlide>){setDirty(true);setDraft(d=>({...d,slides:d.slides.map(s=>s.id===id?{...s,...patch}:s)}));}
const [adjust,setAdjust]=useState<{id:string;variant:"desktop"|"mobile";file:File;size:readonly number[]}|null>(null);
 async function upload(id:string,variant:"desktop"|"mobile",file:File|undefined){
  if(!file||!slot||busy)return;setError("");const sizes=variant==="desktop"?slot.desktopSize:slot.mobileSize;if(!sizes)return;
  // A picture of the exact slot size goes straight up. Anything else is framed and scaled to the slot in the browser.
  try{const object=URL.createObjectURL(file);let dims:number[];try{dims=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve([img.naturalWidth,img.naturalHeight]);img.onerror=()=>reject(new Error("Choose a valid JPG, PNG, WebP or GIF image."));img.src=object;});}finally{URL.revokeObjectURL(object);}
   if([1,2].some(scale=>dims[0]===sizes[0]*scale&&dims[1]===sizes[1]*scale)){if(file.size>slot.maxBytes)throw new Error(`Choose an image no larger than ${slot.maxBytes/1024} KB.`);await send(id,variant,file);return;}
   if(file.type==="image/gif")throw new Error(`Animated GIFs cannot be adjusted. Export it at exactly ${sizes.join(" × ")} or ${sizes.map(v=>v*2).join(" × ")} pixels.`);
   setAdjust({id,variant,file,size:sizes});
  }catch(e){if(mounted.current)setError((e as Error).message);}
 }
 async function send(id:string,variant:"desktop"|"mobile",file:File){
  if(!slot||busy)return;setBusy(true);const controller=new AbortController();uploadController.current=controller;
  try{
   const data=new FormData();data.set("slotKey",slot.key);data.set("variant",variant);data.set("file",file);const response=await fetch("/api/v1/admin/ads/creatives",{method:"POST",credentials:"same-origin",body:data,signal:AbortSignal.any([controller.signal,AbortSignal.timeout(60000)])}),body=await response.json().catch(()=>null);
   if(!response.ok)throw new AccountError(body?.error?.code||"upload_failed",body?.error?.message||"The creative could not be uploaded. Please try again.");
   if(mounted.current){slideChange(id,variant==="desktop"?{desktopId:body.id,desktop:body as AdCreative}:{mobileId:body.id,mobile:body as AdCreative});setAdjust(null);}
  }catch(e){if(mounted.current&&!controller.signal.aborted)setError((e as Error).name==="TimeoutError"?"The upload timed out. Your selected creatives are unchanged; try again.":(e as Error).message);}finally{if(mounted.current)setBusy(false);}
 }
 function next(){setError("");if(!form.current?.reportValidity())return;
  if(step===1&&!slot?.active){setError("Choose an available slot.");return;}
  if(step===1&&isContextualAdSlot(draft.slotKey)&&draft.topicScope==='selected'&&!(draft.topicSlugs?.length||draft.subtopicPaths?.length)){setError('Choose at least one topic or subtopic.');return;}
  if(step===2){if(!window){setError("End time must be after start time. All times are PKT.");return;}if(checking||!availability||checkError){setError("Check availability before continuing.");return;}if(blocked){setError("This slot is booked during the selected window. Choose an available window.");return;}setDraft(d=>({...d,...window}));}
  if(step===3){if(draft.slides.some(s=>!s.desktopId||slot?.mobileSize&&!s.mobileId)){setError("Upload the required desktop and mobile creative for every slide.");return;}if(draft.slides.some(s=>s.url&&(!/^https:\/\//i.test(s.url)||/\s|\\/.test(s.url)||(()=>{try{const u=new URL(s.url);return !!u.username||!!u.password;}catch{return true;}})()))){setError("Use a complete HTTPS link without credentials.");return;}}
  if(step===4){onSave(draft);return;}setStep(s=>s+1);
 }
 return <WorkspaceDialog title={duplicated?"Duplicate placement":initial?"Edit placement":"Add placement"} onClose={close} trigger={trigger}>
 {discard?<><div className="workspace-modal-body"><p>Discard the unsaved placement changes?</p></div><div className="workspace-modal-actions"><div className="btn-row"><button ref={keepEditing} className="btn btn-outline" onClick={()=>{setDiscard(false);requestAnimationFrame(()=>stepTitle.current?.focus());}}>Keep editing</button><button className="btn btn-primary" onClick={onClose}>Discard</button></div></div></>:<form ref={form} method="post" className="workspace-modal-form" onSubmit={e=>{e.preventDefault();next();}}>
 <div className="workspace-modal-body ad-placement-body" data-step={step}><ol className="ad-steps" aria-label="Placement steps">{["Slot","Schedule","Creatives","Confirm"].map((s,i)=><li key={s} aria-current={step===i+1?"step":undefined}>{i+1}. {s}</li>)}</ol><h3 ref={stepTitle} tabIndex={-1}>{["Choose a placement","Reserve an available window","Add your creatives","Review this placement"][step-1]}</h3><div ref={feedback} tabIndex={-1}>{error&&<p className="auth-error" role="alert">{error}</p>}</div>
 {step===1&&<div className="auth-form"><label><span>Advertising slot<span className="field-required" aria-hidden="true"> *</span></span><select value={draft.slotKey} disabled={busy} onChange={e=>{setDirty(true);setError('');setDraft(d=>({...d,slotKey:e.target.value,topicScope:'all',topicSlugs:[],subtopicPaths:[],rotationSeconds:AD_DEFAULT_ROTATION_SECONDS,slides:[emptySlide()]}));}}>{options.slots.map(s=><option key={s.key} value={s.key} disabled={!s.active}>{s.name}{!s.active?" (unavailable)":""}</option>)}</select></label>{slot&&<dl className="workspace-record"><div><dt>Location</dt><dd>{slot.location}</dd></div><div><dt>Desktop</dt><dd>{slot.desktop} pixels</dd></div><div><dt>Mobile</dt><dd>{slot.mobile}{slot.mobileSize?" pixels":""}</dd></div><div><dt>Creatives</dt><dd>Up to {slot.maxSlides} slide{slot.maxSlides===1?"":"s"}; {slot.maxBytes/1024} KB per image.</dd></div></dl>}{slot&&<AdPagePreview slotKey={draft.slotKey} size={slot.desktopSize}/>}{slot&&isContextualAdSlot(slot.key)&&<TopicTargeting value={draft} topics={options.topics||[]} disabled={busy} onChange={v=>{setDirty(true);setError('');setDraft(d=>({...d,...v}));}}/>}<p className="ad-help">Changing the slot clears the selected creatives because each slot uses different dimensions.</p>{slot&&(!slot.activationAllowed||isContextualAdSlot(slot.key)&&draft.topicScope==='selected'&&!options.targetingModes?.selected)&&<p className="ad-warning">This slot can be prepared as a draft. Topic targeting needs owner configuration before activation.</p>}</div>}
 {step===2&&<div className="auth-form"><p>All dates and times are Pakistan Standard Time (UTC+05:00). The end time is exclusive; another booking may start at that exact time.</p><div className="campaign-field-grid"><label><span>Starts at (PKT)<span className="field-required" aria-hidden="true"> *</span></span><input type="datetime-local" required value={start} onChange={e=>{setStart(e.target.value);setDirty(true);}}/></label><label><span>Ends at (PKT)<span className="field-required" aria-hidden="true"> *</span></span><input type="datetime-local" required value={end} min={start||undefined} onChange={e=>{setEnd(e.target.value);setDirty(true);}}/></label></div>
 <div aria-live="polite" className="ad-availability">{!window?<p>Enter an end time after the start time.</p>:checking?<p>Checking this window…</p>:checkError?<><p className="auth-error">{checkError}</p><button type="button" className="btn btn-outline" onClick={()=>setRetry(r=>r+1)}>Retry availability</button></>:availability?<><strong>{blocked?"This window is unavailable":"This window is available"}</strong>{availability.bookings.map(b=><div className="ad-booked-window" key={b.id}><span>Booked by {b.number} · {b.state}</span>{isContextualAdSlot(b.slotKey)&&<span>{b.targetSummary}</span>}<span>{adDate(b.startsAt)} – {adDate(b.endsAt)} PKT</span><button type="button" className="text-link" onClick={()=>{const duration=new Date(end+"+05:00").getTime()-new Date(start+"+05:00").getTime();const next=nextWindowAfter(b.endsAt,duration);setStart(next.start);setEnd(next.end);setDirty(true);}}>Check a window after this booking</button></div>)}{localConflicts.map(b=><p className="ad-warning" key={b.id}>Another placement in this draft uses {adDate(b.startsAt)} – {adDate(b.endsAt)}.</p>)}{availability.truncated&&<p>Too many bookings in this range. Choose a shorter window.</p>}</>:null}</div><p className="ad-help">Draft, paused and recoverably deleted campaigns reserve their windows for the same topic audience. Availability is checked again when you save.</p></div>}
 {step===3&&<div className="ad-creatives">
 {draft.slides.length>1&&<div className="auth-form ad-rotation-field">
  <label>Time per slide
   <select value={draft.rotationSeconds??AD_DEFAULT_ROTATION_SECONDS} disabled={busy} onChange={event=>{const rotationSeconds=Number(event.target.value);setDirty(true);setDraft(current=>({...current,rotationSeconds}));}}>
    {Array.from({length:AD_MAX_ROTATION_SECONDS-AD_MIN_ROTATION_SECONDS+1},(_,index)=>index+AD_MIN_ROTATION_SECONDS).map(seconds=><option key={seconds} value={seconds}>{seconds} seconds</option>)}
   </select>
  </label>
  <p className="ad-help">Readers can pause or change slides. Reduced-motion users start with manual controls.</p>
 </div>}
 {adjust&&<AdCreativeAdjust file={adjust.file} size={adjust.size} maxBytes={slot?.maxBytes||300*1024} busy={busy} onCancel={()=>setAdjust(null)} onConfirm={file=>void send(adjust.id,adjust.variant,file)}/>}<p className="ad-help">JPG, PNG, WebP or GIF. Any size is fine: you can frame it to the recommended size below (or exactly 2× for sharp screens). Up to {slot?.maxBytes?slot.maxBytes/1024:300} KB per file. GIF: at most 15 seconds, at least 334 ms per frame; plays once. Metadata is removed after scanning.</p>{draft.slides.map((s,index)=><section className="ad-slide-editor" key={s.id}><header><h4>Slide {index+1}</h4><div className="btn-row">{index>0&&<button className="text-link" disabled={busy} type="button" onClick={()=>{setDirty(true);setDraft(d=>{const slides=[...d.slides];[slides[index-1],slides[index]]=[slides[index],slides[index-1]];return {...d,slides};});}}>Move up</button>}{draft.slides.length>1&&<button className="text-link" type="button" disabled={busy} onClick={()=>{setDirty(true);setDraft(d=>({...d,slides:d.slides.filter(t=>t.id!==s.id)}));}}>Remove slide {index+1}</button>}</div></header><div className="campaign-field-grid">{(["desktop","mobile"] as const).filter(v=>v==="desktop"||slot?.mobileSize).map(variant=>{const creative=variant==="desktop"?s.desktopId:s.mobileId,size=variant==="desktop"?slot?.desktopSize:slot?.mobileSize;return <div className="ad-upload" key={variant}><label>{variant==="desktop"?"Desktop":"Mobile"} creative · {size?.join(" × ")} px<span className="ad-file-control btn btn-outline"><input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} aria-label={`${creative?"Replace":"Choose"} ${variant} creative`} onChange={e=>{void upload(s.id,variant,e.target.files?.[0]);e.currentTarget.value="";}}/>{creative?"Replace image":"Choose image"}</span><small role="status">{creative?"Creative uploaded":"No creative uploaded"}</small></label>{creative&&<img src={"/api/v1/admin/ads/creatives/"+creative} alt={`${variant} creative preview for slide ${index+1}`} width={size?.[0]} height={size?.[1]}/>}</div>;})}</div><div className="auth-form"><label><span>Alt text<span className="field-required" aria-hidden="true"> *</span></span><input value={s.alt} minLength={2} maxLength={300} required disabled={busy} onChange={e=>slideChange(s.id,{alt:e.target.value})}/></label><label>Click-through URL (optional)<input type="url" value={s.url} maxLength={2000} placeholder="https://" disabled={busy} onChange={e=>slideChange(s.id,{url:e.target.value})}/></label><AdTrackingFields url={s.url} disabled={busy} onChange={url=>slideChange(s.id,{url})}/><label className="auth-check"><input type="checkbox" checked={s.newTab} disabled={busy} onChange={e=>slideChange(s.id,{newTab:e.target.checked})}/><span>Open the destination in a new tab</span></label></div></section>)}{draft.slides.length<(slot?.maxSlides||1)&&<button type="button" disabled={busy} className="btn btn-outline" onClick={()=>{setDirty(true);setDraft(d=>({...d,slides:[...d.slides,emptySlide()]}));}}>Add slide</button>}{busy&&<p role="status">Scanning and processing your creative…</p>}</div>}
 {step===4&&<div className="ad-confirm"><dl className="workspace-record"><div><dt>Slot</dt><dd>{slot?.name}</dd></div><div><dt>Window (PKT)</dt><dd>{adDate(draft.startsAt)} – {adDate(draft.endsAt)}</dd></div><div><dt>Topics</dt><dd>{isContextualAdSlot(draft.slotKey)?adTargetSummary(draft,options.topics):'Not applicable'}</dd></div><div><dt>Slides</dt><dd>{draft.slides.length}{draft.slides.length>1&&` · ${draft.rotationSeconds??AD_DEFAULT_ROTATION_SECONDS} seconds per slide`}</dd></div></dl><div className="btn-row" aria-label="Preview size"><button type="button" className="btn btn-outline" aria-pressed={preview==="desktop"} onClick={()=>setPreview("desktop")}>Desktop</button>{slot?.mobileSize&&<button type="button" className="btn btn-outline" aria-pressed={preview==="mobile"} onClick={()=>setPreview("mobile")}>Mobile</button>}</div><p className="ad-help">Preview is scaled to fit this window. Public display uses the specified aspect ratio.</p>{slot&&draft.slides[0]&&<AdPagePreview mobile={preview==="mobile"} slotKey={draft.slotKey} image={"/api/v1/admin/ads/creatives/"+(preview==="mobile"?draft.slides[0].mobileId:draft.slides[0].desktopId)} alt={draft.slides[0].alt} size={preview==="mobile"?slot.mobileSize:slot.desktopSize}/>}{draft.slides.map((s,i)=><figure key={s.id} className="ad-confirm-image"><img src={"/api/v1/admin/ads/creatives/"+(preview==="mobile"?s.mobileId:s.desktopId)} alt={s.alt} style={{maxWidth:(preview==="mobile"?slot?.mobileSize:slot?.desktopSize)?.[0]}}/><figcaption>Slide {i+1} · {s.url||"No click-through link"}{s.url&&s.newTab?" · Opens in a new tab":""}</figcaption></figure>)}<p className="ad-help">The placement is reserved when you save the campaign. Saving a draft does not publish it.</p></div>}
 </div><div className="workspace-modal-actions"><div className="btn-row"><button type="button" className="btn btn-outline" data-dialog-cancel onClick={close} disabled={busy}>Cancel</button>{step>1&&<button type="button" className="btn btn-outline" onClick={()=>{setError("");setStep(s=>s-1);}} disabled={busy}>Back</button>}<button className="btn btn-primary" disabled={busy||step===2&&(checking||!availability||blocked||!!checkError||!validTime)}>{step===4?initial?"Update placement":"Add placement":"Continue"}</button></div></div>
 </form>}
 </WorkspaceDialog>;
}

function AdTrackingFields({ url, disabled, onChange }: { url: string; disabled: boolean; onChange: (url: string) => void }) {
  const destination = adDestination(url);
  const [error, setError] = useState('');

  function setParameter(key: string, value: string) {
    const next = adDestination(url);
    if (!next) return;
    if (value) next.searchParams.set(key, value);
    else next.searchParams.delete(key);
    if (next.href.length > 2000) {
      setError('The full destination URL, including tracking parameters, must be 2,000 characters or fewer.');
      return;
    }
    setError('');
    onChange(next.href);
  }

  return <details className="ad-tracking-fields">
    <summary className="cursor-pointer text-sm font-semibold">URL tracking parameters</summary>
    <fieldset className="auth-form ad-fields" disabled={disabled || !destination}>
      <div className="campaign-field-grid">
        {utmParameters.map(({ key, label }) => <label key={key}>UTM {label.toLowerCase()}
          <input value={destination?.searchParams.get(key) ?? ''} maxLength={2000} onChange={event => setParameter(key, event.target.value)} />
        </label>)}
      </div>
    </fieldset>
    <p className="ad-help">{destination ? 'These optional values are added to the click-through URL.' : 'Enter a valid HTTPS click-through URL to add tracking parameters.'}</p>
    {error && destination && <p className="auth-error" role="alert">{error}</p>}
  </details>;
}
