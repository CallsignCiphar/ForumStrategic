"use client";
import Link from 'next/link';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Clock} from 'lucide-react';
import type {ApplicationRecord} from '@/lib/applications';
import {applicationReapplicationDate} from '../../../../shared/application-reapplication';

/** Refresh server eligibility; the browser clock never grants permission to reapply. */
export function ApplicationReapplicationPanel({item,disabled,onRefresh,onReapply}:{item:ApplicationRecord;disabled:boolean;onRefresh:(signal?:AbortSignal)=>Promise<void>;onReapply:()=>Promise<void>}){
 const [checking,setChecking]=useState(false),[error,setError]=useState('');
 const inFlight=useRef(false),lastChecked=useRef(0),feedback=useRef<HTMLParagraphElement>(null),mounted=useRef(true),request=useRef<AbortController|null>(null),focusError=useRef(false),checkButton=useRef<HTMLButtonElement>(null),reopenButton=useRef<HTMLButtonElement>(null);
 const availability=item.reapplication;
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;request.current?.abort();};},[]);
 useEffect(()=>{if(error&&focusError.current)feedback.current?.focus();},[error]);
 const refresh=useCallback(async(manual=false)=>{
  if(inFlight.current||disabled)return;
  const restoreFocus=document.activeElement===checkButton.current;inFlight.current=true;focusError.current=manual;lastChecked.current=performance.now();const controller=new AbortController();request.current=controller;setChecking(true);setError('');
  try{await onRefresh(controller.signal);}catch(caught){if(mounted.current&&!controller.signal.aborted)setError((caught as Error).message);}finally{inFlight.current=false;if(mounted.current){setChecking(false);if(restoreFocus)requestAnimationFrame(()=>{if(mounted.current&&document.activeElement===document.body)(checkButton.current||reopenButton.current)?.focus();});}}
 },[disabled,onRefresh]);
 useEffect(()=>{
  if(!availability||availability.eligible||disabled)return;
  const visible=()=>{if(document.visibilityState==='visible'&&performance.now()-lastChecked.current>=5000)void refresh();};
  const remaining=availability.availableAt?Date.parse(availability.availableAt)-Date.parse(availability.checkedAt):NaN;
  // A bounded timer can re-read eligibility, never enable the action by itself.
  const timer=Number.isFinite(remaining)?setTimeout(()=>{if(document.visibilityState==='visible')void refresh();},Math.max(1000,Math.min(remaining+1000,86_400_000))):undefined;
  window.addEventListener('focus',visible);document.addEventListener('visibilitychange',visible);
  return()=>{if(timer)clearTimeout(timer);window.removeEventListener('focus',visible);document.removeEventListener('visibilitychange',visible);};
 },[availability?.availableAt,availability?.checkedAt,availability?.eligible,disabled,refresh]);
 return <section className="workspace-panel application-panel application-reapplication" aria-labelledby="application-reapplication-heading" aria-busy={checking||undefined}>
  <div className="application-reapplication-title"><Clock size={20} aria-hidden/><h2 id="application-reapplication-heading" aria-live="polite">{availability?.eligible?'You can reapply now':'When you can reapply'}</h2></div>
  {availability?.availableAt?<p>You can reopen this application from <time dateTime={availability.availableAt}>{applicationReapplicationDate(availability.availableAt)}</time>, 30 days after the decision.</p>:<p>The reapplication date is unavailable. <Link href="/contact#message">Contact PSF</Link> for help.</p>}
  <p>Your saved details and feedback are kept. Reopening creates an editable draft; it does not submit it or grant contributor access.</p>
  {error&&<p className="auth-error" ref={feedback} tabIndex={-1} role="alert">{error}</p>}
  <div className="btn-row application-actions">
   <button ref={reopenButton} className="btn btn-primary" type="button" disabled={disabled||checking||!availability?.eligible} onClick={()=>void onReapply()}>Reopen application</button>
   {!availability?.eligible&&<button ref={checkButton} className="btn btn-outline" type="button" disabled={disabled} aria-disabled={checking||undefined} onClick={async()=>{if(checking)return;await refresh(true);}}>{checking?'Checking availability…':'Check availability'}</button>}
   <Link className="btn btn-ghost" href="/contact#message">Contact PSF</Link>
  </div>
 </section>;
}
