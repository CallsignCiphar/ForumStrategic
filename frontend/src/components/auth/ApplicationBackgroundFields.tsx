"use client";
import {useEffect,useId,useRef,useState,type ReactNode} from 'react';
import Link from 'next/link';
import {Lock} from 'lucide-react';
import {ProfileLinksEditor} from '@/components/workspace/ProfileLinksEditor';
import {PHOTO_PLATFORMS,PHOTO_DECLARATIONS} from '../../../../shared/contributor-tracks';
import type {ProfileLink} from '../../../../shared/profile-links';
import {PrivateFileField} from '@/components/workspace/PrivateFileField';
import type {ApplicationRecord as Application,ApplicationProfile} from '@/lib/applications';
function ApplicationSection({title,active,children,grouped=false}:{title:string;active:boolean;children:ReactNode;grouped?:boolean}){
 if(active) return <section className="workspace-panel application-panel"><h2>{title}</h2>{children}</section>;
 return grouped?<fieldset className="min-w-0 space-y-5"><legend className="text-[13px] font-semibold uppercase tracking-wider text-ink-600 mb-4">{title}</legend>{children}</fieldset>:<>{children}</>;
}
export function AccountField({label,hint,error,...props}:{label:string;hint?:ReactNode;error?:string}&React.InputHTMLAttributes<HTMLInputElement>){
 const id=useId(),hintId=id+"-hint",errorId=id+"-error";
 return <div className="auth-field"><label htmlFor={id}>{label}{props.required&&<span aria-hidden className="text-danger-700"> *</span>}</label><input {...props} id={id} aria-invalid={!!error||undefined} aria-describedby={[hint?hintId:null,error?errorId:null].filter(Boolean).join(" ")||undefined}/>{hint&&<small id={hintId}>{hint}</small>}{error&&<small id={errorId} className="field-error">{error}</small>}</div>;
}

function ApplicationTextarea({label,hint,error,...props}:{label:string;hint:string;error?:string}&React.TextareaHTMLAttributes<HTMLTextAreaElement>){
 const id=useId(),hintId=id+"-hint",errorId=id+"-error",counterId=id+"-counter",[length,setLength]=useState(String(props.defaultValue||props.value||'').length);
 const short=!!props.minLength&&length>0&&length<props.minLength,feedback=error||(short?`Please write at least ${props.minLength} characters.`:undefined);
 return <div className="auth-field"><label htmlFor={id}>{label}{props.required&&<span aria-hidden className="text-danger-700"> *</span>}</label><textarea {...props} id={id} onChange={event=>{setLength(event.currentTarget.value.length);props.onChange?.(event);}} aria-invalid={!!feedback||undefined} aria-describedby={[hintId,props.maxLength?counterId:null,feedback?errorId:null].filter(Boolean).join(" ")}/><div className="auth-counted-meta"><small id={hintId}>{hint}</small>{props.maxLength&&<small id={counterId}>{length.toLocaleString('en-GB')} / {props.maxLength.toLocaleString('en-GB')}</small>}</div>{feedback&&<small id={errorId} className="field-error">{feedback}</small>}</div>;
}

function WritingSampleField({application,disabled,onUploading,onEdited}:{application:Application;disabled:boolean;onUploading:(busy:boolean)=>void;onEdited:()=>void}){
 const [id,setId]=useState<string|null>(typeof application.details.writingSampleFileId==='string'?application.details.writingSampleFileId:null);
 return <><input type="hidden" name="writingSampleFileId" value={id||""}/><PrivateFileField purpose="application_writing_sample" value={id} onChange={value=>{setId(value);onEdited();}} disabled={disabled} onUploading={onUploading}/></>;
}

function ApplicationLinks({name,label,initial,disabled,onEdited,error}:{name:string;label:string;initial:string[];disabled:boolean;onEdited:()=>void;error?:string}){
 const [rows,setRows]=useState(()=>initial.length?initial.slice(0,3).map((value,id)=>({id,value})):[{id:0,value:""}]),nextId=useRef(3),inputs=useRef(new Map<number,HTMLInputElement>()),pendingFocus=useRef<number|null>(null),hintId=useId(),errorId=useId();
 useEffect(()=>{if(pendingFocus.current!==null){inputs.current.get(pendingFocus.current)?.focus();pendingFocus.current=null;}},[rows]);
 return <fieldset className="auth-link-fields"><legend>{label}</legend><small id={hintId}>Optional · Up to 3 complete http or https URLs.</small>{rows.map((row,index)=><div className="auth-link-row" key={row.id}><input ref={el=>{if(el)inputs.current.set(row.id,el);else inputs.current.delete(row.id);}} name={name} type="url" maxLength={1000} value={row.value} onChange={e=>setRows(current=>current.map(r=>r.id===row.id?{...r,value:e.target.value}:r))} disabled={disabled} aria-label={label+" "+(index+1)} aria-invalid={!!error||undefined} aria-describedby={[hintId,error?errorId:null].filter(Boolean).join(" ")} placeholder="https://"/>{rows.length>1&&<button className="text-button" type="button" disabled={disabled} onClick={()=>{onEdited();pendingFocus.current=rows[index-1]?.id??rows[index+1]?.id??null;setRows(current=>current.filter(r=>r.id!==row.id));}}>Remove<span className="sr-only"> {label.toLowerCase()} {index+1}</span></button>}</div>)}{rows.length<3&&<button type="button" className="text-button" disabled={disabled} onClick={()=>{const id=nextId.current++;pendingFocus.current=id;setRows(current=>[...current,{id,value:""}]);}}>Add another</button>}{error&&<small id={errorId} className="field-error">{error}</small>}</fieldset>;
}

