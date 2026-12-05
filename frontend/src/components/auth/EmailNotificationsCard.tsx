'use client';
import {useEffect,useState} from 'react';
import {accountApi} from '@/lib/auth-client';
import {Card} from '@/components/workspace/WorkspaceKit';
import {toast} from '@/components/proto/toast';
import type {Preferences} from '@/components/workspace/Notifications';

type Row={key:string;title:string;hint:string};
/** Account-page switches in the supplied design. They save through the same preferences endpoint as the full page. */
export function EmailNotificationsCard({admin,researchEnabled}:{admin:boolean;researchEnabled:boolean}){
 const [data,setData]=useState<Preferences>(),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const load=()=>accountApi<Preferences>('/me/notifications/preferences').then(value=>{setData(value);setError('');}).catch(e=>setError((e as Error).message));
 useEffect(()=>{void load();},[]);
 const rows:Row[]=admin?[
  {key:'editorial',title:'New applications and submissions',hint:'Applications and manuscripts needing a decision'},
  ...(researchEnabled?[{key:'reviews',title:'Overdue reviews',hint:'Invitations and deadlines'}]:[]),
  {key:'featured',title:'Featured slot expiries',hint:''},
  {key:'inbox',title:'Inbox messages',hint:'Only those assigned to you'},
  {key:'globe',title:'Global Watch reviews',hint:'Status entries awaiting review'},
  {key:'campaigns',title:'Ad campaigns',hint:'Starts, approaching end dates and expiry'},
 ]:[
  {key:'submissions',title:'Submission decisions',hint:'Approved, changes requested, rejected and editor comments'},
  ...(researchEnabled?[{key:'reviews',title:'Review invitations and reminders',hint:'Approvers only'}]:[]),
  {key:'coauthors',title:'Co-author invitations',hint:''},
 ];
 if(!admin&&data&&(data.canReadSummary||data.email.readership===true))rows.push({key:'readership',title:'Monthly reads summary',hint:'First Monday of each month'});
 const on=(key:string)=>key==='readership'?data?.email[key]===true:data?.email[key]!==false;
 async function save(change:{email?:Record<string,boolean>;dailyDigest?:boolean}){
  if(!data||busy)return;
  const before=data,next={...data,email:{...data.email,...change.email},dailyDigest:change.dailyDigest??data.dailyDigest};
  setData(next);setBusy(true);setError('');
  try{setData(await accountApi<Preferences>('/me/notifications/preferences','PUT',{version:before.version,email:next.email,dailyDigest:before.canDigest&&next.dailyDigest}));toast('Notification preference saved');}
  catch(e){setData(before);const message=(e as Error).message;if((e as {code?:string}).code==='conflict')await load();setError(message);}
  finally{setBusy(false);}
 }
 const row=(key:string,title:string,hint:string,checked:boolean,change:(value:boolean)=>void)=><li key={key} className="flex items-center justify-between gap-4 py-3.5"><span className="min-w-0"><span className="block font-semibold text-[14.5px]">{title}</span>{hint&&<span className="block text-[13px] text-ink-500">{hint}</span>}</span><input type="checkbox" role="switch" className="proto-switch" aria-label={title} checked={checked} aria-disabled={busy||undefined} onChange={e=>change(e.target.checked)}/></li>;
 return <div id="email" className="scroll-mt-24"><Card title={admin?'Dashboard notifications':'Email notifications'} desc="Security emails are always sent">
  {error&&<p role="alert" className="auth-error">{error} {!data&&<button type="button" className="text-link" onClick={()=>void load()}>Try again</button>}</p>}
  {data?<ul className="m-0 list-none p-0 divide-y divide-line">
   {rows.map(item=>row(item.key,item.title,item.hint,on(item.key),value=>void save({email:{[item.key]:value}})))}
   {data.canDigest&&row('digest','Daily digest','Applications and decisions at 08:00 PKT',data.dailyDigest,value=>void save({dailyDigest:value}))}
  </ul>:!error&&<p role="status" className="text-[13.5px] text-ink-500">Loading preferences…</p>}
 </Card></div>;
}
