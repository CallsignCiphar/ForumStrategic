'use client';
import {useEffect,useRef,useState} from 'react';
import {accountApi} from '@/lib/auth-client';
import type {Submission} from '@/lib/submissions';
import {VersionHistory} from './VersionHistory';
/** Load authoritative snapshots only when the author opens history; unsaved work cannot be restored over. */
export function EditorVersionHistory({id,revision,version,dirty,busy}:{id:string;revision:number;version:number;dirty:boolean;busy:boolean}){
 const [open,setOpen]=useState(false),[record,setRecord]=useState<Submission|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState(''),[retry,setRetry]=useState(0);const feedback=useRef<HTMLParagraphElement>(null),summary=useRef<HTMLElement>(null),recover=useRef(false);
 useEffect(()=>{if(error)feedback.current?.focus();},[error]);
 useEffect(()=>{if(!open)return;const request=new AbortController();setLoading(true);setError('');setRecord(null);void accountApi<{submission:Submission}>('/submissions/'+id,'GET',undefined,request.signal).then(value=>{if(!request.signal.aborted){setRecord(value.submission);if(recover.current){recover.current=false;requestAnimationFrame(()=>summary.current?.focus({preventScroll:true}));}}}).catch(error=>{if(!request.signal.aborted)setError((error as Error).message);}).finally(()=>{if(!request.signal.aborted)setLoading(false);});return()=>request.abort();},[open,id,revision,retry]);
 const current=record?.editRevision===revision;
 return <details className="workspace-panel editor-version-history" onToggle={event=>setOpen(event.currentTarget.open)}><summary ref={summary}>Version history · Version {version}</summary>{open&&<div className="editor-history-body">{loading?<p role="status">Loading saved versions…</p>:error?<><p ref={feedback} tabIndex={-1} className="auth-error" role="alert">{error}</p><button type="button" className="btn btn-outline" onClick={()=>{recover.current=true;setRetry(value=>value+1);}}>Try again</button></>:record&&<>{dirty&&<p className="editor-help">Save your changes before restoring a version. You can still read the saved snapshots.</p>}{!current&&<p className="editor-help">The saved manuscript has changed. Reload the editor before restoring a version.</p>}<VersionHistory embedded id={id} revision={record.editRevision} currentVersion={record.currentVersion} versions={record.versions} canRestore={!dirty&&!busy&&current&&!record.published&&['draft','revisions_requested','returned_formatting','minor_edits'].includes(record.status)}/></>}</div>}</details>;
}
