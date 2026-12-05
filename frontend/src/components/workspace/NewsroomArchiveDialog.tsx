"use client";
import {useState} from 'react';
import {accountApi} from '@/lib/auth-client';
import {WorkspaceDialog} from './WorkspaceDialog';
import type {NewsroomRecord} from './NewsroomEditor';

export function NewsroomArchiveDialog({item,trigger,onClose,onSaved}:{item:NewsroomRecord;trigger:HTMLElement|null;onClose:()=>void;onSaved:()=>void}){
 const [reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const archived=!item.archivedAt,title=archived?'Archive post':'Return to feed';
 return <WorkspaceDialog title={title} trigger={trigger} onClose={()=>{if(!busy)onClose();}}>
  <form method="post" className="workspace-modal-form" onSubmit={async event=>{
   event.preventDefault();
   if(busy||reason.trim().length<5)return;
   setBusy(true);setError('');
   try{
    await accountApi('/admin/newsroom/'+item.id+'/archive','POST',{archived,reason,version:item.version});
    onSaved();
   }catch(cause){setError((cause as Error).message);}
   finally{setBusy(false);}
  }}>
   <div className="workspace-modal-body auth-form">
    <p><strong>{item.headline}</strong></p>
    <p>{archived?'This removes the post from active feeds and Global Watch. Its published link and story stay available.':'This clears its archive status. Any scheduled expiry still applies.'}</p>
    {error&&<p className="auth-error" role="alert">{error}</p>}
    <label>Reason<textarea rows={3} minLength={5} maxLength={1000} required disabled={busy} value={reason} onChange={event=>setReason(event.target.value)}/><small>Enter at least 5 characters.</small></label>
   </div>
   <footer className="workspace-modal-actions"><div className="btn-row">
    <button type="button" className="btn btn-outline" disabled={busy} onClick={onClose}>Cancel</button>
    <button className="btn btn-primary" disabled={busy||reason.trim().length<5}>{busy?'Saving…':title}</button>
   </div></footer>
  </form>
 </WorkspaceDialog>;
}
