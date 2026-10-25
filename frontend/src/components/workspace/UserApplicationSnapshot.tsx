'use client';
import {useEffect,useState,useRef} from 'react';
import {accountApi} from '@/lib/auth-client';
import {workspaceDate,STATUS_LABEL} from '@/lib/workspace';
import {ApplicationFields} from './ApplicationFields';
import {PrivateFileList} from './PrivateFileField';
import {IdentityDocumentViewer} from './IdentityDocumentViewer';
type Snapshot={profileLabels?:{expertise:string[]};item:{profile:Record<string,unknown>;details:Record<string,unknown>;attempt:number;track:string};history:{id:number;at:string;actorName:string|null;action:string;note:string|null;attempt:number|null}[]};
export function UserApplicationSnapshot({id}:{id:string}){
 const [open,setOpen]=useState(false);
 return <details className="user-application-snapshot" onToggle={e=>setOpen(e.currentTarget.open)}><summary>Application and decision history</summary>{open&&<SnapshotContent id={id}/>}</details>;
}
function SnapshotContent({id}:{id:string}){
 const [data,setData]=useState<Snapshot|null>(null),[error,setError]=useState(''),[retry,setRetry]=useState(0),alert=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{const c=new AbortController();setData(null);setError('');accountApi<Snapshot>('/admin/contributor-applications/'+id,'GET',undefined,c.signal).then(setData).catch(e=>{if(!c.signal.aborted)setError(e.message);});return()=>c.abort();},[id,retry]);
 useEffect(()=>{if(error)alert.current?.focus();},[error]);
 if(error)return <div><p ref={alert} tabIndex={-1} role="alert" className="auth-error">{error}</p><button className="btn btn-outline" onClick={()=>setRetry(v=>v+1)}>Retry application</button></div>;
 if(!data)return <p role="status">Loading the saved application…</p>;
 return <div className="user-application-body"><section><h3>Step 1 · Professional profile</h3><ApplicationFields data={{...data.item.profile,...data.profileLabels}}/></section><section><h3>Step 2 · Application details</h3><ApplicationFields data={data.item.details}/></section>{data.item.track==='research'&&<section><h3>Identity document</h3>{typeof data.item.details.idFileId==='string'?<IdentityDocumentViewer id={data.item.details.idFileId}/>:<p>{data.item.details.idDocumentRemovedAt?'Removed under the retention policy.':'Not supplied.'}</p>}</section>}{data.item.track==='article'&&<section><h3>Writing sample</h3>{typeof data.item.details.writingSampleFileId==='string'?<PrivateFileList ids={[data.item.details.writingSampleFileId]}/>:<p>Not supplied.</p>}</section>}<section><h3>History · {data.item.attempt} attempt{data.item.attempt===1?'':'s'}</h3>{data.history.length?<ol className="workspace-user-activity">{data.history.map(h=><li key={h.id}><strong>{STATUS_LABEL[h.action]||h.action.replaceAll('_',' ')}{h.attempt?' · Attempt '+h.attempt:''}</strong><small>{workspaceDate(h.at)}{h.actorName?' · '+h.actorName:''}</small>{h.note&&<p>{h.note}</p>}</li>)}</ol>:<p>No recorded history.</p>}</section></div>;
}
