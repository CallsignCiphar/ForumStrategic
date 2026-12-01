"use client";
import {TableSelection,TableRowSelect,TableSelectAll} from "@/components/workspace/TableSelection";
import {TableViewControls} from './TableViewControls';
import {TableFilters,TableViewFields} from './TableFilters';
import {useEffect,useRef,useState} from "react";
import {useRouter,useSearchParams} from "next/navigation";
import Link from "next/link";
import {BadgeCheck,Copy,Download,LockKeyhole,Pencil,Plus,Power,RefreshCw,RotateCcw} from "lucide-react";
import type {IdCard,IdCards} from "@psf/contracts";
import {AccountError,accountApi} from "@/lib/auth-client";
import {WorkspaceDialog} from "./WorkspaceDialog";
import { PageHead, Status } from "./WorkspaceKit";
import { btn } from "@/components/ui";

type Filters={q:string;status:string;from:string;to:string;sort:string;pageSize:string};
const time=(v:string|null)=>v?new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"Asia/Karachi"}).format(new Date(v))+" PKT":"Never";
export function IdCardsManager({initial,filters,canManage}:{initial:IdCards;filters:Filters;canManage:boolean}){
 const sp=useSearchParams(),viewQuery=sp.toString(),router=useRouter(),[data,setData]=useState(initial),[modal,setModal]=useState<{kind:"create"|"edit"|"status"|"share";card?:IdCard}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const [selectedId,setSelectedId]=useState<string|null>(initial.items[0]?.id||null);const selectedCard=data.items.find(c=>c.id===selectedId)||data.items[0];
 const createButton=useRef<HTMLButtonElement>(null);
 const trigger=useRef<HTMLElement|null>(null),notice=useRef<HTMLParagraphElement>(null);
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
 useEffect(()=>{if(error||message)notice.current?.focus();},[error,message]);
 const query=new URLSearchParams({...filters,page:String(data.page)}).toString();
 async function refresh(){if(busy)return;setBusy(true);setError("");setMessage("");try{setData(await accountApi<IdCards>("/admin/id-cards?"+query));router.refresh();setMessage("Card list refreshed.");}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 function open(e:React.MouseEvent<HTMLButtonElement>,kind:NonNullable<typeof modal>["kind"],card?:IdCard){trigger.current=e.currentTarget;setError("");setMessage("");setModal({kind,card});}
 async function saved(card:IdCard,created=false){
  setModal(created?{kind:"share",card}:null);setMessage(created?"Card created. Copy its verification link or download the QR code.":"Card updated.");
  try{setData(await accountApi<IdCards>("/admin/id-cards?"+query));router.refresh();}catch{setError("The card was saved, but this list could not refresh. Refresh it before making another change.");}
 }
 const pageLink=(page:number)=>{const q=new URLSearchParams(viewQuery);q.delete("create");q.delete("issue");q.set("page",String(page));q.set("pageSize",filters.pageSize);return "/admin/id-cards?"+q;};
 return <>
 <PageHead title="ID cards" desc="Each card shows only its card ID and designation. Cards can be activated or deactivated, never deleted."
  actions={<>
   <button type="button" className={btn('secondary','md','rounded-full')} disabled={busy} onClick={()=>void refresh()}><RefreshCw className="size-4" aria-hidden/>{busy?'Refreshing…':'Refresh'}</button>
   {canManage&&<button ref={createButton} type="button" className={btn('primary','md','rounded-full')} onClick={event=>open(event,'create')}><Plus className="size-4" aria-hidden/>Create card</button>}
  </>}/>
 <nav className="mb-5 flex flex-wrap gap-2" aria-label="Card status">
  {(['all','active','inactive'] as const).map(status=>{
   const query=new URLSearchParams(viewQuery);query.delete('page');query.delete('create');query.delete('issue');
   if (status==='all')query.delete('status');else query.set('status',status);
   const active=status===filters.status;
   return <Link key={status} href={'/admin/id-cards'+(query.size?'?'+query:'')} aria-current={active?'page':undefined}
    className={btn(active?'primary':'secondary','md','rounded-full')}>{status[0].toUpperCase()+status.slice(1)}
    {active&&<span className="rounded-full bg-white/15 px-2 text-[12px] tabular-nums">{data.total}</span>}
   </Link>;
  })}
 </nav>
 {(error||message)&&<p ref={notice} tabIndex={-1} role={error?"alert":"status"} className={error?"auth-error":"auth-success"}>{error||message}</p>}
 {!data.geoIp.available&&<p className="cards-operational-note">Country lookup is {data.geoIp.configured?"unavailable":"not configured"}. Scans are counted with country recorded as unknown.</p>}
 <TableFilters module="cards" query={viewQuery} quick={{search:"Search card ID or designation",limit:80,selects:[{name:"status",label:"Status",options:[["active","Active"],["inactive","Inactive"]]}],sorts:[["newest","Newest"],["oldest","Oldest"],["card_id","Card ID"],["designation","Designation"]]}}><form className="cards-filters auth-form" action="/admin/id-cards" method="get"><TableViewFields query={viewQuery}/><label>Search<input name="q" type="search" defaultValue={filters.q} maxLength={80} placeholder="Card ID or designation"/></label><label>Status<select name="status" defaultValue={filters.status}><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label><label>Sort by<select name="sort" defaultValue={filters.sort}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="card_id">Card ID</option><option value="designation">Designation</option></select></label><label>Created from<input name="from" type="date" defaultValue={filters.from}/></label><label>Created to<input name="to" type="date" defaultValue={filters.to} min={filters.from||undefined}/></label><button className="btn btn-outline">Apply filters</button><Link className="text-link" href="/admin/id-cards">Clear</Link></form></TableFilters>
 <div className="cards-layout"><div className="cards-catalogue"><TableViewControls module="cards" query={viewQuery}><TableSelection module="cards" query={viewQuery} records={data.items.map(c=>({key:c.id,label:c.cardId}))} total={data.total} >{data.items.length?<div className="workspace-table-wrap cards-table-wrap" role="region" aria-label="ID cards" tabIndex={0}><table className="workspace-table"><thead><tr><th scope="col" className="table-select-cell"><TableSelectAll/></th>{[['card','Card ID'],['designation','Designation'],['status','Status'],['scans','Scans'],['scanned','Last scanned'],['creator','Created by'],['created','Created'],['action','Actions']].map(([key,label])=><th key={key} scope="col" data-column={key}>{label}</th>)}</tr></thead><tbody>{data.items.map(card=><tr key={card.id} data-preview={selectedCard?.id===card.id||undefined}><td className="table-select-cell"><TableRowSelect recordKey={card.id} label={card.cardId}/></td><td data-column="card"><button type="button" className="card-preview-select" aria-pressed={selectedCard?.id===card.id} onClick={()=>setSelectedId(card.id)}>{card.cardId}</button></td><td data-column="designation" data-label="Designation">{card.designation}</td><td data-column="status" data-label="Status"><Status s={card.active?'Active':'Inactive'}/></td><td data-column="scans" data-label="Scans">{card.scanCount.toLocaleString()}</td><td data-column="scanned" data-label="Last scanned">{time(card.lastScannedAt)}</td><td data-column="creator" data-label="Created by">{card.createdBy||'Account no longer available'}</td><td data-column="created" data-label="Created">{time(card.createdAt)}</td><td data-column="action"><div className="id-card-controls">
  <button type="button" className="id-card-control" aria-label={'URL and QR for '+card.cardId} title="Verification URL and QR" onClick={event=>open(event,'share',card)}><Copy size={16} aria-hidden/></button>
  {canManage&&<>
   <button type="button" className="id-card-control" disabled={!card.editable} aria-label={'Edit '+card.cardId} title={card.editable?'Edit card':'Locked after first scan'} onClick={event=>open(event,'edit',card)}>{card.editable?<Pencil size={16} aria-hidden/>:<LockKeyhole size={16} aria-hidden/>}</button>
   <button type="button" className={'id-card-control '+(card.active?'text-danger-700 hover:bg-danger-50':'text-brand-700 hover:bg-mint-100')}
    aria-label={(card.active?'Deactivate ':'Reactivate ')+card.cardId} title={card.active?'Deactivate card':'Reactivate card'} onClick={event=>open(event,'status',card)}>{card.active?<Power size={16} aria-hidden/>:<RotateCcw size={16} aria-hidden/>}</button>
  </>}
  {!card.editable&&<small>ID and designation locked after the first scan.</small>}
 </div></td></tr>)}</tbody></table></div>:<div className="workspace-panel workspace-empty"><h2>{data.total?"No cards on this page":filters.q||filters.status!=="all"||filters.from||filters.to?"No cards match these filters":"No ID cards yet"}</h2><p>{filters.q||filters.status!=="all"||filters.from||filters.to?"Adjust or clear the filters to find a card.":canManage?"Create a card to generate its verification link and QR code.":"Cards issued by authorised staff will appear here."}</p></div>}
 {data.pageCount>1&&<nav className="cards-pagination" aria-label="ID card pages">{data.page>1?<Link className="btn btn-outline" href={pageLink(data.page-1)}>Previous</Link>:<span/>}<span>Page {data.page} of {data.pageCount}</span>{data.page<data.pageCount?<Link className="btn btn-outline" href={pageLink(data.page+1)}>Next</Link>:<span/>}</nav>}
 </TableSelection></TableViewControls></div><aside className="workspace-panel cards-preview" aria-labelledby="cards-preview-title"><h2 id="cards-preview-title">Card preview</h2>{selectedCard?<><CardPreview card={selectedCard}/><p className="flex items-start gap-2"><BadgeCheck className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden/>The QR links to card verification. This preview does not perform a scan.</p><button type="button" className="btn btn-outline" onClick={e=>open(e,"share",selectedCard)}><Download size={16} aria-hidden/>Verification link and QR</button></>:<div className="workspace-empty"><p>Issued cards will appear here. Choose a card to preview its printed details.</p></div>}</aside></div>{modal&&(modal.kind==="share"&&modal.card?<CardShare card={modal.card} trigger={trigger.current} onClose={()=>setModal(null)}/>:modal.kind==="status"&&modal.card?<CardStatus card={modal.card} trigger={trigger.current} onClose={()=>setModal(null)} onSaved={saved}/>:<CardEditor card={modal.card} trigger={trigger.current} onClose={()=>setModal(null)} onSaved={saved}/>)}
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
  <div><p className="mb-2 text-sm font-semibold">Preview</p><CardFace cardId={cardId.trim()||'—'} designation={designation.trim()||'—'} /></div>
 </div></div><footer className="workspace-modal-actions">{discard&&<p role="alert">You have unsaved changes. <button type="button" className="text-link" onClick={onClose}>Discard changes</button></p>}<div className="btn-row"><button data-dialog-cancel className="btn btn-outline" type="button" disabled={busy} onClick={close}>Cancel</button><button className="btn btn-primary" disabled={busy||stale}>{busy?"Saving…":card?"Save changes":"Create card"}</button></div></footer></form></WorkspaceDialog>;
}
function CardStatus({card,trigger,onClose,onSaved}:{card:IdCard;trigger:HTMLElement|null;onClose:()=>void;onSaved:(c:IdCard)=>Promise<void>}){
 const [reason,setReason]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[stale,setStale]=useState(false);const notice=useRef<HTMLParagraphElement>(null),completed=useRef(false);
 useEffect(()=>{if(error)notice.current?.focus();},[error]);
 async function submit(e:React.FormEvent){e.preventDefault();if(busy||stale)return;setBusy(true);setError("");try{const result=await accountApi<{card:IdCard}>("/admin/id-cards/"+card.id+"/status","POST",{active:!card.active,version:card.version,reason});completed.current=true;await onSaved(result.card);}catch(e){setError((e as Error).message);if(e instanceof AccountError&&e.code==="conflict")setStale(true);}finally{setBusy(false);}}
 return <WorkspaceDialog title={(card.active?"Deactivate ":"Reactivate ")+card.cardId} trigger={trigger} restoreFocus={()=>!completed.current} onClose={()=>{if(!busy)onClose();}}><form className="workspace-modal-form" method="post" onSubmit={submit}><div className="workspace-modal-body auth-form"><p>{card.active?"Its verification page will immediately show Not valid and hide the designation. The card, link and scan history are retained.":"Its existing verification link will show Verified and display the card’s designation again."}</p>{error&&<p ref={notice} role="alert" tabIndex={-1} className="auth-error">{error}</p>}{stale&&<p>Close this dialog, refresh the card list and review its current status.</p>}<div className="auth-field"><label htmlFor="card-status-reason">Reason (optional)</label><textarea id="card-status-reason" aria-describedby="card-status-help" rows={3} maxLength={500} value={reason} disabled={busy||stale} onChange={e=>setReason(e.target.value)}/><small id="card-status-help">Saved to the staff audit log. Never shown on the verification page.</small></div></div><footer className="workspace-modal-actions"><div className="btn-row"><button data-dialog-cancel type="button" className="btn btn-outline" disabled={busy} onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy||stale}>{busy?"Saving…":card.active?"Deactivate card":"Reactivate card"}</button></div></footer></form></WorkspaceDialog>;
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
