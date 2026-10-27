"use client";
import {useEffect,useId,useRef,useState,type ReactNode} from 'react';
import {PrivateFileField} from '@/components/workspace/PrivateFileField';
import type {ApplicationRecord as Application,ApplicationProfile} from '@/lib/applications';
function ApplicationSection({title,active,children}:{title:string;active:boolean;children:ReactNode}){return active?<section className="workspace-panel application-panel"><h2>{title}</h2>{children}</section>:<>{children}</>;}
export function AccountField({label,hint,error,...props}:{label:string;hint?:string;error?:string}&React.InputHTMLAttributes<HTMLInputElement>){
 const id=useId(),hintId=id+"-hint",errorId=id+"-error";
 return <div className="auth-field"><label htmlFor={id}>{label}</label><input {...props} id={id} aria-invalid={!!error||undefined} aria-describedby={[hint?hintId:null,error?errorId:null].filter(Boolean).join(" ")||undefined}/>{hint&&<small id={hintId}>{hint}</small>}{error&&<small id={errorId} className="field-error">{error}</small>}</div>;
}

function ApplicationTextarea({label,hint,error,...props}:{label:string;hint:string;error?:string}&React.TextareaHTMLAttributes<HTMLTextAreaElement>){
 const id=useId(),hintId=id+"-hint",errorId=id+"-error";
 return <div className="auth-field"><label htmlFor={id}>{label}</label><textarea {...props} id={id} aria-invalid={!!error||undefined} aria-describedby={[hintId,error?errorId:null].filter(Boolean).join(" ")}/><small id={hintId}>{hint}</small>{error&&<small id={errorId} className="field-error">{error}</small>}</div>;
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
 const d=application.details,profile=registeredProfile||application.profile,[institution,setInstitution]=useState(String(d.institution||"")),[idFileId,setIdFileId]=useState<string|null>(typeof d.idFileId==="string"?d.idFileId:null),[graduation,setGraduation]=useState(String(d.graduationStatus||"enrolled")),[year,setYear]=useState(d.graduationYear?String(d.graduationYear):""),[registration,setRegistration]=useState(String(d.registrationNumber||""));
 const graduationId=useId(),yearId=useId(),graduationError=fieldError("graduationStatus"),yearError=fieldError("graduationYear"),lastYear=new Date().getFullYear()+(graduation==="enrolled"?15:0);
 const selectedYear=year&&Number(year)>=1950&&Number(year)<=lastYear?year:"";
 return <><ApplicationSection active={sectioned} title="Institution and qualifications">
  <AccountField label="Institution / University name" name="institution" error={fieldError("institution")} required maxLength={160} readOnly={!!profile.institution} value={profile.institution||institution} onChange={e=>setInstitution(e.target.value)}/>
  <AccountField label="Designation" name="designation" error={fieldError("designation")} readOnly value={profile.designation} hint="From your account details."/>
  <AccountField label="Department / Faculty" name="department" error={fieldError("department")} maxLength={120} defaultValue={String(d.department||"")} hint="Optional · Up to 120 characters"/>
  <AccountField label="Programme / Degree" name="programme" error={fieldError("programme")} required maxLength={120} list="application-programmes" placeholder="For example, MPhil, International Relations" defaultValue={String(d.programme||"")} hint="Up to 120 characters"/>
  <datalist id="application-programmes">{["BS, International Relations","MPhil, International Relations","PhD, Strategic Studies"].map(value=><option key={value} value={value}/>)}</datalist>
  <fieldset className="auth-graduation" aria-describedby={graduationError?graduationId+"-error":undefined}><legend>Graduation status</legend>{[["enrolled","Currently enrolled"],["graduated","Graduated"],["professional","Not applicable (faculty / professional)"]].map(([value,label])=><label className="auth-radio" key={value}><input type="radio" name="graduationStatus" value={value} checked={graduation===value} disabled={disabled} required aria-invalid={!!graduationError||undefined} onChange={()=>setGraduation(value)}/><span>{label}</span></label>)}{graduationError&&<small id={graduationId+"-error"} className="field-error">{graduationError}</small>}</fieldset>
  {graduation!=="professional"&&<><div className="auth-field"><label htmlFor={yearId}>{graduation==="enrolled"?"Expected graduation year":"Graduation year"}</label><select id={yearId} name="graduationYear" required value={selectedYear} disabled={disabled} aria-invalid={!!yearError||undefined} aria-describedby={yearError?yearId+"-error":undefined} onChange={e=>setYear(e.target.value)}><option value="">Choose a year</option>{Array.from({length:lastYear-1949},(_,i)=>lastYear-i).map(value=><option value={value} key={value}>{value}</option>)}</select>{yearError&&<small id={yearId+"-error"} className="field-error">{yearError}</small>}</div></>}
  <AccountField label="University registration / roll number" name="registrationNumber" error={fieldError("registrationNumber")} maxLength={40} required={graduation==="enrolled"} value={registration} onChange={e=>setRegistration(e.target.value)} hint={graduation==="enrolled"?"Required for currently enrolled applicants":"Optional"}/>
  </ApplicationSection><ApplicationSection active={sectioned} title="Identity and professional links">
  <input type="hidden" name="idFileId" value={idFileId||""}/><PrivateFileField purpose="application_id" value={idFileId} onChange={value=>{setIdFileId(value);onEdited();}} disabled={disabled} onUploading={onUploading}/>
  <AccountField label="ORCID iD" name="orcid" error={fieldError("orcid")} placeholder="0000-0000-0000-000X" maxLength={19} defaultValue={String(d.orcid||"")} hint="Optional · 0000-0000-0000-000X"/>
  <ApplicationLinks name="profileUrls" label="Google Scholar / LinkedIn / profile URL" initial={d.profileUrls as string[]||[]} disabled={disabled} onEdited={onEdited} error={fieldError("profileUrls")}/>
  </ApplicationSection><ApplicationSection active={sectioned} title="Research background">
  <ApplicationTextarea label="Research interests" name="interests" minLength={50} maxLength={1000} required defaultValue={String(d.interests||"")} hint="50–1,000 characters." error={fieldError("interests")}/>
  <ApplicationTextarea label="Why do you want to register on PSF?" name="purpose" minLength={50} maxLength={1000} required defaultValue={String(d.purpose||"")} hint="50–1,000 characters." error={fieldError("purpose")}/>
  <ApplicationTextarea label="Previous publications" name="publications" maxLength={2000} defaultValue={String(d.publications||"")} hint="Optional · Citations or links, up to 2,000 characters." error={fieldError("publications")}/>
 </ApplicationSection></>;
}

