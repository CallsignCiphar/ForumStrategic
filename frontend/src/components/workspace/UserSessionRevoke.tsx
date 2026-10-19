'use client';
import {useEffect,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {accountApi} from '@/lib/auth-client';
import {WorkspaceDialog} from './WorkspaceDialog';
export function UserSessionRevoke({userId,sessionId,label}:{userId:string;sessionId:string;label:string}){
 const router=useRouter(),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),completed=useRef(false),trigger=useRef<HTMLButtonElement>(null),alert=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{if(error)alert.current?.focus();},[error]);
 return <><button ref={trigger} className="btn btn-outline" onClick={()=>{completed.current=false;setError('');setOpen(true);}} aria-label={'End session: '+label}>End session</button>{message&&<p role="status">{message}</p>}{open&&<WorkspaceDialog title="End this session?" trigger={trigger.current} restoreFocus={()=>!completed.current} onClose={()=>{if(!busy)setOpen(false);}}><div className="workspace-modal-body"><p>{label} will need to sign in again. Other sessions stay signed in.</p>{error&&<p ref={alert} tabIndex={-1} className="auth-error" role="alert">{error}</p>}</div><footer className="workspace-modal-actions"><div className="btn-row"><button data-dialog-cancel className="btn btn-outline" disabled={busy} onClick={()=>setOpen(false)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={async()=>{setBusy(true);setError('');try{await accountApi('/admin/users/'+userId+'/sessions','POST',{sessionId});completed.current=true;setMessage('Session ended.');setOpen(false);router.refresh();requestAnimationFrame(()=>document.getElementById("user-security-heading")?.focus());}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>{busy?'Ending session…':'End session'}</button></div></footer></WorkspaceDialog>}</>;
}
