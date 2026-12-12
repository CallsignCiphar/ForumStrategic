"use client";
/* The prototype's log entry side panel, on the recorded audit row. Records are read-only. */
import {useState} from 'react';
import Link from 'next/link';
import {Copy} from 'lucide-react';
import {toast} from '@/components/proto/toast';
import {KV,Tag} from '../WorkspaceKit';
import {WorkspaceDialog} from '../WorkspaceDialog';

export type LogDetail={logId:string;action:string;actionLabel:string;time:string;by:string;target:string;targetHref:string|null;ip:string;location:string;device:string;endpoint:string;result:string;before:unknown;after:unknown};

export function LogEntry({entry}:{entry:LogDetail}){
 const [trigger,setTrigger]=useState<HTMLElement|null>(null);
 const change={before:entry.before??null,after:entry.after??null};
 const copy=()=>navigator.clipboard.writeText(JSON.stringify({id:entry.logId,time:entry.time,by:entry.by,action:entry.action,target:entry.target,ip:entry.ip,location:entry.location,device:entry.device,endpoint:entry.endpoint,result:entry.result,...change},null,2)).then(()=>toast('Copied as JSON'),()=>toast('Copy is blocked. Select the text to copy it.'));
 return <>
  <button type="button" title={entry.actionLabel} onClick={e=>setTrigger(e.currentTarget)} className="border-0 bg-transparent p-0 cursor-pointer text-left font-mono text-[12.5px] font-semibold text-brand-800 hover:underline wrap-anywhere">{entry.action}</button>
  {trigger&&<WorkspaceDialog className="side-dialog" title={entry.action} description="Logged automatically" trigger={trigger} onClose={()=>setTrigger(null)}>
   <div className="workspace-modal-body space-y-4">
    <KV items={[['Record',entry.actionLabel+' · '+entry.logId],['Time',entry.time+' PKT'],['By',entry.by],['Target',entry.targetHref?<Link key="t" prefetch={false} href={entry.targetHref} className="font-semibold text-brand-700">{entry.target}</Link>:entry.target],['IP',entry.ip],['Location',entry.location],['Device',entry.device],['Endpoint',entry.endpoint],['Result',entry.result]]}/>
    <div><p className="text-sm font-semibold mb-2">Change</p><pre className="m-0 rounded-2xl bg-brand-950 text-mint-200 p-4 text-[12.5px] overflow-x-auto max-h-80">{entry.before==null&&entry.after==null?'No field changes recorded':JSON.stringify(change,null,2)}</pre></div>
    <button type="button" onClick={()=>void copy()} className="h-10 px-4 rounded-full border-0 ring-1 ring-line bg-white font-semibold text-[14px] inline-flex items-center gap-2 cursor-pointer"><Copy className="size-4" aria-hidden/>Copy JSON</button>
    <div><Tag>Read-only</Tag></div>
   </div>
   <footer className="workspace-modal-actions"><div className="btn-row"><button type="button" data-dialog-cancel className="btn btn-outline" onClick={()=>setTrigger(null)}>Close</button></div></footer>
  </WorkspaceDialog>}
 </>;
}
