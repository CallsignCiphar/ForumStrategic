"use client";
import {CalendarClock, Check, PenLine, UserRoundCheck, X} from 'lucide-react';
import {trapModalTab} from '@/lib/modal-focus';
import { useEffect,useRef,useState,useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { accountApi,AccountError } from "@/lib/auth-client";
import type { EditorialAction } from "@/lib/editorial";
import { SocialPostDialog,type SocialTarget } from "./SocialPostDialog";

function DecisionConfirmation({id,revision,choice,trigger,onClose,onSaved,reviewModel}:{reviewModel?:string;id:string;revision:number;choice:EditorialAction;trigger:HTMLButtonElement|null;onClose:()=>void;onSaved:(message:string,publication?:SocialTarget)=>void}) {
  const dialog=useRef<HTMLDialogElement>(null),cancel=useRef<HTMLButtonElement>(null),errorRef=useRef<HTMLParagraphElement>(null),router=useRouter();
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[stale,setStale]=useState(false);
  useEffect(()=>{
    const element=dialog.current,previous=trigger||document.getElementById(`decision-${id}-${choice.action}`),overflow=document.body.style.overflow;
    document.body.style.overflow="hidden";element?.showModal();cancel.current?.focus();
    return ()=>{element?.close();document.body.style.overflow=overflow;requestAnimationFrame(()=>{if(previous?.isConnected)previous.focus();});};
  },[]);
  useEffect(()=>{if(error)errorRef.current?.focus();},[error]);
  return createPortal(<dialog onKeyDown={e=>trapModalTab(e.currentTarget,e.nativeEvent)} ref={dialog} className="workspace-dialog publication-dialog" aria-labelledby="editorial-decision-title" onCancel={e=>{e.preventDefault();if(!busy)onClose();}}>
    <form method="post" onSubmit={async e=>{
      e.preventDefault();const form=new FormData(e.currentTarget);setBusy(true);setError("");setStale(false);
      try {
        const at=String(form.get("scheduledAt")||"");
        const done=await accountApi<{publication?:SocialTarget}>("/submissions/"+id+"/actions","POST",{action:choice.action,note:String(form.get("note")||""),editRevision:revision,...(choice.action==="send_to_review"?{screening:Object.fromEntries(["inScope","anonymised","formatting","references","wordCount"].filter(key=>key!=="anonymised"||reviewModel!=="academic_psf").map(key=>[key,form.get(key)==="on"]))}:{}),...(at?{scheduledAt:new Date(at+"+05:00").toISOString()}:{})});
        onSaved(choice.action==="schedule"?"Publication scheduled. The approved manuscript remains private until the chosen time.":choice.label+" — saved successfully.",done?.publication);
      } catch(e){setError((e as Error).message);setStale(e instanceof AccountError&&e.code==="conflict");}finally{setBusy(false);}
    }}>
      <div className="workspace-dialog-inner"><h2 id="editorial-decision-title">{choice.label}</h2><div className="auth-form">
        <p>{choice.description}</p>
        {choice.action==="send_to_review"&&<fieldset className="screening-checklist"><legend>Screening checklist</legend>{[["inScope","Within PSF’s research scope"],["anonymised","Manuscript and supplementary files are anonymised"],["formatting","Formatting is ready for review"],["references","References are present and readable"],["wordCount","Word count is appropriate for the selected paper type"]].filter(([key])=>key!=="anonymised"||reviewModel!=="academic_psf").map(([key,label])=><label key={key} className="auth-check"><input type="checkbox" name={key} required disabled={busy}/>{label}</label>)}</fieldset>}
        {choice.requiresDate&&<label>Publication date and time (PKT)<input type="datetime-local" name="scheduledAt" required disabled={busy}/><small>Pakistan Standard Time (UTC+5). Choose a time at least one minute ahead.</small></label>}
        {choice.action!=="claim"&&<label>{choice.action==="return_to_editor"?"Private note to the editor":"Decision note"}{!choice.requiresNote&&" (optional)"}<textarea name="note" required={choice.requiresNote} minLength={choice.requiresNote?5:undefined} maxLength={5000} rows={choice.requiresDate?3:5} disabled={busy}/>{choice.requiresNote&&<small>At least 5 characters. Give clear, specific guidance.</small>}</label>}
        {error&&<p ref={errorRef} tabIndex={-1} className="auth-error" role="alert">{error}</p>}
        {stale&&<button type="button" className="btn btn-outline" onClick={()=>{onClose();router.refresh();}}>Reload submission</button>}
      </div></div>
      <div className="workspace-dialog-actions"><button ref={cancel} type="button" className="btn btn-outline" disabled={busy} onClick={onClose}>Cancel</button><button className={"btn "+(choice.action.includes("reject")?"btn-danger":"btn-primary")} disabled={busy||stale}>{busy?"Applying decision…":choice.label}</button></div>
    </form>
  </dialog>,document.body);
}

export function EditorialDecisions({id,revision,actions,initialAction,reviewModel,article=false,heading="Editorial decision"}:{article?:boolean;heading?:string;reviewModel?:string;id:string;revision:number;actions:EditorialAction[];initialAction?:string}) {
  const router=useRouter(),[choice,setChoice]=useState<EditorialAction|null>(()=>actions.find(a=>a.action===initialAction&&!a.disabledReason)||null),[message,setMessage]=useState(""),[share,setShare]=useState<SocialTarget|null>(null),[pending,startTransition]=useTransition();
  const result=useRef<HTMLParagraphElement>(null),trigger=useRef<HTMLButtonElement|null>(null);
  useEffect(()=>{if(message)result.current?.focus();},[message,revision]);
  if(!actions.length&&!message)return null;
  return <>
    {actions.length>0&&<a className="editorial-decision-jump btn btn-primary" href="#editorial-decisions">Editorial decisions</a>}
    <section id="editorial-decisions" className={article?"mb-4 rounded-[24px] bg-white p-5 shadow-soft ring-2 ring-mint-500 scroll-mt-6":"workspace-panel editorial-decisions"} tabIndex={-1}><h2 className={article?"mb-4 text-[16.5px] font-semibold":undefined}>{heading}</h2>{message&&<p ref={result} tabIndex={-1} role="status" className="editorial-success">{message}</p>}{actions.length>0&&<p className={article?"mb-4 text-sm text-ink-600":undefined}>Decisions apply to the saved version. The author receives any changes or rejection note.</p>}
      <div className={article?"grid grid-cols-2 gap-2":"editorial-action-list"}>{actions.map(a=>{
        const Icon=a.action.includes("reject")?X:a.action==="schedule"?CalendarClock:a.action==="claim"?UserRoundCheck:["changes","request_changes","return_to_editor"].includes(a.action)?PenLine:Check;
        return <div key={a.action}><button id={`decision-${id}-${a.action}`} type="button" className={article?"flex w-full flex-col items-start gap-2 rounded-2xl p-3 text-left text-[13.5px] font-semibold text-ink-700 ring-1 ring-line-strong transition hover:ring-brand-300 focus-visible:ring-2 focus-visible:ring-brand-600 disabled:cursor-not-allowed disabled:opacity-60":"btn "+(["publish","approve","recommend","send_to_review"].includes(a.action)?"btn-primary":"btn-outline")} disabled={pending||!!a.disabledReason} aria-describedby={a.disabledReason?"reason-"+a.action:undefined} onClick={e=>{trigger.current=e.currentTarget;setChoice(a);}}>{article&&<Icon className="size-5" aria-hidden/>}{a.label}</button>{a.disabledReason&&<small className={article?"mt-1.5 block text-ink-600":undefined} id={"reason-"+a.action}>{a.disabledReason}</small>}</div>;})}</div>
    </section>
    {choice&&<DecisionConfirmation reviewModel={reviewModel} id={id} revision={revision} choice={choice} trigger={trigger.current} onClose={()=>setChoice(null)} onSaved={(notice,publication)=>{setChoice(null);setMessage(notice);if(publication)setShare(publication);startTransition(()=>router.refresh());}}/>}
    {share&&<SocialPostDialog target={share} heading="Share this on social media" onClose={()=>setShare(null)}/>}
  </>;
}
