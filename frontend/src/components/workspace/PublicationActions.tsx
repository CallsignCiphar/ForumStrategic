"use client";
import {trapModalTab} from '@/lib/modal-focus';
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { accountApi, AccountError } from "@/lib/auth-client";
import type { ManagedPublication } from "@/lib/editorial";

type Action = ManagedPublication["actions"][number];
function Confirmation({id,version,choice,trigger,onClose,onSaved}:{id:string;version:number;choice:Action;trigger:HTMLButtonElement|null;onClose:()=>void;onSaved:(message:string)=>void}) {
  const dialog=useRef<HTMLDialogElement>(null),cancel=useRef<HTMLButtonElement>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[stale,setStale]=useState(false);
  const errorRef=useRef<HTMLParagraphElement>(null),router=useRouter();
  const correction=choice.action==="correct",retraction=choice.action==="retract",reason=correction||retraction||["unpublish","cancel_schedule"].includes(choice.action);
  useEffect(()=>{
    const previous=trigger||document.getElementById(`publication-${id}-${choice.action}`),element=dialog.current,overflow=document.body.style.overflow;
    document.body.style.overflow="hidden";element?.showModal();cancel.current?.focus();
    return ()=>{element?.close();document.body.style.overflow=overflow;requestAnimationFrame(()=>{if(previous?.isConnected)previous.focus();});};
  },[]);
  useEffect(()=>{if(error)errorRef.current?.focus();},[error]);
  return createPortal(<dialog onKeyDown={e=>trapModalTab(e.currentTarget,e.nativeEvent)} ref={dialog} className="workspace-dialog publication-dialog" aria-labelledby="publication-action-title" onCancel={event=>{event.preventDefault();if(!busy)onClose();}}>
    <form method="post" onSubmit={async event=>{
      event.preventDefault();const form=new FormData(event.currentTarget);setBusy(true);setError("");setStale(false);
      try {
        const date=String(form.get("at")||"");
        await accountApi("/admin/publications/"+id,"POST",{action:choice.action,version,note:String(form.get("note")||""),...(retraction?{confirmation:form.get("confirmation")}:{}),...(correction?{kind:form.get("kind")}:{}),...(date?{at:new Date(date+"+05:00").toISOString()}:{} )});
        onSaved(retraction?"Retraction published. The public notice and PDF watermark are permanent.":choice.action==="unpublish"?"Publication removed from the website.":choice.action==="correct"?"Correction added to the publication.":choice.action==="schedule"?"Republication scheduled.":choice.action==="cancel_schedule"?"Schedule cancelled.":"Publication is available on the website.");
      } catch(e) {setError((e as Error).message);setStale(e instanceof AccountError&&e.code==="conflict");} finally{setBusy(false);}
    }}>
      <div className="workspace-dialog-inner"><h2 id="publication-action-title">{choice.label}</h2><div className="auth-form">
        <p>{choice.description}</p>
        {correction&&<label>Note type<select name="kind" disabled={busy}><option value="correction">Correction</option><option value="clarification">Clarification</option><option value="update">Update</option></select></label>}
        {choice.action==="schedule"&&<label>Publication date and time (PKT)<input name="at" type="datetime-local" required disabled={busy}/><small>Pakistan Standard Time (UTC+5). Choose a time at least one minute ahead.</small></label>}
        {reason&&<label>{retraction?"Public retraction notice":correction?"Public correction note":"Reason"}<textarea name="note" rows={5} minLength={retraction?50:10} maxLength={correction||retraction?1500:2000} required disabled={busy}/><small>{retraction?"50–1,500 characters. This notice will remain visible to readers.":correction?"10–1,500 characters. This will be visible to readers.":"At least 10 characters. Kept in the editorial record."}</small></label>}
        {retraction&&<label>Type RETRACT to confirm<input name="confirmation" required pattern="RETRACT" autoComplete="off" disabled={busy}/><small>This preserves the paper and its original publication date with a permanent notice.</small></label>}
        {error&&<p ref={errorRef} tabIndex={-1} className="auth-error" role="alert">{error}</p>}
        {stale&&<button type="button" className="btn btn-outline" onClick={()=>{onClose();router.refresh();}}>Reload publication</button>}
      </div></div>
      <div className="workspace-dialog-actions"><button ref={cancel} type="button" className="btn btn-outline" disabled={busy} onClick={onClose}>Cancel</button><button className={"btn "+(choice.action==="unpublish"||retraction?"btn-danger":"btn-primary")} disabled={busy||stale}>{busy?"Saving…":choice.label}</button></div>
    </form>
  </dialog>,document.body);
}

export function PublicationActions({item,initialAction}:{item:ManagedPublication;initialAction?:string}) {
  const [choice,setChoice]=useState<Action|null>(()=>item.actions.find(a=>a.action===initialAction)||null),[message,setMessage]=useState(""),[pending,startTransition]=useTransition();
  const result=useRef<HTMLParagraphElement>(null),trigger=useRef<HTMLButtonElement|null>(null),router=useRouter();
  useEffect(()=>{if(message)result.current?.focus();},[message,item.version]);
  if(!item.actions.length&&!message)return null;
  return <>
    {!!item.actions.length&&<a href="#publication-actions" className="editorial-decision-jump btn btn-primary">Publication actions</a>}
    <section id="publication-actions" className="workspace-panel editorial-decisions" tabIndex={-1}>
      <h2>Publication actions</h2>
      {message&&<p ref={result} role="status" tabIndex={-1} className="editorial-success">{message}</p>}
      <div className="editorial-action-list">{item.actions.map(action=><button id={`publication-${item.id}-${action.action}`} type="button" key={action.action} className={"btn "+(action.action==="publish"?"btn-primary":"btn-outline")} disabled={pending} onClick={event=>{trigger.current=event.currentTarget;setChoice(action);}}>{action.label}</button>)}</div>
    </section>
    {choice&&<Confirmation id={item.id} version={item.version} choice={choice} trigger={trigger.current} onClose={()=>setChoice(null)} onSaved={notice=>{setChoice(null);setMessage(notice);startTransition(()=>router.refresh());}}/>}
  </>;
}
