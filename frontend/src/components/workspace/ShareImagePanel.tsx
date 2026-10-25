"use client";
import {useEffect,useRef,useState} from 'react';
import type {ShareImageSettings} from '@psf/contracts';
import {accountApi,AccountError} from '@/lib/auth-client';
import {WorkspaceDialog} from './WorkspaceDialog';
import {MediaPicker,type ContributorImage} from './MediaPicker';

export function ShareImagePanel({id,kind}:{id:string;kind:'publication'|'newsroom'}){
 const path='/admin/'+(kind==='publication'?'publications':'newsroom')+'/'+id+'/share';
 const [open,setOpen]=useState(false),[record,setRecord]=useState<ShareImageSettings|null>(null),[choice,setChoice]=useState<(ContributorImage&{version?:number})|null>(null),[picker,setPicker]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[stale,setStale]=useState(false);
 const trigger=useRef<HTMLButtonElement>(null),cancel=useRef<HTMLButtonElement>(null),feedback=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{if(error||notice)feedback.current?.focus();},[error,notice]);
 async function load(){setBusy(true);setError('');setNotice('');try{const value=await accountApi<ShareImageSettings>(path);setRecord(value);setChoice(value.image);setStale(false);if(record)setNotice('Current share settings loaded. Review the image before making another change.');else requestAnimationFrame(()=>cancel.current?.focus());}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function save(){if(!record)return;setBusy(true);setError('');setNotice('');try{const value=await accountApi<ShareImageSettings>(path,'PUT',{recordVersion:record.recordVersion,version:record.version,mediaId:choice?.id||null,mediaVersion:choice?.version||null});setRecord(value);setChoice(value.image);setNotice(value.image?'Share image saved.':'Automatic share card restored.');}catch(e){setError((e as Error).message);if(e instanceof AccountError&&e.code==='conflict')setStale(true);}finally{setBusy(false);}}
 const dirty=!!record&&(record.image?.id!==choice?.id||record.image?.version!==choice?.version);
 return <section className="workspace-panel"><h2>Share preview</h2><p>Choose approved artwork for links shared on social and messaging services.</p><button ref={trigger} type="button" className="btn btn-outline" onClick={()=>{setOpen(true);void load();}}>Manage share image</button>
 {open&&<WorkspaceDialog title="Share image" trigger={trigger.current} onClose={()=>{if(!busy&&!picker)setOpen(false);}}>
  <div className="workspace-modal-body auth-form">
   {busy&&!record&&<p role="status">Loading share settings…</p>}
   {(error||notice)&&<p ref={feedback} tabIndex={-1} role={error?'alert':'status'} className={error?'auth-error':'auth-success'}>{error||notice}</p>}
   {record&&<><p>{record.publicPath?'Saving updates the public share image immediately.':'This image will be used when the item is published.'} Use a 1200 × 630 JPG or PNG, up to 1 MB. The exact selected version is retained.</p>
    {choice?<figure className="share-image-choice"><img src={choice.url} alt={choice.alt}/><figcaption>{choice.alt}</figcaption></figure>:<p className="editor-help">PSF generates a branded card from the approved headline and publication details.</p>}
    {!record.canManage?<p>A separate editor with publishing permission must change this image.</p>:<div className="btn-row"><button type="button" className="btn btn-outline" disabled={busy||stale} onClick={()=>setPicker(true)}>{choice?'Replace image':'Choose image'}</button>{choice&&<button type="button" className="btn btn-outline" disabled={busy||stale} onClick={()=>setChoice(null)}>Use automatic card</button>}</div>}
    {dirty&&<p>Your selection has not been saved.</p>}{record.publicPath&&<a className="text-link" href={record.publicPath.replace(/^\/(articles|reports|research|newsroom)\//,(_,family:string)=>'/share/'+({articles:'article',reports:'report',research:'research',newsroom:'newsroom'}[family])+'/')} target="_blank" rel="noopener noreferrer">View current public card ↗</a>}
   </>}
   {(stale||error&&!record)&&<button type="button" className="btn btn-outline" disabled={busy} onClick={()=>void load()}>{stale?'Reload current image':'Try again'}</button>}
  </div><footer className="workspace-modal-actions"><div className="btn-row"><button ref={cancel} type="button" data-dialog-cancel className="btn btn-outline" disabled={busy} onClick={()=>setOpen(false)}>{dirty?'Discard selection':'Close'}</button><button type="button" className="btn btn-primary" disabled={!record?.canManage||busy||stale||!dirty} onClick={()=>void save()}>{busy?'Saving…':'Save share image'}</button></div></footer>
 </WorkspaceDialog>}
 {picker&&record&&<MediaPicker scope="publication" uploadAllowed={record.canUpload} kind="share" onClose={()=>setPicker(false)} onChoose={image=>{setChoice(image);setPicker(false);setError('');setNotice('');}}/>}
 </section>;
}
