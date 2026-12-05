"use client";

import {useEffect,useRef,useState} from "react";
import {accountApi} from "@/lib/auth-client";
import {OtpCode} from "@/components/auth/OtpCode";
import {PasswordField} from "@/components/auth/PasswordField";
import {WorkspaceDialog} from "./WorkspaceDialog";

type ResetReview={token:string;canSendPasswordReset:boolean;mailConfigured:boolean};

export function UserPasswordReset({id,email}:{id:string;email:string}){
 const [open,setOpen]=useState(false),[message,setMessage]=useState("");
 const trigger=useRef<HTMLButtonElement>(null);
 return <section className="workspace-panel user-record-section">
  <h2>Password recovery</h2>
  <p>Send a single-use reset link to the account’s verified email.</p>
  <button type="button" ref={trigger} className="btn btn-outline" onClick={()=>{setMessage("");setOpen(true);}}>Send password reset</button>
  {message&&<p className="auth-success mt-3" role="status">{message}</p>}
  {open&&<PasswordResetDialog id={id} email={email} trigger={trigger.current} onClose={()=>setOpen(false)} onSent={()=>{
   setOpen(false);
   setMessage("Password reset email queued.");
  }}/>}
 </section>;
}

export function PasswordResetDialog({id,email,trigger,onClose,onSent}:{id:string;email:string;trigger:HTMLElement|null;onClose:()=>void;onSent:()=>void}){
 const [review,setReview]=useState<ResetReview|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[code,setCode]=useState("");
 const alert=useRef<HTMLParagraphElement>(null),submitting=useRef(false);
 useEffect(()=>{
  const controller=new AbortController();
  void accountApi<ResetReview>("/admin/users/"+id+"/mfa-reset","GET",undefined,controller.signal)
   .then(setReview).catch((cause:Error)=>{if(!controller.signal.aborted)setError(cause.message);});
  return ()=>controller.abort();
 },[id]);
 useEffect(()=>{if(error)alert.current?.focus();},[error]);
 const available=review?.canSendPasswordReset&&review.mailConfigured;
 return <WorkspaceDialog title="Send password reset" trigger={trigger} onClose={()=>{if(!submitting.current)onClose();}} className="confirmation-dialog auth-otp-dialog">
  <form method="post" className="workspace-modal-form" onSubmit={async event=>{
   event.preventDefault();
   if(!review||!available||submitting.current)return;
   const fields=new FormData(event.currentTarget);
   submitting.current=true;
   setBusy(true);
   setError("");
   try{
    await accountApi("/admin/users/"+id+"/password-reset","POST",{token:review.token,email:fields.get("email"),reason:fields.get("reason"),password:fields.get("password"),code});
    onSent();
   }catch(cause){setError((cause as Error).message);setCode("");}
   finally{submitting.current=false;setBusy(false);}
  }}>
   <div className="workspace-modal-body auth-form">
    {error&&<p ref={alert} className="auth-error" role="alert" tabIndex={-1}>{error}</p>}
    {!review&&!error&&<p role="status">Checking account security…</p>}
    {review&&!available&&<p>{!review.canSendPasswordReset?"Only active accounts with a verified email and an existing password can receive a reset.":"Email delivery is currently unavailable."}</p>}
    {available&&<fieldset className="user-reset-fields" disabled={busy}>
     <p>A one-hour link will go to {email}. The password changes when the account holder uses the link.</p>
     <label>Confirm account email<input name="email" type="email" autoComplete="off" required/></label>
     <label>Reason<textarea name="reason" rows={3} minLength={5} maxLength={1000} required/><small>Use at least 5 characters. Keep account secrets out of the reason.</small></label>
     <PasswordField label="Your password"/>
     <OtpCode value={code} onChange={setCode} label="Your authenticator code" disabled={busy} autoFocus={false}/>
    </fieldset>}
   </div>
   <footer className="workspace-modal-actions">
    <button type="button" className="btn btn-outline" disabled={busy} onClick={onClose}>Cancel</button>
    <button className="btn btn-primary" disabled={!available||busy||!/^\d{6}$/.test(code)}>{busy?"Sending…":"Send reset email"}</button>
   </footer>
  </form>
 </WorkspaceDialog>;
}
