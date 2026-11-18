'use client';
import {useId,useState} from 'react';
import {Camera} from 'lucide-react';
import {ImageUpload,type PreparedImageSelection} from '@psf/editor/image-upload';
import '@psf/editor/image-upload.css';
import {WorkspaceDialog} from './WorkspaceDialog';
import {useMediaDiscard} from './MediaDiscardPrompt';
import {IMAGE_RULES,imageRuleHint} from '../../../../shared/image-rules';
import type {ProfilePhoto} from './ProfileFields';
export function ProfilePhotoField({photo,onChange,endpoint='/api/v1/me/profile/photo',disabled=false,onPrepared,visibilityHint,title='Photo',name,kind='profile',sourceSignup=false}:{photo:ProfilePhoto|null;onChange:(value:ProfilePhoto|null)=>void;endpoint?:string;disabled?:boolean;onPrepared?:(selection:PreparedImageSelection)=>void;visibilityHint?:string;title?:string;name?:string;kind?:'profile'|'profile-cover';sourceSignup?:boolean}){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[pending,setPending]=useState(false),actions=useId(),leave=useMediaDiscard(pending,busy);
 const close=()=>{setPending(false);setOpen(false);};
 const initials=name?.trim().split(/\s+/).map(part=>[...part][0]).slice(0,2).join('').toLocaleUpperCase()||'PSF';
 return <section className={sourceSignup?"profile-photo-field source-signup-photo":"profile-photo-field"}><h2>{title}</h2>{sourceSignup?<><div className="flex items-center gap-4">
  <button type="button" onClick={()=>setOpen(true)} disabled={disabled} className="relative size-20 shrink-0 rounded-full overflow-hidden bg-mint-100 text-brand-800 grid place-items-center font-semibold text-xl ring-4 ring-white shadow-soft group" aria-label={photo?"Change profile picture":"Upload profile picture"}>
   {photo?<img src={photo.url} alt={photo.alt} className="absolute inset-0 size-full object-cover"/>:initials}
   <span className="absolute inset-0 bg-brand-950/50 text-white grid place-items-center opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition"><Camera className="size-5" aria-hidden /></span>
  </button>
  <div className="flex flex-wrap gap-2">
   <button type="button" onClick={()=>setOpen(true)} disabled={disabled} className="min-h-10 px-4 rounded-full bg-white ring-1 ring-line-strong text-sm font-semibold hover:ring-brand-300">{photo?'Change photo':'Upload photo'}</button>
   {photo&&<button type="button" onClick={()=>onChange(null)} disabled={disabled} className="min-h-10 px-4 rounded-full text-sm font-semibold text-danger-700 hover:bg-danger-50">Remove</button>}
  </div>
 </div><p className="text-[13px] text-ink-500">Optional. {imageRuleHint(IMAGE_RULES[kind])}</p></>:<div className="profile-photo-row">{photo?<img src={photo.url} alt={photo.alt} width={kind==='profile-cover'?256:96} height={kind==='profile-cover'?64:96} style={kind==='profile-cover'?{width:256,height:64,objectFit:'cover',borderRadius:12,maxWidth:'100%'}:undefined}/>:<span className="profile-photo-placeholder" aria-hidden>{initials}</span>}<div><div className="btn-row"><button type="button" className="btn btn-outline" disabled={disabled} onClick={()=>setOpen(true)}>{photo?'Change photo':'Upload photo'}</button>{photo&&<button type="button" className="btn btn-ghost" disabled={disabled} onClick={()=>onChange(null)}>Remove photo</button>}</div><p className="small">{imageRuleHint(IMAGE_RULES[kind])}</p></div></div>}{photo&&<p className="small">Photo credit: {photo.credit}</p>}{open&&<WorkspaceDialog title={kind==='profile-cover'?'Profile cover':'Profile photo'} className="media-upload-dialog" onClose={()=>leave.attempt(close)}><div className="workspace-modal-body"><ImageUpload kind={kind} endpoint={endpoint} actionsTarget={actions} initial={{alt:kind==='profile-cover'?'Profile cover':'Profile portrait'}} visibilityHint={visibilityHint||(onPrepared?"Your photo stays in this page until you verify your email. It is then scanned and saved privately.":"This photo stays private until you save it to a public author profile.")} onPrepared={onPrepared?selection=>{onPrepared(selection);setPending(false);setOpen(false);}:undefined} onBusy={setBusy} onPending={setPending} onUploaded={d=>{onChange(d.media);setPending(false);setOpen(false);}} label="Use this photo"/></div><footer className="workspace-modal-actions media-action-footer"><button type="button" className="btn btn-outline" disabled={busy} data-dialog-cancel onClick={()=>leave.attempt(close)}>Cancel</button><div id={actions} className="media-action-slot"/></footer></WorkspaceDialog>}{leave.prompt}</section>;
}
