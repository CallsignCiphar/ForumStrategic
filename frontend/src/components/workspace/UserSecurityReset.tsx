"use client";
import {useEffect,useId,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {accountApi,AccountError} from "@/lib/auth-client";
import {recoveryReview,recoveryOutcome,type RecoveryReview} from "@/lib/mfa-recovery-review";
import {PasswordField} from '@/components/auth/PasswordField';
import {OtpCode} from '@/components/auth/OtpCode';
import {WorkspaceDialog} from "./WorkspaceDialog";
import {SettingsLeaveGuard} from './SettingsLeaveGuard';
import {useMediaDiscard} from './MediaDiscardPrompt';

export function UserSecurityReset({id,email}:{id:string;email:string}){
 const router=useRouter(),[open,setOpen]=useState(false),[message,setMessage]=useState(''),trigger=useRef<HTMLButtonElement>(null),notice=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{if(message)requestAnimationFrame(()=>notice.current?.focus());},[message]);
 return <section className="workspace-panel user-record-section" id="user-security-reset"><h2>Authenticator recovery</h2><p>Use this when the account holder has lost access to their authenticator and backup codes. Verify their identity through your established recovery process first.</p>{message&&<p ref={notice} role="status" tabIndex={-1} className="auth-success">{message}</p>}<button ref={trigger} className="btn btn-outline" onClick={()=>{setMessage('');setOpen(true);}}>Review two-factor reset</button>{open&&<UserSecurityResetDialog id={id} email={email} trigger={trigger.current} onClose={()=>setOpen(false)} onSaved={()=>{setOpen(false);setMessage('Authenticator reset. All devices were signed out and a security notice was queued. A new authenticator is required before workspace access resumes.');router.refresh();}}/>}</section>;
}
export function UserSecurityResetDialog({id,email,trigger,onClose,onSaved}:{id:string;email:string;trigger:HTMLElement|null;onClose:()=>void;onSaved:()=>void}){
 const [data,setData]=useState<RecoveryReview|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[errorField,setErrorField]=useState(''),[reason,setReason]=useState(''),[confirm,setConfirm]=useState(''),[code,setCode]=useState(''),[dirty,setDirty]=useState(false);
 const form=useRef<HTMLFormElement>(null),retry=useRef(false),done=useRef(false),submitting=useRef(false),loadController=useRef<AbortController|null>(null),alert=useRef<HTMLParagraphElement>(null),fieldId=useId();
 const leave=useMediaDiscard(dirty,busy,{title:'Discard recovery review?',description:'Your unsaved reason and verification fields will be cleared.'});
 function close(){if(!submitting.current)leave.attempt(onClose);}
 async function load(){loadController.current?.abort();const controller=new AbortController();loadController.current=controller;setLoading(true);setData(null);setError('');setErrorField('');try{const current=recoveryReview(await accountApi<unknown>('/admin/users/'+id+'/mfa-reset','GET',undefined,controller.signal));if(!controller.signal.aborted){setData(current);setCode('');if(!current.canReset)setDirty(false);}}catch(cause){if(!controller.signal.aborted)setError((cause as Error).message);}finally{if(!controller.signal.aborted)setLoading(false);}}
 useEffect(()=>{void load();return()=>loadController.current?.abort();},[id]);useEffect(()=>{if(error)alert.current?.focus();},[error]);useEffect(()=>{if(data&&!loading&&retry.current){retry.current=false;requestAnimationFrame(()=>form.current?.querySelector<HTMLButtonElement>('[data-dialog-cancel]')?.focus());}},[data,loading]);
 return <><SettingsLeaveGuard dirty={dirty||busy}/><WorkspaceDialog title="Reset two-factor authentication" trigger={trigger} restoreFocus={()=>!done.current} onClose={close} className="confirmation-dialog auth-otp-dialog user-security-reset-dialog">
  <form method="post" ref={form} className="workspace-modal-form" aria-busy={busy||undefined} onChange={()=>setDirty(true)} onSubmit={async event=>{
   event.preventDefault();if(submitting.current||!data?.canReset||!/^\d{6}$/.test(code))return;const values=new FormData(event.currentTarget);submitting.current=true;setBusy(true);setError('');setErrorField('');
   try{recoveryOutcome(await accountApi<unknown>('/admin/users/'+id+'/mfa-reset','POST',{token:data.token,email:confirm.trim(),reason:reason.trim(),password:values.get('password'),code}));done.current=true;setDirty(false);onSaved();}
   catch(cause){const uncertain=!(cause instanceof AccountError)||['network','server_error','request_failed','unconfirmed'].includes(cause.code);setError(uncertain?'The reset response could not be verified. Reload the security review to check the current account state before trying again.':(cause as Error).message);setErrorField(cause instanceof AccountError?cause.field||'':'');if(uncertain||cause instanceof AccountError&&['conflict','forbidden','unauthorized','mfa_setup_required'].includes(cause.code))setData(null);}
   finally{submitting.current=false;setBusy(false);}
  }}>
   <div className="workspace-modal-body auth-form">
    {loading&&<p role="status">Checking account security…</p>}
    {error&&<p id={fieldId+'-error'} ref={alert} role="alert" tabIndex={-1} className="auth-error">{error}</p>}
    {!data&&!loading&&<button type="button" className="btn btn-outline" onClick={()=>{retry.current=true;void load();}}>Reload security review</button>}
    {data&&(data.canReset?<>
     <p>This will sign out {data.sessions} active {data.sessions===1?'device':'devices'}, invalidate the current authenticator, backup codes and outstanding security links, and require a new authenticator at the next sign-in. The account’s password stays the same.</p>
     <p>A security notice will be {data.mailConfigured?'queued for delivery':'held in the outbox until email delivery is configured'}.</p>
     <fieldset className="user-reset-fields" disabled={busy}>
      <label>Reason for recovery<textarea required minLength={5} maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)} aria-invalid={errorField==='reason'||undefined}/><small>Describe the request and identity check. Keep passwords, codes and identity-document numbers out of this reason.</small></label>
      <label>Type {email} to confirm<input type="email" required value={confirm} autoComplete="off" onChange={e=>setConfirm(e.target.value)} aria-invalid={errorField==='email'||undefined}/></label>
      <div className="user-reset-proof"><h3>Verify your account</h3><p id={fieldId+'-help'}>Use your own password and a fresh code from your authenticator. If you just signed in, wait for the next code. A fresh code is required even on a trusted device.</p>
       <PasswordField label="Your password" error={errorField==='password'?error:undefined} onChange={()=>{setError('');setErrorField('');}}/>
       <div className="auth-otp-group"><OtpCode value={code} autoFocus={false} onChange={value=>{setCode(value);setDirty(true);setError('');setErrorField('');}} label="Your authenticator code" disabled={busy} invalid={errorField==='code'} describedBy={fieldId+'-help'+(errorField==='code'?' '+fieldId+'-error':'')}/></div>
      </div>
     </fieldset>
    </>:<p>{data.resetRequired?'This account is already waiting for a new authenticator.':data.enabled?'This account is not active. Restore its access before reviewing a reset.':'Two-factor authentication is not enabled for this account.'}</p>)}
   </div>
   <footer className="workspace-modal-actions">
    <button data-dialog-cancel type="button" className="btn btn-outline" disabled={busy} onClick={close}>Cancel</button>
    <button className="btn btn-primary" disabled={busy||loading||!data?.canReset||confirm.trim().toLowerCase()!==email.toLowerCase()||reason.trim().length<5||!/^\d{6}$/.test(code)}>{busy?'Resetting…':'Reset authenticator'}</button>
   </footer>
  </form>
 </WorkspaceDialog>{leave.prompt}</>;
}
