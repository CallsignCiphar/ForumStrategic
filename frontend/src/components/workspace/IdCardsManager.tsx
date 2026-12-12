"use client";
import {formatPakistanDateTime,formatShortDate} from '@/lib/format';
import {useEffect,useRef,useState} from "react";
import {useRouter,useSearchParams} from "next/navigation";
import clsx from "clsx";
import {BadgeCheck,Copy,Download,ExternalLink,Pencil,Plus,Power,RotateCcw} from "lucide-react";
import type {IdCard,IdCards} from "@psf/contracts";
import {AccountError,accountApi} from "@/lib/auth-client";
import {WorkspaceDialog} from "./WorkspaceDialog";
import {Card,PageHead,Status} from "./WorkspaceKit";
import {btn} from "@/components/ui";
import {DataTable} from "@/components/proto/DataTable";
import {ListFilters,type FilterChoice,type FilterSelect} from "@/components/proto/ListFilters";
import {PillTabs} from "@/components/proto/PillTabs";
import {Pagination} from "@/components/proto/Pagination";
import {toast} from "@/components/proto/toast";

type Filters={q:string;status:string;from:string;to:string;sort:string;pageSize:string};
const time=(v:string|null)=>v?formatPakistanDateTime(v)+" PKT":"Never";
export function IdCardsManager({initial,filters,canManage}:{initial:IdCards;filters:Filters;canManage:boolean}){
 const sp=useSearchParams(),viewQuery=sp.toString(),router=useRouter(),[data,setData]=useState(initial),[modal,setModal]=useState<{kind:"create"|"edit"|"status"|"share";card?:IdCard}|null>(null);
 const [selectedId,setSelectedId]=useState<string|null>(initial.items[0]?.id||null);const selectedCard=data.items.find(c=>c.id===selectedId)||data.items[0];
 const createButton=useRef<HTMLButtonElement>(null),trigger=useRef<HTMLElement|null>(null);
 const createRequested=sp.get("issue")==="1"||sp.get("create")==="1";
 useEffect(()=>setData(initial),[initial]);
 useEffect(()=>{
  if(!canManage||!createRequested)return;
  trigger.current=createButton.current;
  setModal({kind:'create'});
  const url=new URL(window.location.href);
  url.searchParams.delete('create');
  url.searchParams.delete('issue');
  window.history.replaceState(null,'',url);
 },[canManage,createRequested]);
 const query=new URLSearchParams({...filters,page:String(data.page)}).toString();
 function open(e:React.MouseEvent<HTMLElement>,kind:NonNullable<typeof modal>["kind"],card?:IdCard){trigger.current=e.currentTarget as HTMLElement;setModal({kind,card});}
 async function saved(card:IdCard,created=false){
  setModal(created?{kind:"share",card}:null);setSelectedId(card.id);toast(created?"Card "+card.cardId+" created":card.active?"Card "+card.cardId+" saved":card.cardId+" deactivated");
  try{setData(await accountApi<IdCards>("/admin/id-cards?"+query));router.refresh();}catch{toast("Saved, but the list could not refresh. Reload before making another change.");}
 }
 const shown=new URLSearchParams(viewQuery);shown.delete("create");shown.delete("issue");
 const tabs=(['all','active','inactive'] as const).map(status=>{const next=new URLSearchParams(shown);next.delete('page');if(status==='all')next.delete('status');else next.set('status',status);return {label:status[0].toUpperCase()+status.slice(1),href:'/admin/id-cards'+(next.size?'?'+next:''),active:status===filters.status,count:data.counts[status]};});
 const selects:FilterSelect[]=[{key:'status',label:'Status',options:[{label:'Active',params:{status:'active'}},{label:'Inactive',params:{status:'inactive'}}]}];
 const sorts:FilterChoice[]=[{label:'Newest',params:{}},{label:'Most scanned',params:{sort:'scans'}},{label:'Card ID',params:{sort:'card_id'}}];
 const copy=async(card:IdCard)=>{try{const {card:latest}=await accountApi<{card:IdCard}>("/admin/id-cards/"+card.id);await navigator.clipboard.writeText(latest.verificationUrl);toast("Verification link for "+card.cardId+" copied");}catch{trigger.current=null;setModal({kind:"share",card});}};
 const icon='size-9 grid place-items-center rounded-full border-0 bg-transparent cursor-pointer';
 const rows=data.items.map(card=>({id:card.id,label:card.cardId,cells:{
  no:<button type="button" aria-pressed={selectedCard?.id===card.id} title="Show card preview" onClick={()=>setSelectedId(card.id)} className={clsx('border-0 bg-transparent p-0 cursor-pointer font-mono text-[13px] font-semibold wrap-anywhere text-left',selectedCard?.id===card.id?'text-brand-700':'text-ink-900')}>{card.cardId}</button>,
  d:<span className="font-medium wrap-anywhere">{card.designation}</span>,
  c:<span className="text-ink-600 whitespace-nowrap">{formatShortDate(card.createdAt).replace(/\bSept\b/,'Sep')}</span>,
  sc:<span className="tabular-nums">{card.scanCount.toLocaleString('en-GB')}<span className="md:hidden"> scans</span></span>,
  s:<Status s={card.active?'Active':'Inactive'}/>,
  a:<span className="inline-flex items-center gap-1">
   <button type="button" className={clsx(icon,'text-ink-600 hover:bg-canvas')} aria-label={'Copy link for '+card.cardId} title="Copy verification link" onClick={()=>void copy(card)}><Copy className="size-4" aria-hidden/></button>
   <button type="button" className={clsx(icon,'text-ink-600 hover:bg-canvas')} aria-label={'Download QR for '+card.cardId} title="Download QR code" onClick={e=>open(e,'share',card)}><Download className="size-4" aria-hidden/></button>
   <a className={clsx(icon,'text-ink-600 hover:bg-canvas')} aria-label={'Open verification page for '+card.cardId} title="Open verification page (counts as a scan)" href={card.verificationUrl} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-4" aria-hidden/></a>
   {canManage&&<button type="button" className={clsx(icon,card.active?'text-danger-700 hover:bg-danger-50':'text-brand-700 hover:bg-mint-100')} aria-label={(card.active?'Deactivate ':'Reactivate ')+card.cardId} title={card.active?'Deactivate':'Reactivate'} onClick={e=>open(e,'status',card)}>{card.active?<Power className="size-4" aria-hidden/>:<RotateCcw className="size-4" aria-hidden/>}</button>}
  </span>,
 }}));
 return <>
 <PageHead title="ID cards" desc="Each card shows only its card ID and designation. Cards can be activated or deactivated, never deleted."
  actions={canManage?<button ref={createButton} type="button" className={btn('primary','md','rounded-full')} onClick={event=>open(event,'create')}><Plus className="size-4" aria-hidden/>Create card</button>:undefined}/>
 <div className="grid xl:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
  <div className="min-w-0">
   <PillTabs items={tabs} label="Card status"/>
   <div className="mt-4"><ListFilters search={{placeholder:'Search card ID or designation',maxLength:80}} selects={selects} sorts={sorts} count={data.total} noun="cards"/></div>
   <DataTable noun="cards" rows={rows} mobile={{title:'no',meta:['d','s','sc'],end:'a'}}
    empty={!data.counts.all&&!filters.q?<p className="m-0 p-10 text-center text-ink-500">{canManage?'No ID cards yet. Create a card to generate its verification link and QR code.':'Cards issued by authorised staff will appear here.'}</p>:undefined}
    cols={[{key:'no',label:'Card ID'},{key:'d',label:'Designation'},{key:'c',label:'Created',className:'hidden lg:table-cell'},{key:'sc',label:'Scans',align:'right',className:'hidden lg:table-cell'},{key:'s',label:'Status'},{key:'a',label:'',className:'text-right whitespace-nowrap'}]}/>
   <Pagination path="/admin/id-cards" query={shown.toString()} page={data.page} pageCount={data.pageCount} total={data.total} shown={data.items.length} pageSize={data.pageSize}/>
  </div>
  <Card title="Card preview" className="xl:sticky xl:top-24">
   {selectedCard?<>
    <CardPreview card={selectedCard}/>
    <p className="mt-4 mb-0 text-[13.5px] text-ink-600 flex gap-2"><BadgeCheck className="size-4 text-brand-600 shrink-0 mt-0.5" aria-hidden/>The QR code opens a unique verification link that shows Verified with the card ID and designation, or Not valid if the card is inactive.</p>
    <p className="mt-2 mb-0 text-[13px] text-ink-500">Last scanned: {time(selectedCard.lastScannedAt)} · Created by {selectedCard.createdBy||'an account no longer available'}</p>
    <a className={btn('secondary','md','mt-4 w-full rounded-full')} href={selectedCard.verificationUrl} target="_blank" rel="noopener noreferrer" title="Opening the page counts as a scan"><ExternalLink className="size-4" aria-hidden/>Open verification page</a>
    {canManage&&selectedCard.editable&&<button type="button" className={btn('secondary','md','mt-2 w-full rounded-full')} onClick={e=>open(e,'edit',selectedCard)}><Pencil className="size-4" aria-hidden/>Edit card</button>}
    {canManage&&!selectedCard.editable&&<p className="mt-2 mb-0 text-[13px] text-ink-500">Card ID and designation are locked after the first scan.</p>}
   </>:<p className="m-0 text-ink-500">Issued cards appear here. Choose a card to preview its printed details.</p>}
  </Card>
 </div>
 {modal&&(modal.kind==="share"&&modal.card?<CardShare card={modal.card} trigger={trigger.current} onClose={()=>setModal(null)}/>:modal.kind==="status"&&modal.card?<CardStatus card={modal.card} trigger={trigger.current} onClose={()=>setModal(null)} onSaved={saved}/>:<CardEditor card={modal.card} trigger={trigger.current} onClose={()=>setModal(null)} onSaved={saved}/>)}
 </>;
}
function CardEditor({card,trigger,onClose,onSaved}:{card?:IdCard;trigger:HTMLElement|null;onClose:()=>void;onSaved:(c:IdCard,created?:boolean)=>Promise<void>}){
 const [cardId,setCardId]=useState(card?.cardId||""),[designation,setDesignation]=useState(card?.designation||""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[field,setField]=useState(""),[stale,setStale]=useState(false),[discard,setDiscard]=useState(false);
 const requestId=useRef(crypto.randomUUID()),form=useRef<HTMLFormElement>(null),errorRef=useRef<HTMLParagraphElement>(null),completed=useRef(false),dirty=cardId!==(card?.cardId||"")||designation!==(card?.designation||"");
 useEffect(()=>{if(error)(field?form.current?.elements.namedItem(field) as HTMLElement|null:errorRef.current)?.focus();},[error,field]);
 useEffect(()=>{if(!dirty)return;const handler=(e:BeforeUnloadEvent)=>e.preventDefault();window.addEventListener("beforeunload",handler);return()=>window.removeEventListener("beforeunload",handler);},[dirty]);
 function close(){if(busy)return;if(dirty){setDiscard(true);return;}onClose();}
 async function submit(e:React.FormEvent){e.preventDefault();if(busy||stale)return;setBusy(true);setError("");setField("");try{const result=await accountApi<{card:IdCard}>("/admin/id-cards"+(card?"/"+card.id:""),card?"PATCH":"POST",{cardId,designation,...card?{version:card.version}:{requestId:requestId.current}});completed.current=true;await onSaved(result.card,!card);}catch(e){setError((e as Error).message);if(e instanceof AccountError){setField(e.field||"");if(e.code==="conflict"&&!e.field)setStale(true);}}finally{setBusy(false);}}
 return <WorkspaceDialog className="id-card-editor-dialog" showClose title={card?"Edit card":"Create ID card"} description={card?undefined:"A unique, unguessable verification link and QR code are generated as soon as you create the card."} trigger={trigger} restoreFocus={()=>!completed.current} onClose={close}><form className="workspace-modal-form" method="post" ref={form} onSubmit={submit}><div className="workspace-modal-body auth-form"><p>Use the card’s printed ID and designation. These become permanent after its first verification scan.</p>{error&&<p id="card-edit-error" ref={errorRef} role="alert" tabIndex={-1} className="auth-error">{error}</p>}{stale&&<p>Your typed values are retained. Close this dialog and refresh the list to see the current card.</p>}<div className="grid items-start gap-6 sm:grid-cols-2"><div className="auth-form"><div className="auth-field"><label htmlFor="card-id">Card ID</label><input id="card-id" name="cardId" value={cardId} required maxLength={40} disabled={busy||stale} aria-invalid={field==="cardId"||undefined} aria-describedby={"card-id-help"+(field==="cardId"?" card-edit-error":"")} onChange={e=>{setCardId(e.target.value);setError("");setField("");setDiscard(false);}}/><small id="card-id-help">{cardId.length}/40 characters · Must be unique</small></div><div className="auth-field"><label htmlFor="card-designation">Designation</label><input id="card-designation" name="designation" value={designation} required maxLength={80} disabled={busy||stale} aria-invalid={field==="designation"||undefined} aria-describedby={"card-designation-help"+(field==="designation"?" card-edit-error":"")} onChange={e=>{setDesignation(e.target.value);setError("");setField("");setDiscard(false);}}/><small id="card-designation-help">{designation.length}/80 characters</small></div>{!card&&<p>The card will be active immediately. Its verification page displays no holder name or personal contact details.</p>}</div>
  <div><p className="mb-2 text-sm font-semibold">Preview</p><CardFace cardId={cardId.trim()||'None'} designation={designation.trim()||'None'} /></div>
 </div></div><footer className="workspace-modal-actions">{discard&&<p role="alert">You have unsaved changes. <button type="button" className="text-link" onClick={onClose}>Discard changes</button></p>}<div className="btn-row"><button data-dialog-cancel className="btn btn-outline" type="button" disabled={busy} onClick={close}>Cancel</button><button className="btn btn-primary" disabled={busy||stale}>{busy?"Saving…":card?"Save changes":"Create card"}</button></div></footer></form></WorkspaceDialog>;
}
function CardStatus({card,trigger,onClose,onSaved}:{card:IdCard;trigger:HTMLElement|null;onClose:()=>void;onSaved:(c:IdCard)=>Promise<void>}){
 const [reason,setReason]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[stale,setStale]=useState(false);const notice=useRef<HTMLParagraphElement>(null),completed=useRef(false);
 useEffect(()=>{if(error)notice.current?.focus();},[error]);
 async function submit(e:React.FormEvent){e.preventDefault();if(busy||stale)return;setBusy(true);setError("");try{const result=await accountApi<{card:IdCard}>("/admin/id-cards/"+card.id+"/status","POST",{active:!card.active,version:card.version,reason});completed.current=true;await onSaved(result.card);}catch(e){setError((e as Error).message);if(e instanceof AccountError&&e.code==="conflict")setStale(true);}finally{setBusy(false);}}
 return <WorkspaceDialog className="confirmation-dialog" title={(card.active?"Deactivate card ":"Reactivate card ")+card.cardId+"?"} trigger={trigger} restoreFocus={()=>!completed.current} onClose={()=>{if(!busy)onClose();}}><form className="workspace-modal-form" method="post" onSubmit={submit}><div className="workspace-modal-body auth-form"><p>{card.active?"The verification page will show Not valid for this card. You can reactivate it later.":"The verification page will show Verified again."}</p>{error&&<p ref={notice} role="alert" tabIndex={-1} className="auth-error">{error}</p>}{stale&&<p>Close this dialog, refresh the card list and review its current status.</p>}<div className="auth-field"><label htmlFor="card-status-reason">Reason</label><textarea id="card-status-reason" aria-describedby="card-status-help" rows={3} maxLength={500} value={reason} disabled={busy||stale} onChange={e=>setReason(e.target.value)}/><small id="card-status-help">Optional. Kept in the activity log.</small></div></div><footer className="workspace-modal-actions"><div className="btn-row"><button data-dialog-cancel type="button" className="btn btn-outline" disabled={busy} onClick={onClose}>Cancel</button><button className={card.active?"btn btn-danger":"btn btn-primary"} disabled={busy||stale}>{busy?"Saving…":card.active?"Deactivate":"Reactivate"}</button></div></footer></form></WorkspaceDialog>;
}
function CardShare({card,trigger,onClose}:{card:IdCard;trigger:HTMLElement|null;onClose:()=>void}){
 const [error,setError]=useState(""),[message,setMessage]=useState(""),[copying,setCopying]=useState(false),[attempt,setAttempt]=useState(0),[files,setFiles]=useState<{png:string;svg:string;name:string}|null>(null),[failed,setFailed]=useState(false);
 const input=useRef<HTMLInputElement>(null),notice=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{if(error||message)notice.current?.focus();},[error,message]);
 useEffect(()=>{
  let cancelled=false;const controller=new AbortController(),urls:string[]=[];setFiles(null);setFailed(false);setError("");
  (async()=>{try{
   const {card:latest}=await accountApi<{card:IdCard}>("/admin/id-cards/"+card.id,"GET",undefined,controller.signal),QRCode=(await import("qrcode")).default;
   const options={width:1024,margin:4,errorCorrectionLevel:"M" as const};
   const [png,svg]=await Promise.all([QRCode.toDataURL(latest.verificationUrl,options),QRCode.toString(latest.verificationUrl,{...options,type:"svg"})]);
   if(cancelled)return;
   const bytes=Uint8Array.from(atob(png.split(",")[1]),c=>c.charCodeAt(0));
   urls.push(URL.createObjectURL(new Blob([bytes],{type:"image/png"})),URL.createObjectURL(new Blob([svg],{type:"image/svg+xml"})));
   setFiles({png:urls[0],svg:urls[1],name:"PSF-card-"+latest.cardId.replace(/[^a-z0-9_-]/gi,"_")});
  }catch(e){if(cancelled)return;setFailed(true);setError(e instanceof AccountError?e.message:"The QR code could not be generated. Please try again.");}})();
  return()=>{cancelled=true;controller.abort();for(const url of urls)URL.revokeObjectURL(url);};
 },[card.id,attempt]);
 async function copy(){if(copying)return;setCopying(true);setError("");setMessage("");try{const {card:latest}=await accountApi<{card:IdCard}>("/admin/id-cards/"+card.id);await navigator.clipboard.writeText(latest.verificationUrl);setMessage("Verification URL copied.");}catch(e){setError(e instanceof AccountError?e.message:"Copy is unavailable. Select and copy the URL below.");input.current?.select();}finally{setCopying(false);}}
 return <WorkspaceDialog title={"Verification link · "+card.cardId} trigger={trigger} onClose={onClose}><div className="workspace-modal-body auth-form"><p>This link is intended for the card’s QR code. Opening it counts as a scan and permanently locks the card ID and designation.</p>{(error||message)&&<p tabIndex={-1} ref={notice} role={error?"alert":"status"} className={error?"auth-error":"auth-success"}>{error||message}</p>}<label>Verification URL<input ref={input} readOnly value={card.verificationUrl} onFocus={e=>e.target.select()}/></label><button className="btn btn-outline" disabled={copying} onClick={()=>void copy()}><Copy size={16}/>{copying?"Copying…":"Copy URL"}</button>{files?<><img className="card-qr-preview" src={files.png} width={192} height={192} alt={"Verification QR code for "+card.cardId}/><div className="btn-row"><a className="btn btn-outline" href={files.png} download={files.name+".png"}><Download size={16}/>PNG · 1024 px</a><a className="btn btn-outline" href={files.svg} download={files.name+".svg"}><Download size={16}/>SVG</a></div></>:failed?<button className="btn btn-outline" onClick={()=>setAttempt(v=>v+1)}>Retry QR code</button>:<p role="status">Preparing QR code…</p>}<small>QR codes are generated on this device. No external QR service receives the link.</small></div><footer className="workspace-modal-actions"><div className="btn-row"><button data-dialog-cancel className="btn btn-primary" onClick={onClose}>Done</button></div></footer></WorkspaceDialog>;
}

