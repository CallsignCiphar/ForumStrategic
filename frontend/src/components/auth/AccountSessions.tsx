'use client';
import {useEffect,useRef,useState} from 'react';
import {accountApi} from '@/lib/auth-client';
import {WorkspaceDialog} from '@/components/workspace/WorkspaceDialog';
import {workspaceDate} from '@/lib/workspace';
import {LogOut,MonitorSmartphone} from 'lucide-react';
import {Card} from '@/components/workspace/WorkspaceKit';
export type AccountSession={id:string;current:boolean;createdAt:string;lastSeenAt:string;ip:string|null;browser:string;os:string;device:string;country:string|null;region:string|null;city:string|null};
export function AccountSessions({sessions,onChanged}:{sessions:AccountSession[];onChanged:()=>Promise<void>}){
 const [selected,setSelected]=useState<AccountSession|'all'|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),trigger=useRef<HTMLElement|null>(null),done=useRef(false),feedback=useRef<HTMLParagraphElement>(null),alert=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{if(error)alert.current?.focus();if(message)feedback.current?.focus();},[error,message]);
 const title=selected==='all'?'Sign out of all other sessions?':'Sign out this device?';
 const others=sessions.filter(s=>!s.current).length;
 const open=(value:AccountSession|'all',element:HTMLElement)=>{trigger.current=element;done.current=false;setError('');setSelected(value);};
 return <><Card title="Active sessions" action={others?<button type="button" className="min-h-10 -mt-2 text-[14px] font-semibold text-danger-700 inline-flex items-center gap-1.5" disabled={busy} onClick={e=>open('all',e.currentTarget)}><LogOut className="size-4" aria-hidden/><span className="hidden sm:inline">Sign out all other sessions</span><span className="sm:hidden">Sign out others</span></button>:undefined}>
  {message&&<p ref={feedback} tabIndex={-1} className="auth-success" role="status">{message}</p>}
  <ul className="m-0 list-none p-0 divide-y divide-line" role="list">{sessions.map(s=>{const place=[s.city,s.region,s.country?safeCountry(s.country):null].filter(Boolean).join(', ')||s.ip||'Location unavailable';return <li key={s.id} className="flex items-center gap-3.5 py-3.5">
   <span className="size-10 rounded-xl bg-canvas grid place-items-center text-ink-600 shrink-0"><MonitorSmartphone className="size-5" aria-hidden/></span>
   <div className="flex-1 min-w-0"><p className="!m-0 !font-semibold !text-[14.5px] !leading-6 !text-ink-900">{s.browser==='Unknown'?'Browser':s.browser} on {s.os==='Unknown'?'unknown operating system':s.os}{s.current&&<span className="ml-2 h-6 px-2 rounded-full bg-mint-100 text-brand-800 text-[11.5px] font-semibold inline-grid place-items-center align-middle">This device</span>}</p><p className="!m-0 !text-[13px] !leading-5 !text-ink-500 wrap-anywhere">{place} · {s.current?'Active now':workspaceDate(s.lastSeenAt)}</p></div>
   {!s.current&&<button type="button" className="min-h-10 shrink-0 px-3.5 rounded-full ring-1 ring-line text-[13px] font-semibold hover:bg-canvas" disabled={busy} onClick={e=>open(s,e.currentTarget)}>Sign out<span className="sr-only"> {s.browser} on {s.os}</span></button>}
  </li>;})}</ul>
 </Card>{selected&&<WorkspaceDialog title={title} trigger={trigger.current} restoreFocus={()=>!done.current} onClose={()=>{if(!busy)setSelected(null);}}><div className="workspace-modal-body account-withdraw-body"><p>{selected==='all'?'Every other signed-in device will need to sign in again.':`${selected.browser} on ${selected.os} will need to sign in again.`} Your current device will stay signed in.</p>{error&&<p ref={alert} tabIndex={-1} className="auth-error" role="alert">{error}</p>}</div><footer className="workspace-modal-actions"><div className="btn-row"><button data-dialog-cancel className="btn btn-outline" disabled={busy} onClick={()=>setSelected(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={async()=>{setBusy(true);setError('');try{await accountApi('/auth/sessions','POST',selected==='all'?{all:true}:{id:selected.id});await onChanged();done.current=true;setSelected(null);setMessage(selected==='all'?'All other devices signed out.':'Device signed out.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>{busy?'Signing out…':'Sign out'}</button></div></footer></WorkspaceDialog>}</>;
}
function safeCountry(code:string){try{return new Intl.DisplayNames(['en'],{type:'region'}).of(code)||code;}catch{return code;}}
