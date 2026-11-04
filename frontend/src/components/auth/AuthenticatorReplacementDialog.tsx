"use client";
import {useEffect,useId,useRef,useState} from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import {accountApi,AccountError} from '@/lib/auth-client';
import {replacementSetup,replacementRecovery,type ReplacementRecovery} from '@/lib/authenticator-replacement';
import {WorkspaceDialog} from '@/components/workspace/WorkspaceDialog';
import {SettingsLeaveGuard} from '@/components/workspace/SettingsLeaveGuard';
import {useMediaDiscard} from '@/components/workspace/MediaDiscardPrompt';
import {PasswordField} from './PasswordField';
import {OtpCode} from './OtpCode';

type Pending={secret:string;qr:string;expiresAt:string;remainingMs:number};
/** Pending key/token live only in this transient component; the active factor stays on. */
export function AuthenticatorReplacementDialog({trigger,onClose,onReload,onReplaced}:{trigger:HTMLElement|null;onClose:()=>void;onReload:()=>void;onReplaced:(result:ReplacementRecovery)=>void}){
 const [setup,setSetup]=useState<Pending|null>(null),[expired,setExpired]=useState(false),[unconfirmed,setUnconfirmed]=useState(false),[code,setCode]=useState(''),[dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const token=useRef<string|null>(null),submitting=useRef(false),completed=useRef(false),feedback=useRef<HTMLParagraphElement>(null),setupHeading=useRef<HTMLHeadingElement>(null),id=useId();
 const leave=useMediaDiscard(dirty||!!setup,busy,{title:'Discard authenticator setup?',description:unconfirmed?'The confirmation response was not received. Reload your account to check which authenticator is active.':'The pending setup will be closed. Your current authenticator and recovery codes will keep working.'});
 useEffect(()=>{if(error)feedback.current?.focus();},[error]);
 useEffect(()=>{if(setup)setupHeading.current?.focus();},[setup]);
 useEffect(()=>()=>{const pending=token.current;token.current=null;if(pending)void accountApi('/auth/mfa/replacement','DELETE',{token:pending}).catch(()=>{});},[]);
 useEffect(()=>{if(!setup||unconfirmed)return;const timer=setTimeout(()=>{setSetup(null);setCode('');setDirty(false);setExpired(true);setError('This setup expired. Your current authenticator still works. Start again with a fresh code.');},Math.max(0,setup.remainingMs));return()=>clearTimeout(timer);},[setup,unconfirmed]);
 function cancel(){if(submitting.current)return;const pending=token.current;token.current=null;setSetup(null);setCode('');if(pending)void accountApi('/auth/mfa/replacement','DELETE',{token:pending}).catch(()=>{});onClose();}
 const close=()=>{if(!submitting.current)leave.attempt(cancel);};
 const hint=setup?'Enter the code from the new app you just added.':'Use a fresh code from your current app. If you just signed in, wait for the next code. Recovery codes cannot authorise this change.';
 return <><SettingsLeaveGuard dirty={dirty||!!setup||busy}/><WorkspaceDialog title="Replace authenticator" trigger={trigger} restoreFocus={()=>!completed.current} onClose={close} className="confirmation-dialog auth-otp-dialog account-authenticator-dialog">
  <form method="post" className="workspace-modal-form" aria-busy={busy||undefined} onChange={()=>setDirty(true)} onSubmit={async event=>{
   event.preventDefault();if(submitting.current||expired||unconfirmed||!/^\d{6}$/.test(code))return;const form=event.currentTarget,values=new FormData(form);submitting.current=true;setBusy(true);setError('');
   try{
    if(!setup){
     const started=performance.now(),response=await accountApi<unknown>('/auth/mfa/replacement','POST',{password:values.get('password'),code}),result=replacementSetup(response,performance.now()-started);
     token.current=result.token;form.reset();setCode('');
     try{const qr=await QRCode.toDataURL(result.uri,{width:440,margin:2});setSetup({secret:result.secret,qr,expiresAt:result.expiresAt,remainingMs:replacementSetup(response,performance.now()-started).remainingMs});setDirty(false);}catch{const pending=token.current;token.current=null;if(pending)void accountApi('/auth/mfa/replacement','DELETE',{token:pending}).catch(()=>{});throw new Error('The setup could not be displayed. Your current authenticator still works. Try again with a fresh code.');}
    }else{
     const result=replacementRecovery(await accountApi<unknown>('/auth/mfa/replacement/confirm','POST',{token:token.current,code}));
     completed.current=true;token.current=null;setSetup(null);setCode('');setDirty(false);onReplaced(result);onClose();
    }
   }catch(cause){if(setup&&(!(cause instanceof AccountError)||['network','server_error','request_failed','mfa_setup_required'].includes(cause.code))){setUnconfirmed(true);setCode('');setError('The confirmation response could not be verified. Keep your new authenticator and reload your account to check its current security state before trying again.');}else setError(cause instanceof Error?cause.message:'The setup could not be completed. Please try again.');}
   finally{submitting.current=false;setBusy(false);}
  }}>
   <div className="workspace-modal-body auth-form">
    <p>Your current authenticator stays active until you confirm a code from the replacement. Confirmation signs out your other sessions, revokes trusted devices and replaces recovery codes.</p>
    {error&&<p id={id+'-error'} ref={feedback} tabIndex={-1} className="auth-error" role="alert">{error}</p>}
    {expired?<button type="button" className="btn btn-outline" onClick={()=>{const pending=token.current;token.current=null;if(pending)void accountApi('/auth/mfa/replacement','DELETE',{token:pending}).catch(()=>{});setExpired(false);setError('');setCode('');}}>Start again</button>:<fieldset className="account-authenticator-fields" disabled={busy||unconfirmed}>
     {setup?<>
      <h3 ref={setupHeading} tabIndex={-1}>Add the replacement app</h3>
      <img className="account-authenticator-qr" src={setup.qr} width={220} height={220} alt="Replacement authenticator setup QR code"/>
      <p>Scan this code with your new authenticator app. Keep the setup key private. This setup expires at <time dateTime={setup.expiresAt}>{new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false,timeZone:'Asia/Karachi'}).format(new Date(setup.expiresAt))} PKT</time>.</p>
      <details className="account-authenticator-key"><summary>Enter the setup key manually</summary><code>{setup.secret}</code></details>
     </>:<PasswordField label="Current password"/>}
     <div className="auth-otp-group"><OtpCode key={setup?'new':'current'} autoFocus={false} value={code} onChange={value=>{setCode(value);setDirty(true);setError('');}} disabled={busy||unconfirmed} invalid={!!error} describedBy={id+'-hint'+(error?' '+id+'-error':'')} label={setup?'New authenticator code':'Current authenticator code'}/><p id={id+'-hint'} className="editor-help">{hint}</p></div>
    </fieldset>}
    {!setup&&!expired&&<p className="editor-help">If you no longer have your current app, <Link className="text-link" href="/contact?reason=Account#message">contact PSF</Link> for a reviewed reset.</p>}
   </div>
   <footer className="workspace-modal-actions">
    <button type="button" className="btn btn-outline" data-dialog-cancel disabled={busy} onClick={close}>Cancel</button>
    {unconfirmed?<button type="button" className="btn btn-primary" onClick={()=>{completed.current=true;cancel();onReload();}}>Reload account</button>:!expired&&<button className="btn btn-primary" disabled={busy||!/^\d{6}$/.test(code)}>{busy?'Verifying…':setup?'Confirm new authenticator':'Prepare replacement'}</button>}
   </footer>
  </form>
 </WorkspaceDialog>{leave.prompt}</>;
}
