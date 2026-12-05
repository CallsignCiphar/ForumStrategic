"use client";
import {formatShortDate} from '@/lib/format';
import {REPORT_FILE_MAX_MB} from "../../../../shared/authoring-rules";
import { useContext, useEffect, useId, useRef, useState } from "react";
import "@/styles/documents.css";
import {PrivateUploadContext} from "./PrivateUploadBoundary";
import {FileUp,Paperclip,Upload,X} from "lucide-react";
import { accountApi } from "@/lib/auth-client";
export type DocumentFile = { id:string; purpose:string; name:string; mime:string; bytes:number; pageCount:number|null; status:string; error:string|null; authorMetadataWarning:boolean; url:string|null; deleteAfter?:string|null };
export type FilePurpose = "application_response"|"publication_update"|"application_id"|"application_writing_sample"|"report"|"research_manuscript"|"research_title_page"|"research_supplement"|"review_annotation"|"research_response"|"research_ethics";
const rules:Record<FilePurpose,{label:string;max:number;extensions:string[];help:string}> = {
 application_response:{label:"Supporting attachment (optional)",max:5,extensions:["pdf","jpg","png"],help:"For this application question only. Keep unrelated personal information out. The attachment is checked before it can be opened and stays private to you and authorised application staff. Unsubmitted files follow the private-upload cleanup."},
 application_writing_sample:{label:"Writing sample (optional)",max:5,extensions:["pdf","docx"],help:"A sample of your writing for the application team. Security-checked and stored privately with your application; never published or shown to peer reviewers. Save your draft after uploading."},
 publication_update:{label:"Supporting attachment (optional)",max:5,extensions:["pdf","jpg","png"],help:"Private evidence for the editorial team. The file is checked before it can be opened; it is never published or shared with peer reviewers."},
 application_id:{label:"Student / institutional ID (optional)",max:5,extensions:["pdf","jpg","png"],help:"A clear front-side image, at least 600px on its shorter side, or a PDF. You may hide unrelated ID numbers. Used only to verify your application, never published or shown to peer reviewers. Access ends 30 days after a decision; files are removed by the next daily cleanup. Save your draft after uploading."},
 report:{label:"Full report PDF",max:REPORT_FILE_MAX_MB,extensions:["pdf"],help:"The complete report, including its references. The page count is read from the PDF."},
 research_manuscript:{label:"Research manuscript",max:10,extensions:["pdf","docx"],help:"Your assigned reviewers can access this file. Keep any participant or unrelated personal information out of it; legacy double-blind submissions must still remove author-identifying details."},
 research_response:{label:"Response to reviewers PDF (optional)",max:10,extensions:["pdf"],help:"Answer each review point without names, affiliations or identifying details. Shared only with the assigned reviewers and editors; never published."},
 research_ethics:{label:"Ethics approval letter",max:10,extensions:["pdf","jpg","png"],help:"Private to you and authorised editors; never shown in the public paper or reviewer downloads."},
 research_title_page:{label:"Title page PDF",max:10,extensions:["pdf"],help:"Author details belong here. This file is hidden from reviewers."},
 research_supplement:{label:"Supplementary file",max:10,extensions:["pdf","jpg","png","csv","xlsx","docx"],help:"Remove identifying details from the file contents. Reviewers can access supplementary files."},
 review_annotation:{label:"Annotated manuscript PDF",max:10,extensions:["pdf"],help:"Optional. Remove identifying details from comments and page content. Shared anonymously with the author when you submit your review."},
};
export const fileSize=(bytes:number)=>bytes>=1024*1024?(bytes/1024/1024).toFixed(1)+" MB":Math.ceil(bytes/1024)+" KB";
export function FileStatus({file}:{file:DocumentFile}){
 return <div className="document-status"><strong>{file.name}</strong><span>{fileSize(file.bytes)}{file.pageCount?` · ${file.pageCount} ${file.pageCount===1?"page":"pages"}`:""}</span>{file.status==="processing"?<p role="status">Processing · checking the file before it can be opened.</p>:file.status==="rejected"?<p className="auth-error" role="alert">{file.error||"This file could not be accepted. Upload a new copy."}</p>:file.url?file.mime==='application/pdf'||file.mime.startsWith('image/')?<a className="document-open" href={file.url} target="_blank" rel="noopener noreferrer">Open document <span className="sr-only">in a new tab</span> ↗</a>:<a className="document-open" href={file.url} download>Download document</a>:null}{file.deleteAfter&&<p>Available until {formatShortDate(file.deleteAfter)}. Then removed under the document retention policy.</p>}{file.authorMetadataWarning&&<p className="document-warning">Your name was found in the PDF’s author metadata. That metadata has been removed from the viewing copy. Check the page contents and references for identifying details too.</p>}</div>;
}
export function PrivateFileField({purpose,value,onChange,label,removable=false,uploadPath="/me/files",onUploading,onFileState,disabled=false,allowRemove=true,dropzone=false,validationError,required=false,dropTitle,dropHint,helpText,row=false}:{row?:boolean|"list";dropTitle?:string;dropHint?:string;helpText?:string;onFileState?:(state:"none"|"loading"|"processing"|"ready"|"rejected"|"error")=>void;validationError?:string;required?:boolean;purpose:FilePurpose;value?:string|null;onChange:(id:string|null)=>void;label?:string;removable?:boolean;uploadPath?:string;onUploading?:(busy:boolean)=>void;disabled?:boolean;allowRemove?:boolean;dropzone?:boolean}){
 const trackUpload=useContext(PrivateUploadContext);
 const rule=rules[purpose],uid=useId(),[file,setFile]=useState<DocumentFile|null>(null),[error,setError]=useState(""),[progress,setProgress]=useState<number|null>(null),[loading,setLoading]=useState(false),[retry,setRetry]=useState(0),request=useRef<XMLHttpRequest|null>(null),input=useRef<HTMLInputElement>(null);
 useEffect(()=>{let active=true,timer:ReturnType<typeof setTimeout>|undefined;const controller=new AbortController();setFile(null);setError("");setLoading(false);if(!value)return;
  const load=async()=>{setLoading(true);try{const result=await accountApi<{file:DocumentFile}>("/files/"+value,"GET",undefined,controller.signal);if(active){setFile(result.file);if(result.file.status==="processing")timer=setTimeout(load,5000);}}catch(e){if(active)setError((e as Error).message);}finally{if(active)setLoading(false);}};void load();return()=>{active=false;clearTimeout(timer);controller.abort();};
 },[value,retry]);
 useEffect(()=>()=>{request.current?.abort();trackUpload?.(uid,false);},[trackUpload,uid]);
 useEffect(()=>{onFileState?.(!value?"none":error?"error":loading&&!file?"loading":file?.status==="ready"?"ready":file?.status==="rejected"?"rejected":"processing");},[value,error,loading,file,onFileState]);
 const visibleError=error||validationError;
 const uploading=progress!==null;
 useEffect(()=>{onUploading?.(uploading);return()=>{onUploading?.(false);};},[uploading,onUploading]);
 const upload=(selected:File)=>{
  if(disabled||request.current)return;
  const ext=selected.name.split(".").pop()?.toLowerCase();
  if(!ext||!rule.extensions.includes(ext==="jpeg"?"jpg":ext)){setError("Choose a "+rule.extensions.join(", ").toUpperCase()+" file.");return;}
  if(!selected.size||selected.size>rule.max*1024*1024){setError(`Choose a non-empty file of ${rule.max} MB or smaller.`);return;}
  setError("");setProgress(0);trackUpload?.(uid,true);const finish=()=>{setProgress(null);request.current=null;trackUpload?.(uid,false);};const xhr=new XMLHttpRequest();request.current=xhr;
  xhr.open("POST","/api/v1"+uploadPath);xhr.timeout=180000;xhr.setRequestHeader("Content-Type","application/octet-stream");xhr.setRequestHeader("X-Upload-Purpose",purpose);xhr.setRequestHeader("X-File-Name",encodeURIComponent(selected.name));
  xhr.upload.onprogress=e=>{if(e.lengthComputable)setProgress(Math.round(e.loaded/e.total*100));};
  xhr.onload=()=>{try{let result:{file?:DocumentFile;error?:{message:string}};try{result=JSON.parse(xhr.responseText);}catch{setError("The upload could not be completed. Try again.");return;}if(xhr.status>=200&&xhr.status<300&&result.file){setFile(result.file);onChange(result.file.id);}else setError(result.error?.message||"The upload could not be completed. Try again.");}finally{finish();}};
  xhr.onerror=()=>{setError("The upload was interrupted. Check your connection and try again.");finish();};xhr.ontimeout=xhr.onerror;xhr.onabort=finish;try{xhr.send(selected);}catch{setError("The upload could not be started. Try again.");finish();}
 };
 const applicationFile=purpose==="application_id"||purpose==="application_writing_sample"||purpose==="application_response",useDropzone=applicationFile||dropzone;
 const help=helpText===""?null:<p className="editor-help" id={uid+"-help"}>{helpText||<>{rule.help} {rule.extensions.join(", ").toUpperCase()} · max {rule.max} MB.</>}</p>;
 const fileInput=<input ref={input} id={uid} type="file" accept={rule.extensions.map(e=>"."+e).join(",")+(rule.extensions.includes("jpg")?",.jpeg":"")} aria-invalid={!!visibleError||undefined} aria-describedby={[helpText===""?null:uid+"-help",visibleError?uid+"-error":null].filter(Boolean).join(" ")} disabled={disabled||progress!==null} onChange={e=>{if(e.target.files?.[0])upload(e.target.files[0]);e.target.value="";}}/>;
 if(row&&value){
  const kind=file?.name.split(".").pop()?.toUpperCase(),meta=progress!==null?`Uploading ${progress}%`:file?[kind,fileSize(file.bytes),file.status==="processing"?"checking the file":file.status==="rejected"?"not accepted":"uploaded"].filter(Boolean).join(" · "):loading?"Loading file details…":"File attached";
  if(row==="list")return <div className="private-file-field file-list-field">
   <div className="file-list-row"><Paperclip size={16} aria-hidden/><p>{file?.url?<a href={file.url} {...(file.mime==="application/pdf"||file.mime.startsWith("image/")?{target:"_blank",rel:"noopener noreferrer"}:{download:true})}>{file.name}</a>:file?.name||label||rule.label}</p>{file&&file.status!=="ready"&&<span role="status">{file.status==="rejected"?"Not accepted":"Checking…"}</span>}<button type="button" className="file-row-remove" aria-label={"Remove "+(file?.name||label||rule.label)} disabled={disabled} onClick={()=>onChange(null)}><X size={16} aria-hidden/></button></div>
   {file?.status==="rejected"&&<p className="auth-error" role="alert">{file.error||"This file could not be accepted. Upload a new copy."}</p>}
   {visibleError&&<div className="auth-error" role="alert"><p>{visibleError}</p><button type="button" className="btn btn-outline" onClick={()=>setRetry(n=>n+1)}>Retry file check</button></div>}
  </div>;
  return <div className="private-file-field file-row-field">
   <label className="document-label" htmlFor={uid}>{label||rule.label}{required&&<span aria-hidden className="text-danger-700"> *</span>}</label>
   <div className="file-row"><span className="file-row-icon" aria-hidden><FileUp size={20}/></span><div><p>{file?.url?<a href={file.url} {...(file.mime==="application/pdf"||file.mime.startsWith("image/")?{target:"_blank",rel:"noopener noreferrer"}:{download:true})}>{file.name}</a>:file?.name||rule.label}</p><p role="status">{meta}</p></div><button type="button" className="file-row-replace" disabled={disabled||progress!==null} onClick={()=>input.current?.click()}>Replace</button>{(allowRemove||removable)&&<button type="button" className="file-row-remove" aria-label={"Remove "+(file?.name||rule.label)} disabled={disabled||progress!==null} onClick={()=>onChange(null)}><X size={16} aria-hidden/></button>}</div>
   <div className="sr-only">{fileInput}</div>
   <p className="editor-help" id={uid+"-help"}>{helpText||`${rule.extensions.join(", ").toUpperCase()}, up to ${rule.max} MB.`}</p>
   {progress!==null&&<div className="document-progress"><progress aria-label="Upload progress" max={100} value={progress}/><button type="button" className="btn btn-ghost" onClick={()=>request.current?.abort()}>Cancel upload</button></div>}
   {file?.status==="rejected"&&<p className="auth-error" role="alert">{file.error||"This file could not be accepted. Upload a new copy."}</p>}
   {file?.authorMetadataWarning&&<p className="document-warning">Your name was found in the PDF’s author metadata. That metadata has been removed from the viewing copy.</p>}
   {visibleError&&<div className="auth-error" role="alert"><p id={uid+"-error"}>{visibleError}</p>{progress===null&&<button type="button" className="btn btn-outline" onClick={()=>setRetry(n=>n+1)}>Retry file check</button>}</div>}
  </div>;
 }
 return <div className={"private-file-field"+(applicationFile?" application-file-field":"")} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(disabled||progress!==null)return;if(e.dataTransfer.files.length!==1){setError("Upload one file at a time.");return;}upload(e.dataTransfer.files[0]);}}>
  <label className="document-label" htmlFor={uid}>{label||rule.label}{required&&<span aria-hidden className="text-danger-700"> *</span>}</label>
  {!useDropzone&&help}
  {useDropzone&&dropTitle?<div className="application-file-dropzone source-file-drop">{fileInput}<span aria-hidden="true"><span className="size-12 shrink-0 rounded-2xl bg-white text-brand-700 grid place-items-center shadow-soft"><FileUp className="size-6"/></span><span className="min-w-0"><span className="block font-semibold text-ink-900">{dropTitle}</span><span className="block text-[13px] text-ink-500 mt-0.5">{dropHint}</span></span></span></div>:useDropzone?<div className="application-file-dropzone">{fileInput}<span aria-hidden="true"><Upload size={18} strokeWidth={1.5}/>Choose file or drag and drop</span></div>:fileInput}
  {useDropzone&&help}
  {progress!==null&&<div className="document-progress" role="status"><label htmlFor={uid+"-progress"}>Uploading {progress}%</label><progress id={uid+"-progress"} max={100} value={progress}/><button type="button" className="btn btn-ghost" onClick={()=>request.current?.abort()}>Cancel upload</button></div>}
  {file?<FileStatus file={file}/>:loading&&<p role="status">Loading file details…</p>}
  {allowRemove&&(value||removable)&&<button type="button" className="btn btn-ghost" disabled={disabled||progress!==null} onClick={()=>{onChange(null);input.current?.focus();}}>Remove file</button>}
  {visibleError&&<div className="auth-error" role="alert"><p id={uid+"-error"}>{visibleError}</p>{value&&progress===null&&<button type="button" className="btn btn-outline" onClick={()=>setRetry(n=>n+1)}>Retry file check</button>}</div>}
 </div>;
}
export function PrivateFileList({ids}:{ids:string[]}){
 const [files,setFiles]=useState<DocumentFile[]>([]),[error,setError]=useState(""),[loading,setLoading]=useState(true),[attempt,setAttempt]=useState(0),notice=useRef<HTMLParagraphElement>(null),list=useRef<HTMLDivElement>(null);const key=ids.filter(Boolean).join(",");
 useEffect(()=>{const controller=new AbortController();setFiles([]);setError("");setLoading(true);const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(20000)]);
  void Promise.all(key.split(",").filter(Boolean).map(id=>accountApi<{file:DocumentFile}>("/files/"+id,'GET',undefined,signal))).then(items=>{if(!controller.signal.aborted){setFiles(items.map(item=>item.file));setLoading(false);if(attempt)requestAnimationFrame(()=>list.current?.querySelector<HTMLElement>('a,button')?.focus());}}).catch(e=>{if(!controller.signal.aborted){setError(signal.aborted?'The file check took too long. Try again.':e instanceof Error?e.message:'The file details could not be loaded.');setLoading(false);}});
  return()=>controller.abort();
 },[key,attempt]);
 useEffect(()=>{if(error&&attempt)notice.current?.focus();},[error,attempt]);
 return <div ref={list} className="document-list" aria-busy={loading}>{loading&&<p role="status">Loading file details…</p>}{files.map(file=><FileStatus key={file.id} file={file}/>)}{!loading&&!error&&!files.length&&<p>No attached files.</p>}{error&&<div className="auth-error"><p ref={notice} tabIndex={-1} role="alert">{error}</p><button type="button" className="btn btn-outline" onClick={()=>setAttempt(value=>value+1)}>Try loading files again</button></div>}</div>;
}
