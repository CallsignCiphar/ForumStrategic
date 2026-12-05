"use client";
import {useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import type {Topic} from "@psf/contracts";
import {accountApi} from "@/lib/auth-client";
import {WorkspaceDialog} from "./WorkspaceDialog";
import {toast} from '@/components/proto/toast';
import {ProfileFields,profileFields,type ProfileData,type ProfilePhoto} from "./ProfileFields";
import {firstInvalidProfileField,focusProfileIssue,profileSaveIssue,type ProfileIssue} from './profile-form-errors';
import {useMediaDiscard} from './MediaDiscardPrompt';
import {SettingsLeaveGuard} from './SettingsLeaveGuard';
import {ProfilePhotoField} from './ProfilePhotoField';
export function UserProfileEditor({id,topics,buttonClassName}:{id:string;topics:Topic[];buttonClassName?:string}){
 const router=useRouter(),[open,setOpen]=useState(false),[message,setMessage]=useState(''),trigger=useRef<HTMLButtonElement>(null),notice=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{if(message)requestAnimationFrame(()=>notice.current?.focus());},[message]);
 const editor=open&&<Editor id={id} topics={topics} trigger={trigger.current} onClose={()=>setOpen(false)} onSaved={()=>{setOpen(false);(buttonClassName?toast:setMessage)('Profile updated.');router.refresh();}}/>;
 if(buttonClassName)return <><button type="button" ref={trigger} className={buttonClassName} onClick={()=>{setMessage('');setOpen(true);}}>Edit profile</button>{editor}</>;
 return <section className="workspace-panel user-record-section" id="user-profile-edit"><h2>Edit professional details</h2><p>Update this account’s profile. Published bylines and saved manuscripts retain their approved details.</p>{message&&<p ref={notice} role="status" tabIndex={-1} className="auth-success">{message}</p>}<button ref={trigger} className="btn btn-outline" onClick={()=>{setMessage('');setOpen(true);}}>Edit profile</button>{editor}</section>;
}
function Editor({id,topics,trigger,onClose,onSaved}:{id:string;topics:Topic[];trigger:HTMLElement|null;onClose:()=>void;onSaved:()=>void}){
 const [issue,setIssue]=useState<ProfileIssue>();
 const [photo,setPhoto]=useState<ProfilePhoto|null>(null);const [cover,setCover]=useState<ProfilePhoto|null>(null);const [data,setData]=useState<ProfileData|null>(null),[expertise,setExpertise]=useState<string[]>([]),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[dirty,setDirty]=useState(false),[version,setVersion]=useState(0);
 const leave=useMediaDiscard(dirty,busy,{title:'Discard unsaved profile changes?',description:'Your unsaved professional details and photo selection will be discarded.'});const reloadFocus=useRef(false),completed=useRef(false),alert=useRef<HTMLParagraphElement>(null),form=useRef<HTMLFormElement>(null);
 const stale=!!issue?.stale;
 function markEdited(){setDirty(true);if(!stale)setIssue(undefined);}
 async function load(focus=false){setLoading(true);setIssue(undefined);try{const record=await accountApi<ProfileData>('/admin/users/'+id+'/profile');setData(record);setPhoto(record.photo||null);setCover(record.cover||null);setExpertise(record.profile?.expertise||[]);setVersion(v=>v+1);setDirty(false);reloadFocus.current=focus;}catch(e){setIssue({...profileSaveIssue(e),stale});}finally{setLoading(false);}}
 useEffect(()=>{void load();},[id]);useEffect(()=>{if(issue&&!busy&&!loading)focusProfileIssue(issue,form.current,alert.current);},[issue,busy,loading]);
 useEffect(()=>{if(reloadFocus.current&&!loading){reloadFocus.current=false;const frame=requestAnimationFrame(()=>form.current?.querySelector<HTMLInputElement>('input[name=firstName]')?.focus());return()=>cancelAnimationFrame(frame);}},[version,loading]);
 const close=()=>leave.attempt(onClose);
 return <><SettingsLeaveGuard dirty={dirty||busy}/><WorkspaceDialog title="Edit profile" trigger={trigger} restoreFocus={()=>!completed.current} onClose={close}><form method="post" ref={form} className="workspace-modal-form" noValidate onChange={e=>{
  if(e.currentTarget.contains(e.target as Node))markEdited();
 }} onSubmit={async e=>{
  e.preventDefault();
  if(!data||busy||loading||stale)return;
  const invalid=firstInvalidProfileField(e.currentTarget);
  if(invalid){setIssue(invalid);return;}
  const values=profileFields(e.currentTarget,expertise,!!data.profile?.expertise.length,data);
  const f=new FormData(e.currentTarget);
  setBusy(true);setIssue(undefined);
  try{
   await accountApi('/admin/users/'+id+'/profile','PATCH',{...values,photoId:photo?.id||null,coverPhotoId:cover?.id||null,...data.canApprovePublicListing?{publicListingApproved:f.has("publicListingApproved")}: {},revision:data.revision,reason:f.get('reason')});
   completed.current=true;
   onSaved();
  }catch(e){setIssue(profileSaveIssue(e));}
  finally{setBusy(false);}
 }}>
 <div className="workspace-modal-body auth-form">{loading&&<p role="status">Loading profile…</p>}{issue&&<p className="auth-error" role="alert" ref={alert} tabIndex={-1}>{issue.message}</p>}{(stale||!data&&!loading)&&<p>Your edits stay here until you reload or discard them. <button className="text-link" type="button" onClick={()=>leave.attempt(()=>void load(true))}>Reload saved profile</button></p>}{data&&!loading&&<fieldset key={version} disabled={busy} className="profile-fields auth-form"><ProfilePhotoField photo={photo} endpoint={"/api/v1/admin/users/"+id+"/profile/photo"} disabled={busy||stale} onChange={next=>{setPhoto(next);markEdited();}}/><ProfilePhotoField title="Cover photo" kind="profile-cover" photo={cover} endpoint={"/api/v1/admin/users/"+id+"/profile/cover"} disabled={busy||stale} onChange={next=>{setCover(next);markEdited();}}/><ProfileFields issue={issue} onLinksEdited={markEdited} managed data={data} topics={topics} expertise={expertise} onExpertise={setExpertise}/><label>Reason for the change (optional)<textarea name="reason" maxLength={500}/><small>Recorded privately with this administrative action.</small></label></fieldset>}</div>
 <footer className="workspace-modal-actions"><div className="btn-row"><button data-dialog-cancel type="button" className="btn btn-outline" disabled={busy} onClick={close}>Cancel</button><button className="btn btn-primary" disabled={busy||loading||!data||stale}>{busy?'Saving…':'Save profile'}</button></div></footer></form></WorkspaceDialog>{leave.prompt}</>;
}