function CardPreview({card}:{card:IdCard}){
 const [qr,setQr]=useState<string|null>(null);
 useEffect(()=>{let current=true;setQr(null);import('qrcode').then(q=>q.default.toDataURL(card.verificationUrl,{width:240,margin:2,errorCorrectionLevel:'M'})).then(value=>{if(current)setQr(value);}).catch(()=>{if(current)setQr(null);});return()=>{current=false;};},[card.id,card.verificationUrl]);
 return <CardFace cardId={card.cardId} designation={card.designation} qr={qr} active={card.active}/>;
}

/* The graphic uses the printed ID and designation, with the real verification QR only for issued cards. */
function CardFace({cardId,designation,qr,active}:{cardId:string;designation:string;qr?:string|null;active?:boolean}){
 return <figure className="relative min-h-[190px] w-full max-w-[340px] overflow-hidden rounded-[20px] bg-linear-to-br from-brand-800 via-brand-900 to-brand-950 p-5 text-white shadow-lift">
  <span className="absolute -top-14 -right-10 size-40 rounded-full bg-mint-500/15" aria-hidden/>
  <div className="relative flex items-center gap-2"><img src="/brand/psf-emblem-300.png" width={28} height={28} alt="" className="size-7 shrink-0 rounded-full bg-white p-0.5"/>
   <span className="font-serif text-[13px] font-semibold">Pakistan Strategic Forum</span>
  </div>
  <div className="relative mt-4 flex items-end gap-3">
   <div className="min-w-0 flex-1">
    <p className="text-[10.5px] tracking-[0.14em] text-white/65 uppercase">Designation</p>
    <p className="text-[16px] leading-snug font-semibold wrap-break-word">{designation}</p>
    <p className="mt-2 text-[10.5px] tracking-[0.14em] text-white/65 uppercase">Card ID</p>
    <p className="font-mono text-[13px] wrap-break-word text-mint-300">{cardId}</p>
   </div>
   {qr&&<img src={qr} width={56} height={56} className="size-14 shrink-0 rounded-md bg-white p-1 [image-rendering:pixelated]" alt={'Verification QR for '+cardId}/>}
  </div>
  {active!==undefined&&<figcaption className="relative mt-2 text-[11px] text-white/75">{active?'Active':'Inactive'}</figcaption>}
 </figure>;
}
