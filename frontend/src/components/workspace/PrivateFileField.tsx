"use client";
import { useEffect, useId, useRef, useState } from "react";
import "@/styles/documents.css";
import {Upload} from "lucide-react";
import { accountApi } from "@/lib/auth-client";
export type DocumentFile = { id:string; purpose:string; name:string; mime:string; bytes:number; pageCount:number|null; status:string; error:string|null; authorMetadataWarning:boolean; url:string|null; deleteAfter?:string|null };
export type FilePurpose = "publication_update"|"application_id"|"application_writing_sample"|"report"|"research_manuscript"|"research_title_page"|"research_supplement"|"review_annotation"|"research_response";
const rules:Record<FilePurpose,{label:string;max:number;extensions:string[];help:string}> = {
 application_writing_sample:{label:"Writing sample (optional)",max:5,extensions:["pdf","docx"],help:"A sample of your writing for the application team. Security-checked and stored privately with your application; never published or shown to peer reviewers. Save your draft after uploading."},
 publication_update:{label:"Supporting attachment (optional)",max:5,extensions:["pdf","jpg","png"],help:"Private evidence for the editorial team. The file is checked before it can be opened; it is never published or shared with peer reviewers."},
 application_id:{label:"Student / institutional ID (optional)",max:5,extensions:["pdf","jpg","png"],help:"A clear front-side image, at least 600px on its shorter side, or a PDF. You may hide unrelated ID numbers. Used only to verify your application, never published or shown to peer reviewers. Access ends 30 days after a decision; files are removed by the next daily cleanup. Save your draft after uploading."},
 report:{label:"Full report PDF",max:50,extensions:["pdf"],help:"The complete report, including its references. The page count is read from the PDF."},
 research_manuscript:{label:"Anonymised manuscript PDF",max:20,extensions:["pdf"],help:"Remove names, affiliations, acknowledgements and self-identifying references. Reviewers will see this file."},
 research_response:{label:"Response to reviewers PDF (optional)",max:10,extensions:["pdf"],help:"Answer each review point without names, affiliations or identifying details. Shared only with the assigned reviewers and editors; never published."},
 research_title_page:{label:"Title page PDF",max:10,extensions:["pdf"],help:"Author details belong here. This file is hidden from reviewers."},
 research_supplement:{label:"Supplementary file",max:20,extensions:["pdf","jpg","png","csv","xlsx","docx"],help:"Remove identifying details from the file contents. Reviewers can access supplementary files."},
 review_annotation:{label:"Annotated manuscript PDF",max:20,extensions:["pdf"],help:"Optional. Remove identifying details from comments and page content. Shared anonymously with the author when you submit your review."},
};
export const fileSize=(bytes:number)=>bytes>=1024*1024?(bytes/1024/1024).toFixed(1)+" MB":Math.ceil(bytes/1024)+" KB";
export function FileStatus({file}:{file:DocumentFile}){
 return <div className="document-status"><strong>{file.name}</strong><span>{fileSize(file.bytes)}{file.pageCount?` · ${file.pageCount} ${file.pageCount===1?"page":"pages"}`:""}</span>{file.status==="processing"?<p role="status">Processing · checking the file before it can be opened.</p>:file.status==="rejected"?<p className="auth-error" role="alert">{file.error||"This file could not be accepted. Upload a new copy."}</p>:file.url?<a className="document-open" href={file.url} target="_blank" rel="noopener noreferrer">Open document <span className="sr-only">in a new tab</span> ↗</a>:null}{file.deleteAfter&&<p>Available until {new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeZone:"Asia/Karachi"}).format(new Date(file.deleteAfter))}. Then removed under the document retention policy.</p>}{file.authorMetadataWarning&&<p className="document-warning">Your name was found in the PDF’s author metadata. That metadata has been removed from the viewing copy. Check the page contents and references for identifying details too.</p>}</div>;
}
export function PrivateFileField({purpose,value,onChange,label,removable=false,uploadPath="/me/files",onUploading,disabled=false,allowRemove=true}:{purpose:FilePurpose;value?:string|null;onChange:(id:string|null)=>void;label?:string;removable?:boolean;uploadPath?:string;onUploading?:(busy:boolean)=>void;disabled?:boolean;allowRemove?:boolean}){
 const rule=rules[purpose],uid=useId(),[file,setFile]=useState<DocumentFile|null>(null),[error,setError]=useState(""),[progress,setProgress]=useState<number|null>(null),[loading,setLoading]=useState(false),[retry,setRetry]=useState(0),request=useRef<XMLHttpRequest|null>(null),input=useRef<HTMLInputElement>(null);
 useEffect(()=>{let active=true,timer:ReturnType<typeof setTimeout>|undefined;setFile(null);setError("");setLoading(false);if(!value)return;
  const load=async()=>{setLoading(true);try{const result=await accountApi<{file:DocumentFile}>("/files/"+value);if(active){setFile(result.file);if(result.file.status==="processing")timer=setTimeout(load,5000);}}catch(e){if(active)setError((e as Error).message);}finally{if(active)setLoading(false);}};void load();return()=>{active=false;clearTimeout(timer);};
 },[value,retry]);
 useEffect(()=>()=>request.current?.abort(),[]);
 useEffect(()=>{onUploading?.(progress!==null);return()=>{onUploading?.(false);};},[progress,onUploading]);
 const upload=(selected:File)=>{
  if(disabled)return;
  const ext=selected.name.split(".").pop()?.toLowerCase();
  if(!ext||!rule.extensions.includes(ext==="jpeg"?"jpg":ext)){setError("Choose a "+rule.extensions.join(", ").toUpperCase()+" file.");return;}
  if(!selected.size||selected.size>rule.max*1024*1024){setError(`Choose a non-empty file of ${rule.max} MB or smaller.`);return;}
  setError("");setProgress(0);const xhr=new XMLHttpRequest();request.current=xhr;
  xhr.open("POST","/api/v1"+uploadPath);xhr.timeout=180000;xhr.setRequestHeader("Content-Type","application/octet-stream");xhr.setRequestHeader("X-Upload-Purpose",purpose);xhr.setRequestHeader("X-File-Name",encodeURIComponent(selected.name));
  xhr.upload.onprogress=e=>{if(e.lengthComputable)setProgress(Math.round(e.loaded/e.total*100));};
  xhr.onload=()=>{setProgress(null);request.current=null;let result:{file?:DocumentFile;error?:{message:string}};try{result=JSON.parse(xhr.responseText);}catch{setError("The upload could not be completed. Try again.");return;}if(xhr.status>=200&&xhr.status<300&&result.file){setFile(result.file);onChange(result.file.id);}else setError(result.error?.message||"The upload could not be completed. Try again.");};
  xhr.onerror=()=>{request.current=null;setError("The upload was interrupted. Check your connection and try again.");setProgress(null);};xhr.ontimeout=xhr.onerror;xhr.onabort=()=>{request.current=null;setProgress(null);};xhr.send(selected);
 };
 const applicationFile=purpose==="application_id"||purpose==="application_writing_sample";
 const help=<p className="editor-help" id={uid+"-help"}>{rule.help} {rule.extensions.join(", ").toUpperCase()} · max {rule.max} MB.</p>;
 const fileInput=<input ref={input} id={uid} type="file" accept={rule.extensions.map(e=>"."+e).join(",")+(rule.extensions.includes("jpg")?",.jpeg":"")} aria-invalid={!!error||undefined} aria-describedby={[uid+"-help",error?uid+"-error":null].filter(Boolean).join(" ")} disabled={disabled||progress!==null} onChange={e=>{if(e.target.files?.[0])upload(e.target.files[0]);e.target.value="";}}/>;
 return <div className={"private-file-field"+(applicationFile?" application-file-field":"")} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!disabled&&progress===null&&e.dataTransfer.files[0])upload(e.dataTransfer.files[0]);}}>
  <label className="document-label" htmlFor={uid}>{label||rule.label}</label>
  {!applicationFile&&help}
  {applicationFile?<div className="application-file-dropzone">{fileInput}<span aria-hidden="true"><Upload size={18} strokeWidth={1.5}/>Choose file or drag and drop</span></div>:fileInput}
  {applicationFile&&help}
  {progress!==null&&<div className="document-progress" role="status"><label htmlFor={uid+"-progress"}>Uploading {progress}%</label><progress id={uid+"-progress"} max={100} value={progress}/><button type="button" className="btn btn-ghost" onClick={()=>request.current?.abort()}>Cancel upload</button></div>}
  {file?<FileStatus file={file}/>:loading&&<p role="status">Loading file details…</p>}
  {allowRemove&&(value||removable)&&<button type="button" className="btn btn-ghost" disabled={disabled||progress!==null} onClick={()=>{onChange(null);input.current?.focus();}}>Remove file</button>}
  {error&&<div className="auth-error" role="alert"><p id={uid+"-error"}>{error}</p>{value&&progress===null&&<button type="button" className="btn btn-outline" onClick={()=>setRetry(n=>n+1)}>Retry file check</button>}</div>}
 </div>;
}
export function PrivateFileList({ids}:{ids:string[]}){
 const [files,setFiles]=useState<DocumentFile[]>([]),[error,setError]=useState("");const key=ids.join(",");
 useEffect(()=>{let active=true;setFiles([]);setError("");Promise.all(key.split(",").filter(Boolean).map(id=>accountApi<{file:DocumentFile}>("/files/"+id))).then(items=>{if(active)setFiles(items.map(x=>x.file));}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[key]);
 return <div className="document-list">{files.map(f=><FileStatus key={f.id} file={f}/>)}{error&&<p role="alert" className="auth-error">{error}</p>}</div>;
}