export function ApplicationBackgroundFields({application,onUploading,disabled,onEdited,fieldError,sectioned=false,registeredProfile}:{application:Application;onUploading:(busy:boolean)=>void;disabled:boolean;onEdited:()=>void;fieldError:(name:string)=>string|undefined;sectioned?:boolean;registeredProfile?:ApplicationProfile}){
 return application.track==='research'?<ResearchFields application={application} onUploading={onUploading} disabled={disabled} onEdited={onEdited} fieldError={fieldError} sectioned={sectioned} registeredProfile={registeredProfile}/>:<>
  <ApplicationSection active={sectioned} title="About your writing"><ApplicationTextarea label="Tell us about yourself and your writing" name="statement" minLength={100} maxLength={1500} required defaultValue={String(application.details.statement||'')} hint="Your background, what you want to write about for PSF, and why. 100–1,500 characters." error={fieldError('statement')}/></ApplicationSection>
  <ApplicationSection active={sectioned} title="Previous work and links"><ApplicationLinks name="publications" label="Link to a previous publication" initial={Array.isArray(application.details.publications)?application.details.publications as string[]:[]} disabled={disabled} onEdited={onEdited} error={fieldError('publications')}/><fieldset className="application-file-field"><legend>Writing sample upload</legend><WritingSampleField application={application} disabled={disabled} onUploading={onUploading} onEdited={onEdited}/></fieldset><AccountField label="Social / professional profile" name="profileUrl" type="url" maxLength={1000} defaultValue={String(application.details.profileUrl||'')} hint="Optional" error={fieldError('profileUrl')}/></ApplicationSection>
 </>;
}
