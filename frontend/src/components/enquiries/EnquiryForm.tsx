"use client";
import {INBOX_ATTACHMENT_MAX_BYTES,isInternationalPhone} from '../../../../shared/enquiry-rules';
import {SettingsLeaveGuard} from "@/components/workspace/SettingsLeaveGuard";
import {LegalAcknowledgement,formLegalVersions} from "@/components/LegalAcknowledgement";
import {useConsent} from "@/components/CookieConsent";
import {PublicationContact} from '@/components/PublicationSettings';
import {readerEvent} from "@/lib/reader-events";
import Link from "next/link";
import {FileUp} from "lucide-react";
import {useEffect,useRef,useState,type ReactNode} from "react";
import type {FormOptions,InboxSource} from "@psf/contracts";
import {Challenge,useChallengeAvailability} from "@/components/auth/Challenge";
import {AccountError} from "@/lib/auth-client";
const TITLES={contact:"Send a message",corrections:"Request a correction",advertise:"Enquire about advertising",copyright:"Submit a takedown request"};
const BUTTONS={contact:"Send message",corrections:"Send correction request",advertise:"Send enquiry",copyright:"Submit request"};
function Field({prefix,name,label,help,children,required=true}:{prefix:string;name:string;label:string;help?:string;children:ReactNode;required?:boolean}){return <div className="enquiry-field" data-field={name}><label htmlFor={prefix+"-"+name}>{label}{required&&<span className="field-required" aria-hidden> *</span>}</label>{children}<small id={prefix+"-"+name+"-help"}>{help||(!required?"Optional":"")}</small></div>;}
/** Compare only user-entered values; rotating legal/challenge tokens never make an untouched form dirty. */
function enquiryValues(form:HTMLFormElement|null){if(!form)return '';return JSON.stringify(Array.from(new FormData(form).entries()).filter(([name])=>!['legalVersions','websiteTrap','cf-turnstile-response'].includes(name)).map(([name,value])=>[name,typeof value==='string'?value:value.name||value.size?{name:value.name,bytes:value.size,modified:value.lastModified}:'']));}
type EnquiryError={name:string;id:string;label:string;message:string};
function enquiryErrors(form:HTMLFormElement):EnquiryError[]{
 const result=new Map<string,EnquiryError>();
 for(const field of form.elements){
  if(!(field instanceof HTMLInputElement||field instanceof HTMLSelectElement||field instanceof HTMLTextAreaElement)||!field.name||field.validity.valid||result.has(field.name))continue;
  const caption=field.name==='reason'?field.closest('fieldset')?.querySelector('legend')?.textContent:field.labels?.[0]?.textContent;
  result.set(field.name,{name:field.name,id:field.id,label:caption?.replace(/\s*\*\s*$/,'').trim()||'Privacy acknowledgement',message:field.validationMessage});
 }
 return [...result.values()];
}
/** A source-shaped drop target backed by the real labelled native file input. */
function SupportingFile({fileName,...inputProps}:React.InputHTMLAttributes<HTMLInputElement>&{fileName:string}){
 const input=useRef<HTMLInputElement>(null),[dragging,setDragging]=useState(false),[dropError,setDropError]=useState(''),dropErrorId=inputProps.id+'-drop-error';
 useEffect(()=>{if(!fileName){input.current?.setCustomValidity('');setDropError('');}},[fileName]);
 function drop(event:React.DragEvent<HTMLLabelElement>){event.preventDefault();setDragging(false);const control=input.current;if(!control||control.matches(':disabled'))return;const files=event.dataTransfer.files;if(files.length!==1){setDropError('Choose one supporting file.');control.setCustomValidity('Choose one supporting file.');return;}control.setCustomValidity('');setDropError('');control.files=files;control.dispatchEvent(new Event('change',{bubbles:true}));}
 return <><label className={'enquiry-file-drop'+(dragging?' is-dragging':'')} onDragOver={event=>{event.preventDefault();if(!input.current?.matches(':disabled'))setDragging(true);}} onDragLeave={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))setDragging(false);}} onDrop={drop}>
  <input {...inputProps} ref={input} type="file" aria-invalid={dropError?true:inputProps["aria-invalid"]} aria-describedby={[inputProps["aria-describedby"],dropError?dropErrorId:""].filter(Boolean).join(" ")||undefined} onChange={event=>{event.currentTarget.setCustomValidity('');setDropError('');inputProps.onChange?.(event);}}/>
  <span className="enquiry-file-icon"><FileUp size={24} aria-hidden/></span><span className="enquiry-file-copy">Drop a file here or browse{fileName&&<span className="enquiry-file-name" aria-live="polite">{fileName}</span>}</span>
 </label>{dropError&&<div><p id={dropErrorId} role="alert" className="field-error">{dropError}</p><button type="button" className="enquiry-remove" disabled={inputProps.disabled} onClick={()=>{const control=input.current;if(!control)return;control.value="";control.setCustomValidity("");setDropError("");control.dispatchEvent(new Event("change",{bubbles:true}));control.focus();}}>Clear file selection</button></div>}</>;
}
export function EnquiryForm({source,options,itemUrl="",reason="",showPublicEmail=true}:{source:InboxSource;options:FormOptions;itemUrl?:string;reason?:string;showPublicEmail?:boolean}){
 const challengeUnavailable=useChallengeAvailability();
 const {editorialPreview:preview,allowed}=useConsent();
 const form=useRef<HTMLFormElement>(null),feedback=useRef<HTMLDivElement>(null),key=useRef(""),baseline=useRef("");
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[field,setField]=useState(""),[done,setDone]=useState(""),[attempt,setAttempt]=useState(0),[fileName,setFileName]=useState(""),[dirty,setDirty]=useState(false),[conflict,setConflict]=useState(false);
 const [validation,setValidation]=useState<EnquiryError[]>([]);
 useEffect(()=>{key.current=crypto.randomUUID();baseline.current=enquiryValues(form.current);setReady(true);},[]);
 useEffect(()=>{if(!error&&!done)return;const element=field?form.current?.querySelector<HTMLElement>(`[name="${field.replace(/[^a-zA-Z0-9_-]/g,"")}"]`):null;if(element){element.focus();element.scrollIntoView({block:"center",behavior:"instant"});}else feedback.current?.focus();},[error,field,done]);
 const invalid=(name:string)=>field===name||validation.some(issue=>issue.name===name);
 function props(name:string){return {disabled:preview,id:source+"-"+name,name,"aria-invalid":invalid(name)||undefined,"aria-describedby":source+"-"+name+"-help"+(invalid(name)?" "+source+"-error":"")};}

 function updateDirty(){setDirty(enquiryValues(form.current)!==baseline.current);}
 function reset(){form.current?.reset();key.current=crypto.randomUUID();setDone("");setError("");setField("");setValidation([]);setDirty(false);setFileName("");setConflict(false);setAttempt(a=>a+1);requestAnimationFrame(()=>form.current?.querySelector<HTMLElement>('input:not([type="hidden"])')?.focus());}
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(preview||busy||!ready||conflict)return;
  const current=e.currentTarget;setError("");setField("");
  const issues=enquiryErrors(current);
  setValidation(issues);
  if(issues.length){requestAnimationFrame(()=>feedback.current?.focus());return;}
  const values=new FormData(current),get=(name:string)=>String(values.get(name)||"");
  const fields:Record<string,unknown>=source==="copyright"?{name:get("name"),email:get("email"),owner:get("owner"),itemUrl:get("itemUrl"),originalUrl:get("originalUrl"),message:get("message"),goodFaith:values.has("goodFaith"),signature:get("signature")}:{firstName:get("firstName"),lastName:get("lastName"),email:get("email"),message:get("message"),...source==="contact"?{reason:get("reason"),subject:get("subject"),consent:values.has("consent")}:source==="corrections"?{itemUrl:get("itemUrl"),suggestion:get("suggestion"),supportingUrl:get("supportingUrl")}:{phone:get("phone"),company:get("company"),website:get("website"),industry:get("industry"),consent:values.has("consent")}};
  if(source==='advertise'&&!isInternationalPhone(String(fields.phone))){setField('phone');setError('Use an international phone number starting with + and containing 7–15 digits.');return;}
  const file=values.get("file");if(file instanceof File&&file.size>INBOX_ATTACHMENT_MAX_BYTES){setField("file");setError("Choose a PDF, JPG or PNG file no larger than 10 MB.");return;}
  const body=new FormData();body.set("payload",JSON.stringify({source,fields,legalVersions:formLegalVersions(values),requestId:key.current,challengeToken:get("cf-turnstile-response")||undefined,websiteTrap:get("websiteTrap")}));if(file instanceof File&&file.size)body.set("file",file);
  setBusy(true);
  try{
   const response=await fetch("/api/v1/inbox",{method:"POST",body,credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(30000)}),result=await response.json().catch(()=>null);
   if(!response.ok)throw new AccountError(result?.error?.code||"failed",result?.error?.message||"Your message could not be sent. Try again.",result?.error?.field);
   if(typeof result?.message!=="string")throw new Error("We couldn’t confirm receipt. Please try again.");
   setDone(result.message);setDirty(false);if(allowed("analytics"))readerEvent("form_submit",source);
  }catch(e){setError(e instanceof AccountError?e.message:"We couldn’t confirm receipt. Check your connection and try again; the same message will not be submitted twice.");if(e instanceof AccountError){if(e.field==="legalVersions")window.dispatchEvent(new Event("psf-legal-changed"));setField(e.field?.replace(/^fields\./,"")||"");setConflict(e.code==="conflict"&&!e.field);}setAttempt(a=>a+1);}finally{setBusy(false);}
 }
 return <><SettingsLeaveGuard dirty={!!(dirty&&!done||busy)}/><section className="enquiry-section" id="message" aria-labelledby={source+"-form-title"}><h2 id={source+"-form-title"}>{TITLES[source]}</h2>{showPublicEmail&&<PublicationContact source={source}/>}{done?<div ref={feedback} tabIndex={-1} className="enquiry-success" role="status"><h3>Request received</h3><p>{done}</p><button type="button" className="btn btn-outline" onClick={reset}>Send another message</button></div>:<>
  <p className={source==="copyright"?"enquiry-intro":"sr-only"}>Fields marked with an asterisk (*) are required.</p>
  {preview&&<p role="status">Forms are disabled in this draft preview.</p>}
  <form ref={form} method="post" className="enquiry-form" noValidate onSubmit={submit} onChange={()=>{updateDirty();if(validation.length&&form.current)setValidation(enquiryErrors(form.current));}} aria-busy={busy||!ready}>
   {(error||validation.length>0)&&<div ref={feedback} className="enquiry-error" role="alert" tabIndex={-1} id={source+"-error"}><strong>Please check your message</strong>{error&&<p>{error}</p>}{validation.length>0&&<ul className="mt-2 space-y-1">{validation.map(issue=><li key={issue.name}>{issue.id?<a className="underline" href={'#'+issue.id} onClick={event=>{event.preventDefault();const input=document.getElementById(issue.id);input?.focus();input?.scrollIntoView({block:'center'});}}>{issue.label}</a>:issue.label}{': '}{issue.message}</li>)}</ul>}{conflict&&<button type="button" className="btn btn-outline" onClick={()=>{key.current=crypto.randomUUID();setConflict(false);setError("");}}>Start a new message with these details</button>}</div>}
   <fieldset disabled={busy||preview} className="enquiry-inputs"><legend className="sr-only">{TITLES[source]}</legend>
   {source==="copyright"?<Field prefix={source} name="name" label="Your name"><input {...props("name")} autoComplete="name" required minLength={2} maxLength={101}/></Field>:<div className="enquiry-pair"><Field prefix={source} name="firstName" label="First name" help="2 to 50 characters"><input {...props("firstName")} autoComplete="given-name" required minLength={2} maxLength={50}/></Field><Field prefix={source} name="lastName" label="Last name" help="2 to 50 characters"><input {...props("lastName")} autoComplete="family-name" required minLength={2} maxLength={50}/></Field></div>}
   <Field prefix={source} name="email" label={source==="advertise"?"Work email":"Email"}><input {...props("email")} type="email" autoComplete="email" required maxLength={254}/></Field>
   {source==="contact"&&<><fieldset className="enquiry-reasons" aria-invalid={invalid('reason')||undefined} aria-describedby={source+'-reason-help'+(invalid('reason')?' '+source+'-error':'')}><legend>Reason for contact<span className="field-required" aria-hidden> *</span></legend><div>{options.reasons.map((value,i)=><label key={value}><input {...props('reason')} id={source+'-reason-'+i} className="sr-only" type="radio" value={value} required defaultChecked={reason===value}/><span>{value}</span></label>)}</div><small id={source+'-reason-help'}>Choose the closest reason for your message.</small></fieldset><Field prefix={source} name="subject" label="Subject" help="5 to 120 characters"><input {...props("subject")} required minLength={5} maxLength={120}/></Field></>}
   {source==="advertise"&&<>
    <Field prefix={source} name="phone" label="Phone" help="Include your country code, for example +92. Use 7–15 digits."><input {...props("phone")} type="tel" autoComplete="tel" placeholder="+92" required minLength={7} maxLength={30}/></Field>
    <Field prefix={source} name="company" label="Company or brand"><input {...props("company")} autoComplete="organization" required minLength={2} maxLength={160}/></Field>
    <Field prefix={source} name="website" label="Website" required={false}><input {...props("website")} type="url" maxLength={2000} placeholder="https://"/></Field>
    <Field prefix={source} name="industry" label="Industry" help="2 to 120 characters"><input {...props("industry")} required minLength={2} maxLength={120} placeholder="For example, Banking, Education or Telecoms"/></Field>
   </>}
   {source==="copyright"&&<Field prefix={source} name="owner" label="Copyright owner"><input {...props("owner")} required minLength={2} maxLength={200}/></Field>}
   {(source==="corrections"||source==="copyright")&&<Field prefix={source} name="itemUrl" label="URL of PSF content" help="The full web address of the PSF publication"><input {...props("itemUrl")} type="url" defaultValue={itemUrl} placeholder="https://forumstrategic.com/…" required maxLength={2000}/></Field>}
   {source==="copyright"&&<Field prefix={source} name="originalUrl" label="URL of the original work"><input {...props("originalUrl")} type="url" required maxLength={2000}/></Field>}
   <Field prefix={source} name="message" label={source==="corrections"?"What is incorrect":source==="advertise"?"Message":source==="copyright"?"Description":"Message"} help={"20 to "+(["contact","copyright"].includes(source)?"3,000":"2,000")+" characters"}><textarea {...props("message")} required minLength={20} maxLength={["contact","copyright"].includes(source)?3000:2000} rows={source==="corrections"?4:source==="advertise"?5:6}/></Field>
   {source==="corrections"&&<><Field prefix={source} name="suggestion" label="Suggested correction and source" required={false} help="Optional · up to 2,000 characters"><textarea {...props("suggestion")} rows={3} maxLength={2000}/></Field><Field prefix={source} name="supportingUrl" label="Supporting link" required={false} help="Provide a link or attach a file below"><input {...props("supportingUrl")} type="url" maxLength={2000}/></Field><Field prefix={source} name="file" label="Supporting file" required={false} help="Optional · PDF, JPG or PNG, up to 10 MB. Files are security-checked before staff can open them."><SupportingFile {...props("file")} fileName={fileName} accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={e=>setFileName(e.target.files?.[0]?.name||"")}/>{fileName&&<button type="button" className="enquiry-remove" onClick={()=>{const input=form.current?.elements.namedItem("file") as HTMLInputElement;input.value="";input.setCustomValidity("");setFileName("");updateDirty();requestAnimationFrame(()=>input.focus());}}>Remove file</button>}</Field></>}

   {source==="copyright"&&<><label className="enquiry-check"><input {...props("goodFaith")} type="checkbox" required/><span>I have a good-faith belief that the disputed use is not authorised by the rights owner, their agent or the law, and that the information in this request is accurate.</span></label><small id={source+"-goodFaith-help"}>You must be the rights owner or authorised to act for them.</small><Field prefix={source} name="signature" label="Electronic signature" help="Type your full name"><input {...props("signature")} required minLength={2} maxLength={101}/></Field></>}
   {(source==="contact"||source==="advertise")&&<><LegalAcknowledgement name="consent" mode={source==='advertise'?'terms_privacy':'privacy'} disabled={preview||busy} invalid={invalid("consent")} describedBy={source+"-consent-help"+(invalid("consent")?" "+source+"-error":"")}/><small id={source+"-consent-help"}>This does not subscribe you to marketing emails.</small></>}
   {(source==="corrections"||source==="copyright")&&<LegalAcknowledgement mode="privacy" noticeOnly/>}
   {(source==="corrections"||source==="copyright")&&<p className="enquiry-privacy">Your request and supporting material are shared with authorised staff for review. Read our <Link href="/privacy" target="_blank">Privacy Policy</Link>.</p>}
   <div className="enquiry-trap" aria-hidden="true"><label>Leave this empty<input name="websiteTrap" tabIndex={-1} autoComplete="off"/></label></div>
   {!preview&&<Challenge attempt={attempt} action={`form-${source}`}/>}
   </fieldset>
   <div className="enquiry-actions"><button className="btn btn-primary" disabled={preview||!ready||busy||conflict||challengeUnavailable}>{busy?"Sending…":BUTTONS[source]}</button></div>
  </form></>}
 </section></>;
}
