"use client";
import {useEffect,useId,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {GraduationCap,Power} from 'lucide-react';
import {useFeatures} from '@/components/FeaturesProvider';
import {accountApi,AccountError} from '@/lib/auth-client';
import {WorkspaceDialog} from './WorkspaceDialog';
import './research-module-control.css';

type ModulesValue={research:{enabled:boolean}}&Record<string,unknown>;
type ModulesSetting={value:ModulesValue;version:number;locked:boolean};
type Choice={enabled:boolean;trigger:HTMLButtonElement};

/** Uses the existing owner-only, versioned and audited settings action. */
export function ResearchModuleControl({canManage}:{canManage:boolean}){
 const {research}=useFeatures(),router=useRouter(),formId=useId();
 const [choice,setChoice]=useState<Choice|null>(null),[record,setRecord]=useState<ModulesSetting|null>(null);
 const [loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[stale,setStale]=useState(false),[retry,setRetry]=useState(0);
 const [reason,setReason]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const request=useRef<AbortController|null>(null),feedback=useRef<HTMLParagraphElement>(null),dialogError=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{if(notice)feedback.current?.focus();},[notice]);
 useEffect(()=>{if(error)dialogError.current?.focus();},[error]);
 useEffect(()=>{
  if(!choice)return;
  const controller=new AbortController();request.current=controller;setLoading(true);setRecord(null);setError('');setStale(false);
  accountApi<ModulesSetting>('/admin/settings/modules','GET',undefined,controller.signal).then(current=>{
   if(controller.signal.aborted)return;
   if(current.value.research.enabled===choice.enabled){
    setNotice('The research module is already '+(choice.enabled?'on.':'off.'));setChoice(null);router.refresh();
   }else if(current.locked)setError('The module settings are locked.');
   else setRecord(current);
  }).catch(e=>{if(!controller.signal.aborted)setError((e as Error).message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return()=>controller.abort();
 },[choice,retry,router]);
 useEffect(()=>()=>request.current?.abort(),[]);
 function open(trigger:HTMLButtonElement){setNotice('');setReason('');setError('');setRecord(null);setLoading(true);setChoice({enabled:!research,trigger});}
 function close(){if(!busy){request.current?.abort();setChoice(null);}}
 async function save(event:React.FormEvent){
  event.preventDefault();if(!choice||!record||loading||busy||stale)return;
  const controller=new AbortController();request.current=controller;setBusy(true);setError('');
  try{
   await accountApi<ModulesSetting>('/admin/settings/modules','PUT',{version:record.version,value:{...record.value,research:{...record.value.research,enabled:choice.enabled}},reason:reason.trim()},controller.signal);
   if(controller.signal.aborted)return;
   setNotice('Research module switched '+(choice.enabled?'on.':'off.')+' The change and reason are recorded in the activity log.');setChoice(null);router.refresh();
  }catch(e){if(!controller.signal.aborted){setError((e as Error).message);setStale(e instanceof AccountError&&e.code==='conflict');}}
  finally{if(!controller.signal.aborted)setBusy(false);}
 }
 return <>
  <section className="research-module-control" data-enabled={research} aria-label="Research module">
   <span className="research-module-icon" aria-hidden="true"><GraduationCap size={24}/></span>
   <div><h2>Research module <span className="workspace-badge" data-status={research?'published':'draft'}>{research?'On':'Off'}</span></h2><p>{research?'Research pages, signup, submissions and reviewer workspaces are available.':'Research is hidden on the public website and in the portal. Existing papers, files and reviews are retained.'}</p></div>
   {canManage&&<button type="button" className={'btn '+(research?'btn-outline':'btn-primary')} aria-haspopup="dialog" onClick={event=>open(event.currentTarget)}><Power size={16} aria-hidden="true"/>Switch {research?'off':'on'}</button>}
  </section>
  {notice&&<p role="status" tabIndex={-1} ref={feedback} className="auth-success research-module-feedback">{notice}</p>}
  {choice&&<WorkspaceDialog title={'Switch '+(choice.enabled?'on':'off')+' the research module?'} trigger={choice.trigger} onClose={close} className="research-module-dialog">
   <form id={formId} onSubmit={save} className="workspace-modal-body auth-form" aria-busy={loading||busy}>
    <p>{choice.enabled?'Restore research pages, menus, researcher signup, submissions, reviews and research discovery.':'Hide public research pages, menus, researcher signup, portal research and review workspaces, and research discovery results.'}</p>
    <p>Papers, reviews, files and accounts are retained. Protected administrative screens remain available. This change applies only to this environment and is recorded in the activity log.</p>
    {loading&&<p role="status">Checking current module settings…</p>}
    {record&&<div className="research-module-reason"><label>Reason for this change<textarea aria-describedby={formId+"-reason-help"} value={reason} onChange={event=>setReason(event.target.value)} required minLength={20} maxLength={1000} rows={3} disabled={busy||stale}/></label><small id={formId+"-reason-help"}>20–1000 characters. Explain why the module is changing.</small></div>}
    {error&&<p ref={dialogError} tabIndex={-1} role="alert" className="auth-error">{error}</p>}
    {!loading&&(stale||!record)&&<button type="button" className="btn btn-outline" disabled={busy} onClick={()=>setRetry(value=>value+1)}>{stale?'Reload current settings':'Try again'}</button>}
   </form>
   <footer className="workspace-modal-actions"><button type="button" data-dialog-cancel className="btn btn-outline" disabled={busy} onClick={close}>Cancel</button><button type="submit" form={formId} className={'btn '+(choice.enabled?'btn-primary':'btn-danger')} disabled={busy||loading||stale||!record||reason.trim().length<20}>{busy?'Saving…':'Switch '+(choice.enabled?'on':'off')}</button></footer>
  </WorkspaceDialog>}
 </>;
}
