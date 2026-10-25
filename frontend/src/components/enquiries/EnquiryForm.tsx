"use client";
import {SettingsLeaveGuard} from "@/components/workspace/SettingsLeaveGuard";
import {LegalAcknowledgement,formLegalVersions} from "@/components/LegalAcknowledgement";
import {useConsent} from "@/components/CookieConsent";
import {PublicationContact} from '@/components/PublicationSettings';
import {readerEvent} from "@/lib/reader-events";
import Link from "next/link";
import {useEffect,useRef,useState,type ReactNode} from "react";
import type {FormOptions,InboxSource} from "@psf/contracts";
import {Challenge,challengeUnavailable} from "@/components/auth/Challenge";
import {AccountError} from "@/lib/auth-client";
const TITLES={contact:"Send a message",corrections:"Request a correction",advertise:"Enquiry form",copyright:"Submit a takedown request"};
const BUTTONS={contact:"Send message",corrections:"Send correction request",advertise:"Send enquiry",copyright:"Submit request"};
function Field({prefix,name,label,help,children,required=true}:{prefix:string;name:string;label:string;help?:string;children:ReactNode;required?:boolean}){return <div className="enquiry-field"><label htmlFor={prefix+"-"+name}>{label}{required&&<span aria-hidden> *</span>}</label>{children}<small id={prefix+"-"+name+"-help"}>{help||(!required?"Optional":"")}</small></div>;}
export function EnquiryForm({source,options,itemUrl="",reason=""}:{source:InboxSource;options:FormOptions;itemUrl?:string;reason?:string}){
 const {measurementDisabled:preview}=useConsent();
 const form=useRef<HTMLFormElement>(null),feedback=useRef<HTMLDivElement>(null),key=useRef("");
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[field,setField]=useState(""),[done,setDone]=useState(""),[attempt,setAttempt]=useState(0),[fileName,setFileName]=useState(""),[dirty,setDirty]=useState(false),[conflict,setConflict]=useState(false);
 useEffect(()=>{key.current=crypto.randomUUID();setReady(true);},[]);
 useEffect(()=>{if(!error&&!done)return;const element=field?form.current?.querySelector<HTMLElement>(`[name="${field.replace(/[^a-zA-Z0-9_-]/g,"")}"]`):null;if(element){element.focus();element.scrollIntoView({block:"center",behavior:"instant"});}else feedback.current?.focus();},[error,field,done]);
 function props(name:string){return {disabled:preview,id:source+"-"+name,name,"aria-invalid":field===name||undefined,"aria-describedby":source+"-"+name+"-help"+(field===name?" "+source+"-error":"")};}

 function reset(){form.current?.reset();key.current=crypto.randomUUID();setDone("");setError("");setField("");setDirty(false);setFileName("");setConflict(false);setAttempt(a=>a+1);requestAnimationFrame(()=>form.current?.querySelector<HTMLElement>('input:not([type="hidden"])')?.focus());}
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(preview||busy||!ready||conflict)return;
  const current=e.currentTarget;setError("");setField("");
  const invalid=Array.from(current.elements).find(e=>e instanceof HTMLInputElement||e instanceof HTMLSelectElement||e instanceof HTMLTextAreaElement? !e.validity.valid:false) as HTMLInputElement|undefined;
  if(invalid){setField(invalid.name);setError(invalid.validationMessage);return;}
  const values=new FormData(current),get=(name:string)=>String(values.get(name)||"");
  const fields:Record<string,unknown>=source==="copyright"?{name:get("name"),email:get("email"),owner:get("owner"),itemUrl:get("itemUrl"),originalUrl:get("originalUrl"),message:get("message"),goodFaith:values.has("goodFaith"),signature:get("signature")}:{firstName:get("firstName"),lastName:get("lastName"),email:get("email"),message:get("message"),...source==="contact"?{reason:get("reason"),subject:get("subject"),consent:values.has("consent")}:source==="corrections"?{itemUrl:get("itemUrl"),suggestion:get("suggestion"),supportingUrl:get("supportingUrl")}:{phone:get("phone"),company:get("company"),website:get("website"),industry:get("industry"),placements:values.getAll("placements"),start:get("start"),duration:get("duration"),mediaKit:values.has("mediaKit"),consent:values.has("consent")}};
  if(source==="advertise"&&!(fields.placements as string[]).length){setField("placements");setError("Choose at least one placement.");return;}
  const file=values.get("file");if(file instanceof File&&file.size>5*1024*1024){setField("file");setError("Choose a PDF, JPG or PNG file no larger than 5 MB.");return;}
  const body=new FormData();body.set("payload",JSON.stringify({source,fields,legalVersions:formLegalVersions(values),requestId:key.current,challengeToken:get("cf-turnstile-response")||undefined,websiteTrap:get("websiteTrap")}));if(file instanceof File&&file.size)body.set("file",file);
  setBusy(true);
  try{
   const response=await fetch("/api/v1/inbox",{method:"POST",body,credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(30000)}),result=await response.json().catch(()=>null);
   if(!response.ok)throw new AccountError(result?.error?.code||"failed",result?.error?.message||"Your message could not be sent. Try again.",result?.error?.field);
   if(typeof result?.message!=="string")throw new Error("We couldn’t confirm receipt. Please try again.");
   setDone(result.message);setDirty(false);readerEvent("form_submit",source);
  }catch(e){setError(e instanceof AccountError?e.message:"We couldn’t confirm receipt. Check your connection and try again; the same message will not be submitted twice.");if(e instanceof AccountError){if(e.field==="legalVersions")window.dispatchEvent(new Event("psf-legal-changed"));setField(e.field?.replace(/^fields\./,"")||"");setConflict(e.code==="conflict"&&!e.field);}setAttempt(a=>a+1);}finally{setBusy(false);}
 }
 return <><SettingsLeaveGuard dirty={!!(dirty&&!done||busy)}/><section className="enquiry-section" id="message" aria-labelledby={source+"-form-title"}><h2 id={source+"-form-title"}>{TITLES[source]}</h2><PublicationContact source={source}/>{done?<div ref={feedback} tabIndex={-1} className="enquiry-success" role="status"><h3>Request received</h3><p>{done}</p><button type="button" className="btn btn-outline" onClick={reset}>Send another message</button></div>:<>
  <p className="enquiry-intro">Fields marked with an asterisk (*) are required.</p>
  {preview&&<p role="status">Forms are disabled in this draft preview.</p>}
  <form ref={form} method="post" className="enquiry-form" noValidate onSubmit={submit} onChange={()=>setDirty(true)} aria-busy={busy}>
   {error&&<div ref={feedback} className="enquiry-error" role="alert" tabIndex={-1} id={source+"-error"}><strong>Please check your message</strong><p>{error}</p>{conflict&&<button type="button" className="btn btn-outline" onClick={()=>{key.current=crypto.randomUUID();setConflict(false);setError("");}}>Start a new message with these details</button>}</div>}
   <fieldset disabled={busy||preview} className="enquiry-inputs"><legend className="sr-only">{TITLES[source]}</legend>
   {source==="copyright"?<Field prefix={source} name="name" label="Your name"><input {...props("name")} autoComplete="name" required minLength={2} maxLength={101}/></Field>:<div className="enquiry-pair"><Field prefix={source} name="firstName" label="First name" help="2 to 50 characters"><input {...props("firstName")} autoComplete="given-name" required minLength={2} maxLength={50}/></Field><Field prefix={source} name="lastName" label="Last name" help="2 to 50 characters"><input {...props("lastName")} autoComplete="family-name" required minLength={2} maxLength={50}/></Field></div>}
   <Field prefix={source} name="email" label={source==="advertise"?"Work email":"Email"}><input {...props("email")} type="email" autoComplete="email" required maxLength={254}/></Field>
   {source==="contact"&&<><Field prefix={source} name="reason" label="Reason for contact"><select {...props("reason")} required defaultValue={reason}><option value="" disabled>Select a reason</option>{options.reasons.map(v=><option key={v}>{v}</option>)}</select></Field><Field prefix={source} name="subject" label="Subject" help="5 to 120 characters"><input {...props("subject")} required minLength={5} maxLength={120}/></Field></>}
   {source==="advertise"&&<>
    <Field prefix={source} name="phone" label="Phone" required={false} help="Optional · include your country code, for example +92"><input {...props("phone")} type="tel" autoComplete="tel" maxLength={30}/></Field>
    <Field prefix={source} name="company" label="Company / brand"><input {...props("company")} autoComplete="organization" required minLength={2} maxLength={160}/></Field>
    <Field prefix={source} name="website" label="Website" required={false}><input {...props("website")} type="url" maxLength={2000} placeholder="https://"/></Field>
    <Field prefix={source} name="industry" label="Industry"><select {...props("industry")} required defaultValue=""><option value="" disabled>Select an industry</option>{options.industries.map(v=><option key={v}>{v}</option>)}</select></Field>
    <fieldset className="enquiry-choices" aria-describedby={field==="placements"?source+"-error":undefined}><legend>Interested placements <span aria-hidden>*</span></legend>{options.placements.length?options.placements.map(p=><label key={p.key}><input type="checkbox" name="placements" value={p.key} aria-invalid={field==="placements"||undefined}/><span>{p.name}</span></label>):<p>No placements are currently available for enquiries.</p>}</fieldset>
    <div className="enquiry-pair"><Field prefix={source} name="start" label="Approximate campaign start" required={false}><input {...props("start")} type="date"/></Field><Field prefix={source} name="duration" label="Duration" required={false}><select {...props("duration")} defaultValue=""><option value="">Not sure yet</option>{["1 week","2 weeks","1 month","3 months","Longer"].map(v=><option key={v}>{v}</option>)}</select></Field></div>
   </>}
   {source==="copyright"&&<Field prefix={source} name="owner" label="Copyright owner"><input {...props("owner")} required minLength={2} maxLength={200}/></Field>}
   {(source==="corrections"||source==="copyright")&&<Field prefix={source} name="itemUrl" label="URL of PSF content" help="The full web address of the PSF publication"><input {...props("itemUrl")} type="url" defaultValue={itemUrl} required maxLength={2000}/></Field>}
   {source==="copyright"&&<Field prefix={source} name="originalUrl" label="URL of the original work"><input {...props("originalUrl")} type="url" required maxLength={2000}/></Field>}
   <Field prefix={source} name="message" label={source==="corrections"?"What is incorrect":source==="advertise"?"Message / objectives":source==="copyright"?"Description":"Message"} help={"20 to "+(["contact","copyright"].includes(source)?"3,000":"2,000")+" characters"}><textarea {...props("message")} required minLength={20} maxLength={["contact","copyright"].includes(source)?3000:2000} rows={6}/></Field>
   {source==="corrections"&&<><Field prefix={source} name="suggestion" label="Suggested correction and source" required={false} help="Optional · up to 2,000 characters"><textarea {...props("suggestion")} rows={4} maxLength={2000}/></Field><Field prefix={source} name="supportingUrl" label="Supporting link" required={false} help="Provide a link or attach a file below"><input {...props("supportingUrl")} type="url" maxLength={2000}/></Field><Field prefix={source} name="file" label="Supporting file" required={false} help="Optional · PDF, JPG or PNG, up to 5 MB. Files are security-checked before staff can open them."><input {...props("file")} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={e=>setFileName(e.target.files?.[0]?.name||"")}/>{fileName&&<button type="button" className="enquiry-remove" onClick={()=>{const input=form.current?.elements.namedItem("file") as HTMLInputElement;input.value="";setFileName("");}}>Remove file</button>}</Field></>}
   {source==="advertise"&&<label className="enquiry-check"><input name="mediaKit" type="checkbox"/><span>Send me the media kit, when available</span></label>}
   {source==="copyright"&&<><label className="enquiry-check"><input {...props("goodFaith")} type="checkbox" required/><span>I have a good-faith belief that the disputed use is not authorised by the rights owner, their agent or the law, and that the information in this request is accurate.</span></label><small id={source+"-goodFaith-help"}>You must be the rights owner or authorised to act for them.</small><Field prefix={source} name="signature" label="Electronic signature" help="Type your full name"><input {...props("signature")} required minLength={2} maxLength={101}/></Field></>}
   {(source==="contact"||source==="advertise")&&<><LegalAcknowledgement name="consent" mode="privacy" disabled={preview||busy} invalid={field==="consent"} describedBy={source+"-consent-help"+(field==="consent"?" "+source+"-error":"")}/><small id={source+"-consent-help"}>This does not subscribe you to marketing emails.</small></>}
   {(source==="corrections"||source==="copyright")&&<LegalAcknowledgement mode="privacy" noticeOnly/>}
   {(source==="corrections"||source==="copyright")&&<p className="enquiry-privacy">Your request and supporting material are shared with authorised staff for review. Read our <Link href="/privacy" target="_blank">Privacy Policy</Link>.</p>}
   <div className="enquiry-trap" aria-hidden="true"><label>Leave this empty<input name="websiteTrap" tabIndex={-1} autoComplete="off"/></label></div>
   {!preview&&<Challenge attempt={attempt} action={`form-${source}`}/>}
   </fieldset>
   <div className="enquiry-actions"><button className="btn btn-primary" disabled={preview||!ready||busy||conflict||challengeUnavailable||source==="advertise"&&!options.placements.length}>{busy?"Sending…":BUTTONS[source]}</button></div>
  </form></>}
 </section></>;
}
