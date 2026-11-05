"use client";
import {useEffect,useId,useRef,useState} from 'react';
import {accountApi,AccountError} from '@/lib/auth-client';
import {WorkspaceDialog} from '@/components/workspace/WorkspaceDialog';
import {SettingsLeaveGuard} from '@/components/workspace/SettingsLeaveGuard';
import {useMediaDiscard} from '@/components/workspace/MediaDiscardPrompt';
import {PasswordField} from './PasswordField';

/** Existing password-change endpoint; new values stay in this transient native form. */
export function PasswordChangeDialog({trigger,onClose,onSaved}:{trigger:HTMLElement|null;onClose:()=>void;onSaved:()=>void}){
 const [dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[field,setField]=useState('');
 const feedback=useRef<HTMLParagraphElement>(null),submitting=useRef(false),saved=useRef(false),id=useId();
 const leave=useMediaDiscard(dirty,busy,{title:'Discard password changes?',description:'Closing discards these unsaved fields. Your current password will stay unchanged.'});
 useEffect(()=>{if(error)feedback.current?.focus();},[error]);
 return <><SettingsLeaveGuard dirty={dirty||busy}/><WorkspaceDialog title="Change password" trigger={trigger}
  restoreFocus={()=>!saved.current} className="confirmation-dialog account-password-dialog"
  onClose={()=>{if(!submitting.current)leave.attempt(onClose);}}>
  <form className="workspace-modal-form" method="post" onChange={()=>setDirty(true)} onSubmit={async event=>{
   event.preventDefault();if(submitting.current)return;
   const values=new FormData(event.currentTarget);
   if(values.get('next')!==values.get('confirmPassword')){setField('confirmPassword');setError('The new passwords don’t match.');return;}
   submitting.current=true;setBusy(true);setError('');setField('');
   try{await accountApi('/auth/password','POST',{current:values.get('current'),next:values.get('next')});
    saved.current=true;setDirty(false);onSaved();onClose();
   }catch(cause){setError((cause as Error).message);setField(cause instanceof AccountError?cause.field||'':'');}
   finally{submitting.current=false;setBusy(false);}
  }}>
   <div className="workspace-modal-body auth-form">
    <p>Use a password you have not used elsewhere. Changing it signs out your other sessions and revokes trusted devices.</p>
    {error&&<p id={id} ref={feedback} tabIndex={-1} role="alert" className="auth-error">{error}</p>}
    <fieldset disabled={busy} className="account-password-fields">
     <PasswordField name="current" label="Current password" error={field==='current'?error:undefined}/>
     <PasswordField name="next" label="New password" autoComplete="new-password" hint="At least 10 characters, including a letter and a number." error={field==='next'||field==='password'?error:undefined}/>
     <PasswordField name="confirmPassword" label="Confirm new password" autoComplete="new-password" error={field==='confirmPassword'?error:undefined}/>
    </fieldset>
   </div>
   <footer className="workspace-modal-actions">
    <button type="button" data-dialog-cancel className="btn btn-outline" disabled={busy} onClick={()=>leave.attempt(onClose)}>Cancel</button>
    <button className="btn btn-primary" disabled={busy}>{busy?'Changing password…':'Change password'}</button>
   </footer>
  </form>
 </WorkspaceDialog>{leave.prompt}</>;
}
