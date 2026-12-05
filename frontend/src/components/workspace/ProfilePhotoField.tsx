'use client';
import {useId,useState} from 'react';
import {Camera} from 'lucide-react';
import {ImageUpload,type PreparedImageSelection} from '@psf/editor/image-upload';
import '@psf/editor/image-upload.css';
import {WorkspaceDialog} from './WorkspaceDialog';
import {useMediaDiscard} from './MediaDiscardPrompt';
import {IMAGE_RULES,imageRuleHint} from '../../../../shared/image-rules';
import type {ProfilePhoto} from './ProfileFields';
function avatarHint(withMinimum=true){const rule=IMAGE_RULES.profile;return `Optional. ${rule.recommended.width}×${rule.recommended.height}, square, circular crop${withMinimum?` (at least ${rule.minimum.width}×${rule.minimum.height})`:''}. JPG, PNG or WebP, max ${rule.maxBytes/1048576}MB.`;}
function coverHint(){const rule=IMAGE_RULES['profile-cover'];return `Optional. Shown across the top of your public profile. ${rule.recommended.width} × ${rule.recommended.height} px (4:1), JPG, PNG or WebP, max ${rule.maxBytes/1048576} MB.`;}
export function ProfilePhotoField({photo,onChange,endpoint='/api/v1/me/profile/photo',disabled=false,onPrepared,visibilityHint,title='Photo',name,kind='profile',sourceSignup=false,sourceProfile=false}:{photo:ProfilePhoto|null;onChange:(value:ProfilePhoto|null)=>void;endpoint?:string;disabled?:boolean;onPrepared?:(selection:PreparedImageSelection)=>void;visibilityHint?:string;title?:string;name?:string;kind?:'profile'|'profile-cover';sourceSignup?:boolean;sourceProfile?:boolean}){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[pending,setPending]=useState(false),actions=useId(),leave=useMediaDiscard(pending,busy);
 const close=()=>{setPending(false);setOpen(false);};
 const initials=name?.trim().split(/\s+/).map(part=>[...part][0]).slice(0,2).join('').toLocaleUpperCase()||'PSF';
 return <section className={sourceSignup?"profile-photo-field source-signup-photo":sourceProfile?"profile-photo-field source-profile-photo":"profile-photo-field"}><h2>{title}</h2>{sourceProfile && kind === 'profile-cover' ? <div className="space-y-3">
  <button type="button" disabled={disabled} onClick={()=>setOpen(true)} aria-label={photo?'Change cover photo':'Upload cover photo'} className="group relative w-full aspect-[4/1] rounded-2xl overflow-hidden bg-gradient-to-br from-brand-700 to-brand-950 ring-1 ring-line">
   {photo&&<img src={photo.url} alt="" className="absolute inset-0 size-full object-cover"/>}
   <span className="absolute inset-0 grid place-items-center bg-brand-950/0 group-hover:bg-brand-950/40 group-focus-visible:bg-brand-950/40 transition"><span className="h-10 px-4 rounded-full bg-white/95 text-brand-900 text-sm font-semibold inline-flex items-center gap-2 shadow-soft"><Camera className="size-4" aria-hidden/>{photo?'Change cover':'Upload cover'}</span></span>
  </button>
  {photo&&<button type="button" disabled={disabled} onClick={()=>onChange(null)} className="min-h-10 px-3 rounded-full text-sm font-semibold text-danger-700 hover:bg-danger-50">Remove cover</button>}
  <p className="text-[13px] text-ink-500">{coverHint()}</p>
 </div> : sourceSignup||sourceProfile?<><div className="flex items-center gap-4">
  <button type="button" onClick={()=>setOpen(true)} disabled={disabled} className="relative size-20 shrink-0 rounded-full overflow-hidden bg-mint-100 text-brand-800 grid place-items-center font-semibold text-xl ring-4 ring-white shadow-soft group" aria-label={photo?"Change profile picture":"Upload profile picture"}>
   {photo?<img src={photo.url} alt={photo.alt} className="absolute inset-0 size-full object-cover"/>:initials}
   <span className="absolute inset-0 bg-brand-950/50 text-white grid place-items-center opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition"><Camera className="size-5" aria-hidden /></span>
  </button>
  <div className="flex flex-wrap gap-2">
   <button type="button" onClick={()=>setOpen(true)} disabled={disabled} className="min-h-10 px-4 rounded-full bg-white ring-1 ring-line-strong text-sm font-semibold hover:ring-brand-300">{photo?'Change photo':'Upload photo'}</button>
   {photo&&<button type="button" onClick={()=>onChange(null)} disabled={disabled} className="min-h-10 px-4 rounded-full text-sm font-semibold text-danger-700 hover:bg-danger-50">Remove</button>}
  </div>
 </div><p className="text-[13px] text-ink-500">{kind==='profile'?avatarHint(!sourceProfile):'Optional. '+imageRuleHint(IMAGE_RULES[kind])}</p></>:<div className="profile-photo-row">{photo?<img src={photo.url} alt={photo.alt} width={kind==='profile-cover'?256:96} height={kind==='profile-cover'?64:96} style={kind==='profile-cover'?{width:256,height:64,objectFit:'cover',borderRadius:12,maxWidth:'100%'}:undefined}/>:<span className="profile-photo-placeholder" aria-hidden>{initials}</span>}<div><div className="btn-row"><button type="button" className="btn btn-outline" disabled={disabled} onClick={()=>setOpen(true)}>{photo?'Change photo':'Upload photo'}</button>{photo&&<button type="button" className="btn btn-ghost" disabled={disabled} onClick={()=>onChange(null)}>Remove photo</button>}</div><p className="small">{imageRuleHint(IMAGE_RULES[kind])}</p></div></div>}{photo&&<p className="small">Photo credit: {photo.credit}</p>}{open&&<WorkspaceDialog title={kind==='profile-cover'?'Profile cover':'Profile photo'} className="media-upload-dialog" onClose={()=>leave.attempt(close)}><div className="workspace-modal-body"><ImageUpload kind={kind} endpoint={endpoint} actionsTarget={actions} initial={{alt:kind==='profile-cover'?'Profile cover':'Profile portrait'}} visibilityHint={visibilityHint||(onPrepared?"Your photo stays in this page until you verify your email. It is then scanned and saved privately.":"This photo stays private until you save it to a public author profile.")} onPrepared={onPrepared?selection=>{onPrepared(selection);setPending(false);setOpen(false);}:undefined} onBusy={setBusy} onPending={setPending} onUploaded={d=>{onChange(d.media);setPending(false);setOpen(false);}} label="Use this photo"/></div><footer className="workspace-modal-actions media-action-footer"><button type="button" className="btn btn-outline" disabled={busy} data-dialog-cancel onClick={()=>leave.attempt(close)}>Cancel</button><div id={actions} className="media-action-slot"/></footer></WorkspaceDialog>}{leave.prompt}</section>;
}