function ResearchFields({application,onUploading,disabled,onEdited,fieldError,registeredProfile,sectioned=false}:{application:Application;registeredProfile?:ApplicationProfile;sectioned?:boolean;onUploading:(busy:boolean)=>void;disabled:boolean;onEdited:()=>void;fieldError:(name:string)=>string|undefined}) {
 const legacy=application.applicationModel!=='november_2026';
 const d=application.details,profile=registeredProfile||application.profile,[institution,setInstitution]=useState(String(d.institution||"")),[idFileId,setIdFileId]=useState<string|null>(typeof d.idFileId==="string"?d.idFileId:null),[graduation,setGraduation]=useState(String(d.graduationStatus||"enrolled")),[year,setYear]=useState(d.graduationYear?String(d.graduationYear):""),[registration,setRegistration]=useState(String(d.registrationNumber||""));
 const graduationId=useId(),yearId=useId(),graduationError=fieldError("graduationStatus"),yearError=fieldError("graduationYear"),lastYear=new Date().getFullYear()+(graduation==="enrolled"?15:0),firstYear=!legacy&&graduation==="enrolled"?new Date().getFullYear():1950;
 const selectedYear=year&&Number(year)>=firstYear&&Number(year)<=lastYear?year:"";
 const locked=<span className="inline-flex items-center gap-1"><Lock className="size-3.5 shrink-0" aria-hidden />From your account details</span>;
 return <><ApplicationSection active={sectioned} grouped title="Institution and qualifications">
  <div className="grid sm:grid-cols-2 gap-5">
  <AccountField label="Institution / University name" name="institution" error={fieldError("institution")} required maxLength={160} readOnly={!legacy||!!profile.institution} value={profile.institution||institution} onChange={e=>setInstitution(e.target.value)} hint={!legacy||!!profile.institution?locked:undefined}/>
  <AccountField label="Designation" name="designation" error={fieldError("designation")} readOnly value={profile.designation} hint={locked}/>
  <AccountField label="Department / Faculty" name="department" error={fieldError("department")} maxLength={120} defaultValue={String(d.department||"")} hint="Optional · Up to 120 characters"/>
  <AccountField label="Programme / Degree" name="programme" error={fieldError("programme")} required maxLength={120} list="application-programmes" placeholder="For example, MPhil, International Relations" defaultValue={String(d.programme||"")} hint="Up to 120 characters"/>
  </div>
  <datalist id="application-programmes">{["BS, International Relations","MPhil, International Relations","PhD, Strategic Studies"].map(value=><option key={value} value={value}/>)}</datalist>
  <fieldset className="auth-graduation" aria-describedby={graduationError?graduationId+"-error":undefined}><legend>Graduation status</legend>{[["enrolled","Currently enrolled"],["graduated","Graduated"],["professional","Not applicable (faculty / professional)"]].map(([value,label])=><label className="auth-radio" key={value}><input type="radio" name="graduationStatus" value={value} checked={graduation===value} disabled={disabled} required aria-invalid={!!graduationError||undefined} onChange={()=>setGraduation(value)}/><span>{label}</span></label>)}{graduationError&&<small id={graduationId+"-error"} className="field-error">{graduationError}</small>}</fieldset>
  {graduation!=="professional"&&<><div className="auth-field"><label htmlFor={yearId}>{graduation==="enrolled"?"Expected graduation year":"Graduation year"}</label><select id={yearId} name="graduationYear" required value={selectedYear} disabled={disabled} aria-invalid={!!yearError||undefined} aria-describedby={yearError?yearId+"-error":undefined} onChange={e=>setYear(e.target.value)}><option value="">Choose a year</option>{Array.from({length:lastYear-firstYear+1},(_,i)=>lastYear-i).map(value=><option value={value} key={value}>{value}</option>)}</select>{yearError&&<small id={yearId+"-error"} className="field-error">{yearError}</small>}</div></>}
  {(legacy||graduation!=="professional")&&<AccountField label="University registration / roll number" name="registrationNumber" error={fieldError("registrationNumber")} maxLength={40} required={graduation==="enrolled"} value={registration} onChange={e=>setRegistration(e.target.value)} hint={graduation==="enrolled"?"Required for currently enrolled applicants":"Optional"}/> }
  <input type="hidden" name="idFileId" value={idFileId||""}/><PrivateFileField label="Student or institutional ID" required={!legacy} validationError={fieldError("idFileId")} purpose="application_id" value={idFileId} onChange={value=>{setIdFileId(value);onEdited();}} disabled={disabled} onUploading={onUploading}/>
  </ApplicationSection><ApplicationSection active={sectioned} grouped title="Research background">
  {legacy&&<AccountField label="ORCID iD" name="orcid" error={fieldError("orcid")} placeholder="0000-0000-0000-000X" maxLength={19} defaultValue={String(d.orcid||"")} hint="Optional · 0000-0000-0000-000X"/>}
  <ApplicationLinks name="profileUrls" label="Google Scholar / LinkedIn / profile URL" initial={d.profileUrls as string[]||[]} disabled={disabled} onEdited={onEdited} error={fieldError("profileUrls")}/>
  <ApplicationTextarea label="Research interests" name="interests" minLength={50} maxLength={1000} required defaultValue={String(d.interests||"")} hint="50–1,000 characters." error={fieldError("interests")}/>
  <ApplicationTextarea label="Why do you want to register on PSF?" name="purpose" minLength={50} maxLength={1000} required defaultValue={String(d.purpose||"")} hint="50–1,000 characters." error={fieldError("purpose")}/>
  <ApplicationTextarea label="Previous publications" name="publications" maxLength={2000} defaultValue={String(d.publications||"")} hint="Optional · Citations or links, up to 2,000 characters." error={fieldError("publications")}/>
 </ApplicationSection></>;
}

