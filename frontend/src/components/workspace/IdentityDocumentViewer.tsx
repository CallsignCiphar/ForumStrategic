"use client";
import {formatShortDate} from '@/lib/format';
import {useEffect,useRef,useState} from 'react';
import {accountApi} from '@/lib/auth-client';
import type {DocumentFile} from './PrivateFileField';
import '@/styles/identity-review.css';
type File=DocumentFile&{canDownload:boolean;previewUrl:string|null};
export function IdentityDocumentViewer({id,label="Identity document"}:{id:string;label?:string}){
 const [file,setFile]=useState<File|null>(null),[page,setPage]=useState(1),[zoom,setZoom]=useState(1),[rotation,setRotation]=useState(0),[ratio,setRatio]=useState(1.42),[url,setUrl]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(true),[retry,setRetry]=useState(0),feedback=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{let active=true;setFile(null);setError('');setPage(1);setZoom(1);setRotation(0);setBusy(true);accountApi<{file:File}>('/files/'+id).then(r=>{if(active){setFile(r.file);if(!r.file.previewUrl)setBusy(false);}}).catch(e=>{if(active){setError(e.message);setBusy(false);}});return()=>{active=false;};},[id,retry]);
 useEffect(()=>{if(!file?.previewUrl)return;const controller=new AbortController();let objectUrl='';setUrl('');setError('');setBusy(true);fetch(file.previewUrl+'?page='+page,{credentials:'same-origin',cache:'no-store',signal:controller.signal}).then(async r=>{if(!r.ok){const data=await r.json().catch(()=>null);throw Error(r.status===404?'This document is no longer available, or your access has changed.':data?.error?.message||'The preview could not be loaded.');}if(!r.headers.get('content-type')?.startsWith('image/png'))throw Error('The preview could not be loaded.');const blob=await r.blob();if(controller.signal.aborted)return;objectUrl=URL.createObjectURL(blob);setUrl(objectUrl);}).catch(e=>{if(!controller.signal.aborted)setError(e.message);}).finally(()=>{if(!controller.signal.aborted)setBusy(false);});return()=>{controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl);};},[file,page]);
 useEffect(()=>{if(error)feedback.current?.focus();},[error]);
 const pages=file?.pageCount||1;
 return <div className="identity-viewer" aria-busy={busy}>
 <p>Private application document. View access does not grant permission to download the source file.</p>
 {file?.status==='processing'?<p role="status">Security checks are still running.</p>:file?.status==='rejected'?<p role="alert">{file.error||'This document could not be accepted.'}</p>:null}
 {busy&&<p role="status">Preparing document preview…</p>}
 {error&&<div className="auth-error"><p ref={feedback} tabIndex={-1} role="alert">{error}</p><button className="btn btn-outline" onClick={()=>setRetry(n=>n+1)}>Retry preview</button></div>}
 {file?.previewUrl&&<><div className="identity-controls" role="group" aria-label="Document view controls"><div className="identity-zoom"><button className="btn btn-outline" disabled={busy||zoom<=1} onClick={()=>setZoom(v=>Math.max(1,v-.25))}>Zoom out</button><output aria-live="polite">{Math.round(zoom*100)}%</output><button className="btn btn-outline" disabled={busy||zoom>=3} onClick={()=>setZoom(v=>Math.min(3,v+.25))}>Zoom in</button></div><div className="identity-transform"><button className="btn btn-outline" disabled={busy} onClick={()=>setRotation(v=>(v+90)%360)}>Rotate clockwise</button><button className="btn btn-outline" disabled={busy} onClick={()=>{setZoom(1);setRotation(0);}}>Reset view</button></div></div>
 <div className="identity-canvas" role="region" aria-label={`${label}, page ${page} of ${pages}`} tabIndex={0}>{url&&<div className="identity-image-space" style={{width:zoom*100+'%',aspectRatio:String(rotation%180?1/ratio:ratio)}}><img src={url} alt={`Private ${label.toLowerCase()}, page ${page}`} onLoad={e=>{const image=e.currentTarget;if(image.naturalWidth&&image.naturalHeight)setRatio(image.naturalWidth/image.naturalHeight);}} style={{width:(rotation%180?ratio:1)*100+'%',height:'auto',transform:`translate(-50%,-50%) rotate(${rotation}deg)`}}/></div>}</div>
 <div className="identity-pagination"><button className="btn btn-outline" disabled={busy||page<=1} onClick={()=>{setPage(p=>p-1);setZoom(1);setRotation(0);}}>Previous page</button><span role="status">Page {page} of {pages}</span><button className="btn btn-outline" disabled={busy||page>=pages} onClick={()=>{setPage(p=>p+1);setZoom(1);setRotation(0);}}>Next page</button></div>{file.canDownload&&file.url&&<a className="btn btn-outline" href={file.url} target="_blank" rel="noopener noreferrer">Download document</a>}</>}
 {file?.deleteAfter&&<p className="editor-help">Access ends {formatShortDate(file.deleteAfter)} under the document retention policy.</p>}
 </div>;
}
