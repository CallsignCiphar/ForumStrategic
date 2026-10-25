"use client";
import {useEffect,useRef,useState} from 'react';
import {AccountError,accountApi} from '@/lib/auth-client';
import {guardHistory} from '@/lib/navigation-guard';
import {workspaceDate} from '@/lib/workspace';
import {WorkspaceDialog} from './WorkspaceDialog';
import {PrivateFileField,PrivateFileList} from './PrivateFileField';
import '@/styles/publication-updates.css';

type State='open'|'in_progress'|'resolved'|'declined';
type Update={id:string;changes:string;reason:string;attachmentId:string|null;state:State;version:number;response:string|null;requester?:string;createdAt:string;updatedAt:string;canManage:boolean;canResolve:boolean;events:{id:string;state:State;message:string;createdAt:string}[]};
export type PublicationUpdates={publication:{id:string;title:string;family:string;status:string;version:number;url:string;canRequest:boolean;unavailableReason:string|null};items:Update[];total:number;page:number;pageCount:number};
const labels:Record<State,string>={open:'Awaiting review',in_progress:'In progress',resolved:'Resolved',declined:'Declined'};
type Choice={kind:'create'}|{kind:'decision';id:string;state:Exclude<State,'open'>};

export function UpdateRequests({initial,mode}:{initial:PublicationUpdates;mode:'author'|'admin'}){
 const [data,setData]=useState(initial),[choice,setChoice]=useState<Choice|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const trigger=useRef<HTMLElement|null>(null),result=useRef<HTMLParagraphElement>(null),heading=useRef<HTMLHeadingElement>(null);
 const endpoint=`/${mode==='admin'?'admin':'me'}/publications/${data.publication.id}/updates`;
 useEffect(()=>{if(notice||error)result.current?.focus();},[notice,error]);
 async function reload(page=data.page){const next=await accountApi<PublicationUpdates>(endpoint+'?page='+page);setData(next);return next;}
 async function changePage(page:number){setBusy(true);setError('');try{await reload(page);requestAnimationFrame(()=>heading.current?.focus());}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 const open=(event:React.MouseEvent<HTMLButtonElement>,value:Choice)=>{trigger.current=event.currentTarget;setChoice(value);setNotice('');setError('');};
 return <section className="workspace-panel publication-updates" id="update-requests" aria-busy={busy}>
  <div className="update-section-heading"><div><h2 ref={heading} tabIndex={-1}>Update requests</h2><p>{mode==='author'?'Ask the editorial team to change published content. Your request and attachment remain private.':'Review author requests here. Edit and publish approved changes before resolving a request.'}</p></div>{mode==='author'&&data.publication.canRequest&&<button className="btn btn-outline" onClick={e=>open(e,{kind:'create'})}>Request update</button>}</div>
  {(notice||error)&&<p ref={result} role={error?'alert':'status'} tabIndex={-1} className={error?'auth-error':'editorial-success'}>{error||notice}</p>}
  {error&&<button className="btn btn-outline" disabled={busy} onClick={()=>void changePage(data.page)}>Retry loading requests</button>}
  {mode==='author'&&data.publication.unavailableReason&&<p>{data.publication.unavailableReason}</p>}
  {!data.items.length?<p className="workspace-empty">No update requests yet.</p>:<ol className="publication-update-list" role="list">{data.items.map(item=><li key={item.id}>
    <div className="update-request-heading"><h3>{mode==='admin'?item.requester:'Your request'}</h3><span className={'workspace-badge update-state-'+item.state}>{labels[item.state]}</span></div>
    <p className="update-request-date">Requested {workspaceDate(item.createdAt)}</p>
    <h4>What to change</h4><p className="preserve-lines">{item.changes}</p><h4>Reason</h4><p className="preserve-lines">{item.reason}</p>
    {item.attachmentId&&<div className="update-attachment"><h4>Supporting attachment</h4><PrivateFileList ids={[item.attachmentId]}/></div>}
    {!!item.events.length&&<div className="update-responses"><h4>Editorial responses</h4><ol className="workspace-activity" role="list">{item.events.map(event=><li key={event.id}><strong>{labels[event.state]}</strong><small>{workspaceDate(event.createdAt)}</small><p className="preserve-lines">{event.message}</p></li>)}</ol></div>}
    {item.canManage&&<div className="update-request-actions">{!item.canResolve&&<p>Publish a change to the live item before marking this request resolved.</p>}<div className="btn-row">{item.state==='open'&&<button className="btn btn-outline" onClick={e=>open(e,{kind:'decision',id:item.id,state:'in_progress'})}>Start review</button>}<button className="btn btn-outline" onClick={e=>open(e,{kind:'decision',id:item.id,state:'declined'})}>Decline request</button><button className="btn btn-primary" disabled={!item.canResolve} onClick={e=>open(e,{kind:'decision',id:item.id,state:'resolved'})}>Mark resolved</button></div></div>}
  </li>)}</ol>}
  {data.pageCount>1&&<nav className="workspace-pagination" aria-label="Update request pages"><button className="btn btn-outline" disabled={busy||data.page<=1} onClick={()=>void changePage(data.page-1)}>Previous</button><span>Page {data.page} of {data.pageCount}</span><button className="btn btn-outline" disabled={busy||data.page>=data.pageCount} onClick={()=>void changePage(data.page+1)}>Next</button></nav>}
  {choice&&<UpdateForm choice={choice} data={data} endpoint={endpoint} trigger={trigger.current} onClose={()=>setChoice(null)} reload={reload} onSaved={async()=>{setChoice(null);setNotice(choice.kind==='create'?'Your request was sent to the editorial team.':'Your response was recorded and the author has been notified.');try{await reload(choice.kind==='create'?1:data.page);}catch(e){setError('The request was saved, but the list could not be refreshed. Retry loading requests.');}}}/>}
 </section>;
}

function UpdateForm({choice,data,endpoint,trigger,onClose,onSaved,reload}:{choice:Choice;data:PublicationUpdates;endpoint:string;trigger:HTMLElement|null;onClose:()=>void;onSaved:()=>Promise<void>;reload:(page?:number)=>Promise<PublicationUpdates>}){
 const [changes,setChanges]=useState(''),[reason,setReason]=useState(''),[attachmentId,setAttachment]=useState<string|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[uploading,setUploading]=useState(false),[error,setError]=useState(''),[stale,setStale]=useState(false),[uncertain,setUncertain]=useState(false),[discard,setDiscard]=useState(false),[information,setInformation]=useState('');
 const payload=useRef<Record<string,unknown>|null>(null),alert=useRef<HTMLParagraphElement>(null),done=useRef(false),requestId=useRef<string|null>(null),keep=useRef<HTMLButtonElement>(null),form=useRef<HTMLFormElement>(null),wasDiscarding=useRef(false),resume=useRef<(()=>void)|null>(null),guard=useRef(false);
 const item=choice.kind==='decision'?data.items.find(x=>x.id===choice.id):null;
 const canSend=choice.kind==='create'?data.publication.canRequest:!!item?.canManage&&(choice.state!=='resolved'||item.canResolve);
 const dirty=!!(changes||reason||attachmentId||message),disabled=busy||uncertain;guard.current=dirty||busy||uploading;
 useEffect(()=>{const stop=guardHistory({dirty:()=>!done.current&&guard.current,ask:next=>{resume.current=next;setDiscard(true);}});const warn=(event:BeforeUnloadEvent)=>{if(!done.current&&guard.current){event.preventDefault();event.returnValue='';}};window.addEventListener('beforeunload',warn);return()=>{stop();window.removeEventListener('beforeunload',warn);};},[]);
 useEffect(()=>{if(error||information)alert.current?.focus();},[error,information]);
 useEffect(()=>{if(discard){wasDiscarding.current=true;keep.current?.focus();}else if(wasDiscarding.current){wasDiscarding.current=false;form.current?.querySelector<HTMLElement>('[data-dialog-initial-focus]')?.focus();}},[discard]);
 const close=()=>{if(busy||uploading)return;if(discard){resume.current=null;setDiscard(false);return;}if(dirty)setDiscard(true);else onClose();};
 async function refresh(){setBusy(true);setError('');try{const next=await reload();const id=payload.current?.requestId as string|undefined;const prior=id?next.items.find(x=>x.id===id):undefined;const received=choice.kind==='create'?!!prior:!!prior?.events.some(e=>e.id===payload.current?.actionId);if(received){done.current=true;await onSaved();return;}payload.current=null;setStale(false);setUncertain(false);setInformation('Current record loaded. Your entered text is retained. Review it before sending.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function submit(event:React.FormEvent){event.preventDefault();if(!canSend||stale||uploading)return;setBusy(true);setError('');setInformation('');try{
  requestId.current??=crypto.randomUUID();
  payload.current??=choice.kind==='create'?{requestId:requestId.current,version:data.publication.version,changes,reason,attachmentId}:{requestId:choice.id,actionId:requestId.current,version:item!.version,state:choice.state,message};
  await accountApi(endpoint,'POST',payload.current);done.current=true;await onSaved();
 }catch(e){const failure=e as AccountError;setError(failure.message);if(failure.code==='conflict'){setStale(true);setUncertain(false);}else if(['network','request_failed','server_error'].includes(failure.code)){setUncertain(true);}else{payload.current=null;setUncertain(false);}}finally{setBusy(false);}}
 const title=choice.kind==='create'?'Request an update':choice.state==='resolved'?'Resolve this request':choice.state==='declined'?'Decline this request':'Start reviewing this request';
 return <WorkspaceDialog title={discard?'Discard this draft?':title} trigger={trigger} onClose={close} restoreFocus={()=>!done.current}>
  {discard?<><div className="workspace-modal-body"><p>Your unsent text will be discarded. Uploaded files that are not attached to a request are removed after seven days.</p>{uncertain&&<p>A previous submission may have been saved. Check the request list before sending another request.</p>}</div><footer className="workspace-modal-actions"><div className="btn-row"><button ref={keep} className="btn btn-outline" data-dialog-initial-focus disabled={busy||uploading} onClick={()=>{resume.current=null;setDiscard(false);}}>Keep editing</button><button className="btn btn-danger" disabled={busy||uploading} onClick={()=>{done.current=true;const next=resume.current;onClose();requestAnimationFrame(()=>next?.());}}>Discard draft</button></div></footer></>:<form ref={form} className="workspace-modal-form" method="post" onSubmit={submit}>
   <div className="workspace-modal-body auth-form">
    {choice.kind==='create'?<><p>The editorial team reviews requests before changing the live publication. Your original text and supporting attachment remain in the private editorial record.</p><label>What should change?<textarea data-dialog-initial-focus required minLength={10} maxLength={5000} rows={5} value={changes} disabled={disabled} onChange={e=>setChanges(e.target.value)}/><small>10–5,000 characters. Identify the passage and the change you propose.</small></label><label>Reason for the change<textarea required minLength={10} maxLength={2000} rows={3} value={reason} disabled={disabled} onChange={e=>setReason(e.target.value)}/><small>10–2,000 characters. Explain the correction or provide a source.</small></label><fieldset className="update-file-fieldset" disabled={disabled}><PrivateFileField purpose="publication_update" disabled={disabled} value={attachmentId} onChange={setAttachment} uploadPath={endpoint+'/files'} onUploading={setUploading}/></fieldset></>:<><p>{choice.state==='resolved'?'Confirm that the published changes address the author’s request. Your response will be sent to the author.':choice.state==='declined'?'Explain why the requested change will not be made. Your response will be sent to the author.':'Let the author know that the editorial team is reviewing their request.'}</p><label>Response to the author<textarea data-dialog-initial-focus required minLength={10} maxLength={3000} rows={6} value={message} disabled={disabled} onChange={e=>setMessage(e.target.value)}/><small>10–3,000 characters. This response becomes part of the editorial record.</small></label></>}
    {(error||information)&&<p className={error?'auth-error':'editorial-success'} role={error?'alert':'status'} tabIndex={-1} ref={alert}>{error||information}</p>}
    {!canSend&&<p role="status">The current record no longer allows this action. Close this form to review its status.</p>}
    {uncertain&&<p>Your text is retained. Retry safely using the same request, or check whether it was saved.</p>}
    {(stale||uncertain)&&<button className="btn btn-outline" type="button" disabled={busy} onClick={()=>void refresh()}>{uncertain?'Check request status':'Reload current record'}</button>}
   </div><footer className="workspace-modal-actions"><div className="btn-row"><button className="btn btn-outline" data-dialog-cancel type="button" disabled={busy||uploading} onClick={close}>Cancel</button><button className={'btn '+(choice.kind==='decision'&&choice.state==='declined'?'btn-danger':'btn-primary')} disabled={busy||uploading||stale||!canSend}>{busy?'Saving…':uploading?'Uploading…':uncertain?'Retry safely':choice.kind==='create'?'Send request':choice.state==='resolved'?'Mark resolved':choice.state==='declined'?'Decline request':'Start review'}</button></div></footer>
  </form>}
 </WorkspaceDialog>;
}