export function ApplicationBackgroundFields({application,onUploading,disabled,onEdited,fieldError,sectioned=false,registeredProfile}:{application:Application;onUploading:(busy:boolean)=>void;disabled:boolean;onEdited:()=>void;fieldError:(name:string)=>string|undefined;sectioned?:boolean;registeredProfile?:ApplicationProfile}){
 return application.track==='photographer'?<PhotographerFields application={application} disabled={disabled} onEdited={onEdited} fieldError={fieldError}/>:application.track==='research'?<ResearchFields application={application} onUploading={onUploading} disabled={disabled} onEdited={onEdited} fieldError={fieldError} sectioned={sectioned} registeredProfile={registeredProfile}/>:<>
  <ApplicationSection active={sectioned} title="About your writing"><ApplicationTextarea label="Tell us about yourself and your writing" name="statement" minLength={100} maxLength={1500} required defaultValue={String(application.details.statement||'')} hint="Your background, what you want to write about for PSF, and why. 100–1,500 characters." error={fieldError('statement')}/></ApplicationSection>
  <ApplicationSection active={sectioned} title="Previous work and links"><ApplicationLinks name="publications" label="Link to a previous publication" initial={Array.isArray(application.details.publications)?application.details.publications as string[]:[]} disabled={disabled} onEdited={onEdited} error={fieldError('publications')}/><>{application.applicationModel!=='november_2026'&&<fieldset className="application-file-field"><legend>Writing sample upload</legend><WritingSampleField application={application} disabled={disabled} onUploading={onUploading} onEdited={onEdited}/></fieldset>}</><AccountField label="Social / professional profile" name="profileUrl" type="url" maxLength={1000} defaultValue={String(application.details.profileUrl||'')} hint="Optional" error={fieldError('profileUrl')}/></ApplicationSection>
 </>;
}

function PhotographerFields({application,disabled,onEdited,fieldError}:{application:Application;disabled:boolean;onEdited:()=>void;fieldError:(name:string)=>string|undefined}){
 const initial=Array.isArray(application.details.socialLinks)?application.details.socialLinks as ProfileLink[]:[];
 return <section className="my-6 space-y-6"><p className="text-ink-600">Our team looks at your existing work before approving your account. Add the profiles where you post your photographs.</p><ProfileLinksEditor initial={initial} minimum={1} limit={4} platforms={PHOTO_PLATFORMS} legend="Your social links" error={fieldError('socialLinks')} disabled={disabled} onEdited={onEdited}/><fieldset className="rounded-2xl bg-canvas p-4 sm:p-5 space-y-4 border-0"><legend className="font-semibold">Transparency declarations</legend><p className="text-sm text-ink-500">The same declarations apply every time you upload a photograph.</p>{Object.entries(PHOTO_DECLARATIONS).map(([key,text])=><label className="auth-check" key={key}><input type="checkbox" name={key} required disabled={disabled} defaultChecked={(application.details.declarations as Record<string,boolean>|undefined)?.[key]===true} aria-invalid={!!fieldError('declarations')||undefined}/><span>{key==='contributorAgreement'?<>I agree to the <Link className="font-semibold text-brand-700 underline underline-offset-2" href="/policies/contributor-agreement" target="_blank" rel="noopener noreferrer">Contributor Agreement<span className="sr-only"> (opens in a new tab)</span></Link>.</>:text}</span></label>)}{fieldError('declarations')&&<p className="text-sm text-danger-700" role="alert">{fieldError('declarations')}</p>}</fieldset></section>;
}
