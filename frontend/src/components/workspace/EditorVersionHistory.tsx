'use client';
import {useEffect,useRef,useState} from 'react';
import {History} from 'lucide-react';
import {accountApi} from '@/lib/auth-client';
import type {Submission} from '@/lib/submissions';
import {VersionHistory} from './VersionHistory';
import {WorkspaceDialog} from './WorkspaceDialog';
/** Read authoritative saved snapshots on demand; dirty or stale work cannot be restored over. */
export function EditorVersionHistory({id,revision,version,dirty,busy}:{id:string;revision:number;version:number;dirty:boolean;busy:boolean}){
 const [open,setOpen]=useState(false),[record,setRecord]=useState<Submission|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState(''),[retry,setRetry]=useState(0);const feedback=useRef<HTMLParagraphElement>(null),trigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(error)feedback.current?.focus();},[error]);
 useEffect(()=>{if(!open)return;const request=new AbortController();setLoading(true);setError('');setRecord(null);void accountApi<{submission:Submission}>('/submissions/'+id,'GET',undefined,request.signal).then(value=>{if(!request.signal.aborted)setRecord(value.submission);}).catch(error=>{if(!request.signal.aborted)setError(error.message);}).finally(()=>{if(!request.signal.aborted)setLoading(false);});return()=>request.abort();},[open,id,revision,retry]);
 const current=record?.editRevision===revision;
 return <><button ref={trigger} type="button" className="btn btn-ghost editor-versions-trigger" aria-label={'Version history, version '+version} onClick={()=>setOpen(true)}><History size={16} aria-hidden/><span>Versions</span></button>{open&&<WorkspaceDialog trigger={trigger.current} className="editor-version-drawer" title="Version history" onClose={()=>setOpen(false)}><div className="workspace-modal-body"><p className="editor-help">Current version {version}. Restoring an earlier edition creates a new version and retains the history.</p>{loading?<p role="status">Loading saved versions…</p>:error?<><p ref={feedback} tabIndex={-1} className="auth-error" role="alert">{error}</p><button type="button" className="btn btn-outline" onClick={()=>setRetry(value=>value+1)}>Try again</button></>:record&&<>{dirty&&<p className="editor-notice">Save your changes before restoring a version. You can still read the saved snapshots.</p>}{!current&&<p className="editor-notice">The saved manuscript has changed. Reload the editor before restoring a version.</p>}<VersionHistory embedded id={id} revision={record.editRevision} currentVersion={record.currentVersion} versions={record.versions} canRestore={!dirty&&!busy&&current&&!record.published&&['draft','revisions_requested','returned_formatting','minor_edits'].includes(record.status)}/></>}</div><footer className="workspace-modal-actions"><button type="button" data-dialog-initial-focus className="btn btn-outline" onClick={()=>setOpen(false)}>Close version history</button></footer></WorkspaceDialog>}</>;
}
