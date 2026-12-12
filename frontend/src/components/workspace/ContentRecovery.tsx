"use client";
import {ContentPermanentDeletion} from './ContentPermanentDeletion';
import {useEffect,useRef,useState,useTransition} from 'react';
import {useRouter} from 'next/navigation';
import {WorkspaceDialog} from './WorkspaceDialog';
import {AccountError,accountApi} from '@/lib/auth-client';
import {STATUS_LABEL,workspaceDate} from '@/lib/workspace';
export type ContentRecoveryState={family?:'articles'|'reports'|'research'|'newsroom';title?:string;kind:'publication'|'submission'|'newsroom';version:number;canDelete:boolean;canRestore:boolean;canHardDelete?:boolean;deletedAt:string|null;restoreUntil:string|null;previousStatus:string|null;scheduledAt:string|null;expiresAt?:string|null};
const label=(state:string|null)=>state?STATUS_LABEL[state]||state.replaceAll('_',' '):'previous state';
export function ContentRecovery({id,state,initialAction}:{id:string;state:ContentRecoveryState|null;initialAction?:string}){
 const router=useRouter(),trigger=useRef<HTMLButtonElement|null>(null),result=useRef<HTMLParagraphElement>(null),heading=useRef<HTMLHeadingElement>(null);
 const [choice,setChoice]=useState<'delete'|'restore'|null>(initialAction==='delete'&&state?.canDelete?'delete':initialAction==='restore'&&state?.canRestore?'restore':null),[notice,setNotice]=useState(''),[pending,startTransition]=useTransition();
 useEffect(()=>{if(notice)result.current?.focus();},[notice,state?.version]);
 if(!state)return null;
 if(!state.canDelete&&!state.deletedAt&&!notice)return null;
 return <section className="workspace-panel" id="content-recovery"><h2 ref={heading} tabIndex={-1}>{state.deletedAt?'Deleted content':'Content recovery'}</h2>
  {notice&&<p role="status" tabIndex={-1} ref={result} className="editorial-success">{notice}</p>}
  {state.deletedAt?<><p>Deleted {workspaceDate(state.deletedAt)}. The saved content and versions remain recoverable until an authorised permanent deletion.</p><p>Previous state: {label(state.previousStatus)}. Removed public URLs stay unavailable until an authorised restoration.</p>{!state.canRestore&&<p>Restoration is unavailable to this account or this saved state.</p>}</>:<p>Deletion removes this item from active use and retains its saved content until authorised permanent deletion.</p>}
  <div className="btn-row">{(['delete','restore'] as const).filter(action=>action==='delete'?state.canDelete:state.canRestore).map(action=><button id={`recovery-${id}-${action}`} key={action} className={'btn '+(action==='delete'?'btn-danger':'btn-outline')} disabled={pending} onClick={event=>{trigger.current=event.currentTarget;setChoice(action);}}>{action==='delete'?'Delete content':'Restore content'}</button>)}
  {state.canHardDelete&&state.family&&<ContentPermanentDeletion id={id} kind={state.kind} family={state.family} title={state.title||'This content'} version={state.version} initialOpen={initialAction==='hard_delete'}/>}</div>
  {choice&&<RecoveryConfirmation id={id} state={state} action={choice} trigger={trigger.current} onClose={()=>setChoice(null)} onReload={()=>{setChoice(null);setNotice('');startTransition(()=>router.refresh());requestAnimationFrame(()=>heading.current?.focus());}} onSaved={()=>{setChoice(null);setNotice(choice==='delete'?'Content moved to Deleted and retained for authorised recovery.':`Content restored to ${label(state.previousStatus)}.`);startTransition(()=>router.refresh());}}/>}
 </section>;
}
export function RecoveryConfirmation({id,state,action,trigger,onClose,onSaved,onReload,noun}:{noun?:string;id:string;state:ContentRecoveryState;action:'delete'|'restore';trigger:HTMLElement|null;onClose:()=>void;onSaved:()=>void;onReload:()=>void}){
 const [reason,setReason]=useState(''),[at,setAt]=useState(state.scheduledAt?new Date(new Date(state.scheduledAt).getTime()+5*3600000).toISOString().slice(0,16):''),[expiresAt,setExpiresAt]=useState(state.expiresAt?new Date(new Date(state.expiresAt).getTime()+5*3600000).toISOString().slice(0,16):''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[stale,setStale]=useState(false);
 const alert=useRef<HTMLParagraphElement>(null),done=useRef(false);
 useEffect(()=>{if(error)alert.current?.focus();},[error]);
 const scheduled=action==='restore'&&state.previousStatus==='scheduled',publicAgain=action==='restore'&&state.previousStatus==='published';
 return <WorkspaceDialog className="confirmation-dialog" title={(action==='delete'?'Delete this ':'Restore this ')+(noun||'content')+'?'} trigger={trigger} fallbackFocus={()=>document.getElementById(`recovery-${id}-${action}`)} restoreFocus={()=>!done.current} onClose={()=>{if(!busy)onClose();}}><form className="workspace-modal-form" method="post" onSubmit={async event=>{event.preventDefault();if(stale)return;setBusy(true);setError('');try{await accountApi(`/admin/content/${state.kind}/${id}/lifecycle`,'POST',{action,version:state.version,reason,...scheduled&&state.kind==='newsroom'?{expiresAt:expiresAt?new Date(expiresAt+':00+05:00').toISOString():null}:{},...scheduled?{at:new Date(at+':00+05:00').toISOString()}:{}});done.current=true;onSaved();}catch(e){setError((e as Error).message);setStale(e instanceof AccountError&&e.code==='conflict');}finally{setBusy(false);}}}>
  <div className="workspace-modal-body auth-form"><p>{action==='delete'?'The item will become unavailable immediately. Its manuscript and saved versions remain recoverable until an authorised administrator permanently deletes the item. Ended featured placements will not restart automatically.':publicAgain?'The previously approved publication will become public again at its original URL and publication date. Unsaved or unpublished edits will remain private.':state.kind==='newsroom'?`Restore the saved post to ${label(state.previousStatus)}. Pins and Breaking labels remain off until enabled again.`:`Restore the saved content and versions to ${label(state.previousStatus)}. Existing review history is retained.`}</p>
   {scheduled&&<label>Publication date and time (PKT)<input type="datetime-local" required value={at} onChange={e=>setAt(e.target.value)} disabled={busy}/><small>Choose a time at least one minute ahead. A missed schedule is never published automatically by restoration.</small></label>}
   {scheduled&&state.kind==='newsroom'&&<label>Remove from active feed at (PKT, optional)<input type="datetime-local" value={expiresAt} onChange={e=>setExpiresAt(e.target.value)} disabled={busy}/><small>Choose a time after publication, or leave blank to remove the old feed expiry. The permanent story URL is retained.</small></label>}
   <label>Reason<textarea required minLength={5} maxLength={2000} rows={5} value={reason} onChange={e=>setReason(e.target.value)} disabled={busy}/><small>{state.kind==='newsroom'?'At least 5 characters. Recorded in the activity log.':'At least 5 characters. Recorded in the activity log and shared with the author.'}</small></label>
   {error&&<p ref={alert} role="alert" tabIndex={-1} className="auth-error">{error}</p>}
   {stale&&<button type="button" className="btn btn-outline" onClick={()=>{done.current=true;onReload();}}>Reload record</button>}
  </div><footer className="workspace-modal-actions"><div className="btn-row"><button type="button" data-dialog-cancel className="btn btn-outline" disabled={busy} onClick={onClose}>Cancel</button><button className={'btn '+(action==='delete'?'btn-danger':'btn-primary')} disabled={busy||stale}>{busy?'Saving…':(action==='delete'?'Delete':'Restore')+(noun?'':' content')}</button></div></footer>
 </form></WorkspaceDialog>;
}
