"use client";
import {LegalAcknowledgement,formLegalVersions} from "@/components/LegalAcknowledgement";
import Link from "next/link";
import {useRouter} from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, Check, ArrowLeft } from "lucide-react";
import type { Topic } from "@psf/contracts";
import { accountApi, AccountError } from "@/lib/auth-client";
import { PasswordField } from "./PasswordField";
import { OtpCode } from "./OtpCode";
import { PrivateFileField } from "@/components/workspace/PrivateFileField";
import {SettingsLeaveGuard} from '@/components/workspace/SettingsLeaveGuard';
import {ProfilePhotoField} from '@/components/workspace/ProfilePhotoField';
import type {PreparedImageSelection} from '@psf/editor/image-upload';
import type {ProfileData} from '@/components/workspace/ProfileFields';
import { Challenge } from "./Challenge";

type Profile = { firstName: string; lastName: string; institution: string; designation: string; expertise: string[]; track: "article" | "research" };
type Application = { id: string; track: string; kind: "signup"|"role_upgrade"; status: string; version: number; profile: Profile; details: Record<string, unknown>; decisionNote: string | null; submittedAt: string | null };
type ApplicationResult = { item: Application; user: { name: string; email: string } };
const steps = ["Account", "Verify email", "About you", "Submitted"];
const date = (value: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" }).format(new Date(value));

export function SignupForm({ track, topics, statusOnly = false }: { track: "article" | "research"; topics: Topic[]; statusOnly?: boolean }) {
  const [step, setStep] = useState(0), [busy, setBusy] = useState(false), [loading, setLoading] = useState(true);
  const [documentBusy,setDocumentBusy]=useState(false),[detailsDirty,setDetailsDirty]=useState(false);
  const [photoSelection,setPhotoSelection]=useState<PreparedImageSelection|null>(null),[photoError,setPhotoError]=useState(''),[photoBusy,setPhotoBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [errorField,setErrorField]=useState("");
  const [error, setError] = useState(""), [attempt, setAttempt] = useState(0), [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState(""), [maskedEmail, setMaskedEmail] = useState(""), [countdown, setCountdown] = useState(0);
  const [application, setApplication] = useState<Application | null>(null), [user, setUser] = useState<{ name: string; email: string } | null>(null);
  const [selected, setSelected] = useState<string[]>([]), [code, setCode] = useState("");
  const [accountDraft, setAccountDraft] = useState<Record<string, string>>({});
  const otpForm = useRef<HTMLFormElement>(null), heading = useRef<HTMLHeadingElement>(null), feedback = useRef<HTMLParagraphElement>(null);
  const router=useRouter();
  const markDetailsDirty=()=>{setDetailsDirty(true);setMessage("");};
  const label = track === "research" ? "Research Writer" : "Article Writer";
  const feedbackId=useId(),expertiseHintId=useId();
  const [loadAttempt,setLoadAttempt]=useState(0),[loadError,setLoadError]=useState(""),[signupVerified,setSignupVerified]=useState(false);
  const selectedLabels=topics.flatMap(t=>[{slug:t.slug,name:t.name},...t.subtopics.map(option=>({slug:t.slug+"/"+option.slug,name:t.name+" / "+option.name}))]).filter(t=>selected.includes(t.slug)).map(t=>t.name);
  const fieldError=(name:string)=>errorField===name||errorField.startsWith(name+".")?error:undefined;
  const strength=password.length>=14&&/[A-Za-z]/.test(password)&&/[0-9]/.test(password)?3:password.length>=10&&/[A-Za-z]/.test(password)&&/[0-9]/.test(password)?2:password?1:0;
  const loadApplication = async () => {
    const result = await accountApi<ApplicationResult>(`/me/applications/${track}`);
    setApplication(result.item); setUser(result.user);
    setStep(["pending", "approved", "permanently_rejected"].includes(result.item.status) ? 3 : 2);
  };
  useEffect(() => {
    let active = true; const controller=new AbortController();
    setLoading(true);setLoadError("");
    accountApi<ApplicationResult>(`/me/applications/${track}`,"GET",undefined,controller.signal).then(result => {
      if (!active) return;
      setApplication(result.item); setUser(result.user);
      setStep(["pending", "approved", "permanently_rejected"].includes(result.item.status) ? 3 : 2);
    }).catch(err => {
      if(!active)return;
      if(err instanceof AccountError&&["unauthorized","not_found"].includes(err.code)){
        if(statusOnly)setError(err.code==="unauthorized"?"Sign in to view your application.":err.message);
      }else setLoadError((err as Error).message);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false;controller.abort(); };
  }, [track, statusOnly,loadAttempt]);
  useEffect(()=>{if(!loading&&!statusOnly&&application?.status==="pending")router.replace("/join/submitted?track="+track);},[application?.status,loading,statusOnly,router,track]);
  useEffect(() => { if (countdown <= 0) return; const timer = setTimeout(() => setCountdown(s => Math.max(0, s - 1)), 1000); return () => clearTimeout(timer); }, [countdown]);
  useEffect(() => { if (!loading) heading.current?.focus(); }, [step, loading]);
  useEffect(() => { if(error||message) feedback.current?.focus(); },[error,message]);
  useEffect(() => { if(step===1 && /^\d{6}$/.test(code) && !busy) otpForm.current?.requestSubmit(); }, [code,step]);
  const fail = (err: unknown) => { setErrorField(err instanceof AccountError?err.field||"":"");setError((err as Error).message); setBusy(false); setAttempt(a => a + 1); };

  async function start(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(""); setErrorField(""); const f = new FormData(e.currentTarget);
    const values = Object.fromEntries(["firstName", "lastName", "email", "institution", "designation"].map(k => [k, String(f.get(k) || "")]));
    setAccountDraft(values);
    if (f.get("password") !== f.get("confirmPassword")) { setErrorField("confirmPassword");setError("The passwords don’t match. Enter the same password in both fields."); return; }
    if (!selected.length) { setErrorField("expertise");setError("Choose at least one area of expertise."); return; }
    setBusy(true);
    try {
      const result = await accountApi<{ challenge: string; email: string; resendAfter: number }>("/auth/signup/start", "POST", { ...values, track, legalVersions:formLegalVersions(f), password: f.get("password"), expertise: selected, acceptTerms: f.get("agreements") === "on", challengeToken: f.get("cf-turnstile-response") || undefined });
      setChallenge(result.challenge); setMaskedEmail(result.email); setCountdown(result.resendAfter); setCode(""); setStep(1); setPassword(""); setBusy(false);
    } catch (err) { fail(err); }
  }
  async function savePendingPhoto(){
    if(!photoSelection)return;setPhotoBusy(true);setPhotoError('');
    try{const response=await fetch('/api/v1/me/profile/photo',{method:'POST',body:photoSelection.form,credentials:'same-origin',signal:AbortSignal.timeout(90000)}),result=await response.json();if(!response.ok)throw Error(result?.error?.message||'Your photo could not be saved.');const current=await accountApi<ProfileData>('/me/profile');await accountApi('/me/profile','PATCH',{revision:current.revision,photoId:result.media.id});setPhotoSelection(null);}
    catch(e){setPhotoError((e as Error).message+' Your application details are kept. Retry the photo or continue without it.');}
    finally{setPhotoBusy(false);}
  }
  async function verify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (busy || !/^\d{6}$/.test(code)) return; setBusy(true); setError("");
    let verified=false;
    try { await accountApi("/auth/signup/verify", "POST", { challenge, code }); verified=true;setSignupVerified(true);await loadApplication(); await savePendingPhoto(); setBusy(false); }
    catch (err) { if(verified){setLoadError("Your email is verified. "+(err as Error).message);setBusy(false);}else fail(err); }
  }
  async function retryApplication(){
    if(!signupVerified){setLoadAttempt(n=>n+1);return;}
    setLoading(true);setLoadError("");
    try{await loadApplication();await savePendingPhoto();}
    catch(err){setLoadError("Your email is verified. "+(err as Error).message);}
    finally{setLoading(false);}
  }
  async function submitApplication(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!application||photoBusy||documentBusy) return; const saving=(e.nativeEvent as SubmitEvent).submitter?.getAttribute("value")==="save"; setBusy(true); setError(""); setMessage(""); const f = new FormData(e.currentTarget);
    const value = (name: string) => String(f.get(name) || "").trim();
    const urls = (name: string) => f.getAll(name).flatMap(value=>String(value).split(/\r?\n/)).map(s=>s.trim()).filter(Boolean);
    const details = track === "article" ? { statement: value("statement"), publications: urls("publications"), profileUrl: value("profileUrl"),writingSampleFileId:value("writingSampleFileId")||null } : {
      institution: application.profile.institution || value("institution"), designation: application.profile.designation,
      department: value("department"), programme: value("programme"), graduationStatus: value("graduationStatus"), graduationYear: value("graduationYear") ? Number(value("graduationYear")) : null,
      idFileId:value("idFileId")||null, registrationNumber: value("registrationNumber"), orcid: value("orcid"), profileUrls: urls("profileUrls"), interests: value("interests"), purpose: value("purpose"), publications: value("publications"),
    };
    try { const result = await accountApi<{ item: Application }>(`/me/applications/${track}`, "PATCH", { version: application.version, action: saving?"save":"submit", details }); setApplication(result.item);setDetailsDirty(false); if(!saving)setStep(3);else setMessage("Application draft saved. You can return to it from your account."); setBusy(false); }
    catch (err) { fail(err); }
  }

  const progress=<ol className="auth-steps" role="list" aria-label="Application progress">{(application?.kind==="role_upgrade"?steps.slice(2):steps).map((s,index)=>{const i=application?.kind==="role_upgrade"?index+2:index;return <li key={s} aria-current={!loading&&i===step?"step":undefined} data-complete={!loading&&i<step||undefined}><span aria-hidden="true">{i<step?<Check size={14}/>:index+1}</span>{s}</li>;})}</ol>;
  const content=loading?<p role="status">Loading your application…</p>:loadError?<><h1 ref={heading} tabIndex={-1}>Application unavailable</h1><p className="auth-error" role="alert">{loadError}</p><button className="btn btn-primary" type="button" onClick={()=>void retryApplication()}>Try again</button></>:<>
    <h1 ref={heading} tabIndex={-1}>{step === 0 ? "Create your account" : step === 1 ? "Check your email" : step === 2 ? "About you" : application?.status === "approved" ? "Application approved" : application?.status === "permanently_rejected" ? "Application not accepted" : "Application submitted"}</h1>
    {(step===0||step===2)&&<p className="eyebrow">{label} application</p>}
    {application?.kind==="role_upgrade"&&<p>Your current contributor access continues while this application is reviewed.</p>}
    {message&&<p ref={feedback} tabIndex={-1} className="auth-success" role="status">{message}</p>}
    {error && <p ref={feedback} id={feedbackId} tabIndex={-1} className="auth-error" role="alert"><AlertCircle size={16} />{error}</p>}
    {statusOnly && !application ? <p className="auth-link-note"><Link href={"/sign-in?next=" + encodeURIComponent("/portal/application?track=" + track)}>Sign in</Link></p> : <>
      {step === 0 && <form method="post" className="auth-form" onSubmit={start}>
        <AccountField label="First name" name="firstName" autoComplete="given-name" minLength={2} maxLength={50} required defaultValue={accountDraft.firstName} hint="2 to 50 characters" error={fieldError("firstName")}/>
        <AccountField label="Last name" name="lastName" autoComplete="family-name" minLength={2} maxLength={50} required defaultValue={accountDraft.lastName} hint="2 to 50 characters" error={fieldError("lastName")}/>
        <AccountField label="Email" name="email" type="email" autoComplete="email" maxLength={254} required defaultValue={accountDraft.email} error={fieldError("email")}/>
        <div className="signup-password"><PasswordField autoComplete="new-password" error={fieldError("password")} onChange={setPassword} hint={"At least 10 characters, including a letter and a number."+(password?" Strength: "+(["Not entered","Weak","Fair","Strong"][strength])+".":"")}/><meter className="auth-strength" min={0} max={3} low={1} high={2} optimum={3} value={strength} aria-label="Password strength" aria-valuetext={["Not entered","Weak","Fair","Strong"][strength]}/></div>
        <PasswordField name="confirmPassword" label="Confirm password" autoComplete="new-password" error={errorField==="confirmPassword"?error:undefined} onChange={()=>{if(errorField==="confirmPassword"){setErrorField("");setError("");}}}/>
        <div className="auth-field"><span id="expertise-label">Areas of expertise</span><details className="auth-expertise"><summary aria-labelledby="expertise-label expertise-selection" aria-describedby={expertiseHintId} aria-invalid={errorField==="expertise"||undefined}><span id="expertise-selection">{selectedLabels.join(" · ")||"Choose areas of expertise"}</span></summary><div className="expertise-options" role="group" aria-labelledby="expertise-label">{topics.map(t=><fieldset key={t.slug}><legend>{t.name}</legend>{[{slug:t.slug,name:"All "+t.name},...t.subtopics.map(s=>({slug:t.slug+"/"+s.slug,name:s.name}))].map(option=><label className="auth-check" key={option.slug}><input type="checkbox" value={option.slug} checked={selected.includes(option.slug)} disabled={busy||!selected.includes(option.slug)&&selected.length>=5} onChange={e=>{setSelected(prev=>e.target.checked?[...prev,option.slug]:prev.filter(v=>v!==option.slug));if(errorField==="expertise"){setError("");setErrorField("");}}}/>{option.name}</label>)}</fieldset>)}</div></details><small id={expertiseHintId} aria-live="polite">{selected.length} of 5 selected. Choose topics or subtopics.</small></div>
        <AccountField label="Institution / University" name="institution" autoComplete="organization" maxLength={120} defaultValue={accountDraft.institution} hint="Optional" error={fieldError("institution")}/>
        <AccountField label="Designation" name="designation" list="designations" autoComplete="organization-title" maxLength={80} required defaultValue={accountDraft.designation} hint="Student, Research Associate, Lecturer, Retired Officer, Analyst, Journalist" error={fieldError("designation")}/>
        <datalist id="designations">{["Student","Research Associate","Lecturer","Retired Officer","Analyst","Journalist"].map(s=><option value={s} key={s}/>)}</datalist>
        <ProfilePhotoField title="Profile picture" photo={photoSelection?{id:String(photoSelection.form.get('uploadId')),url:photoSelection.preview,alt:String(photoSelection.form.get('alt')),credit:String(photoSelection.form.get('credit'))}:null} disabled={busy} onChange={()=>setPhotoSelection(null)} onPrepared={setPhotoSelection}/>
        <fieldset className="auth-agreements"><legend>Agreements</legend><LegalAcknowledgement disabled={busy}/></fieldset>
        <Challenge attempt={attempt}/><button className="btn btn-primary" disabled={busy}>{busy?"Sending verification code…":"Continue"}</button><Link className="text-link" href="/join"><ArrowLeft size={16}/>Back to choose a track</Link>
      </form>}
      {step === 1 && <><p>If this email can be registered, a six-digit code has been sent to <strong>{maskedEmail}</strong>. The code expires in 10 minutes.</p><form method="post" className="auth-form" ref={otpForm} onSubmit={verify}><OtpCode value={code} onChange={setCode} disabled={busy} invalid={!!error&&errorField==="code"} describedBy={error?feedbackId:undefined}/><button className="btn btn-primary" disabled={busy||!/^\d{6}$/.test(code)}>{busy?"Verifying…":"Verify email"}</button><button type="button" className="text-button" disabled={busy||countdown>0} onClick={async()=>{setBusy(true);setError("");try{await accountApi("/auth/signup/resend","POST",{challenge});setCountdown(60);setCode("");setBusy(false);}catch(err){fail(err);}}}>{countdown>0?`Resend code in ${countdown}s`:"Send a new code"}</button><button className="text-button" type="button" disabled={busy} onClick={()=>{setStep(0);setError("");setChallenge("");setCode("");}}>Use a different email</button></form></>}
      {step === 2 && application && <>
        <div className="auth-summary"><strong>{user?.name}</strong><p>{user?.email} · Email verified</p></div>
        {(photoBusy||photoError)&&<section className="auth-feedback"><p role={photoError?'alert':'status'}>{photoBusy?'Saving your profile photo…':photoError}</p>{photoError&&<div className="btn-row"><button type="button" className="btn btn-outline" disabled={photoBusy} onClick={()=>void savePendingPhoto()}>Retry photo</button><button type="button" className="btn btn-ghost" disabled={photoBusy} onClick={()=>{setPhotoSelection(null);setPhotoError('');}}>Continue without photo</button></div>}</section>}
        {application.decisionNote&&<blockquote className="auth-feedback"><strong>Editorial feedback</strong><p>{application.decisionNote}</p></blockquote>}
        <form method="post" className="auth-form" onSubmit={submitApplication} onChange={markDetailsDirty} key={application.id}>
         <fieldset className="auth-application-fields" disabled={busy}>
          {track==="article"?<>
            <ApplicationTextarea label="Tell us about yourself and your writing" name="statement" minLength={100} maxLength={1500} required defaultValue={String(application.details.statement||"")} hint="Your background, what you want to write about for PSF, and why. 100–1,500 characters." error={fieldError("statement")}/>
            <ApplicationLinks name="publications" label="Link to a previous publication" initial={application.details.publications as string[]||[]} disabled={busy} onEdited={markDetailsDirty} error={fieldError("publications")}/>
            <WritingSampleField application={application} disabled={busy} onUploading={setDocumentBusy} onEdited={markDetailsDirty}/>
            <AccountField label="Social / professional profile" name="profileUrl" type="url" maxLength={1000} defaultValue={String(application.details.profileUrl||"")} hint="Optional" error={fieldError("profileUrl")}/>
          </>:<ResearchFields application={application} onUploading={setDocumentBusy} disabled={busy} onEdited={markDetailsDirty} fieldError={fieldError}/>}
          <p><small>You can review your details before submitting. Once submitted, the application is read-only while our editors review it.</small></p>
          <div className="btn-row application-actions"><Link className="btn btn-outline" href={statusOnly?"/portal/account":"/join"}>{statusOnly?"Back to account":"Back"}{!statusOnly&&<span className="sr-only"> to choose a track</span>}</Link><button className="btn btn-ghost" type="submit" value="save" formNoValidate disabled={busy||photoBusy||documentBusy}>Save draft</button><button className="btn btn-primary" type="submit" value="submit" disabled={busy||photoBusy||documentBusy}>{busy?"Saving…":"Submit application"}</button></div>
         </fieldset>
        </form>
      </>}
      {step === 3 && application && <>
        <div className="auth-success" role="status"><Check size={24}/><p>{application.status==="approved"?"Your application has been approved. You can now contribute through your dashboard.":application.status==="permanently_rejected"?"This application has not been accepted and cannot be resubmitted.":"Your application is under review. We will email you when a decision is made."}</p></div>
        <dl className="auth-summary"><dt>Name</dt><dd>{user?.name}</dd><dt>Email</dt><dd>{user?.email}</dd><dt>Track</dt><dd>{label}</dd>{application.submittedAt&&<><dt>Submitted</dt><dd>{date(application.submittedAt)}</dd></>}</dl>
        <div className="btn-row"><Link className="btn btn-primary" href={application.status==="approved"?"/portal":"/"}>{application.status==="approved"?"Open dashboard":"Back to home"}</Link>{!statusOnly&&<Link className="btn btn-outline" href={"/portal/application?track="+track}>View application status</Link>}</div>
        {statusOnly&&application.status==="pending"&&<form method="post" className="auth-form" onSubmit={async e=>{e.preventDefault();setBusy(true);setError("");try{const result=await accountApi<{item:Application}>(`/me/applications/${track}`,"PATCH",{version:application.version,action:"withdraw"});setApplication(result.item);setStep(2);setBusy(false);}catch(err){fail(err);}}}><label className="auth-check"><input type="checkbox" required/><span>I want to withdraw this application from review so I can edit it.</span></label><button className="btn btn-outline" disabled={busy}>{busy?"Withdrawing…":"Withdraw application"}</button></form>}
      </>}
    </>}
  </>;
  return <><SettingsLeaveGuard dirty={detailsDirty||!!photoSelection||photoBusy||documentBusy}/>{statusOnly?<>{progress}{content}</>:<div className="auth-flow">{progress}<section className="auth-panel" aria-busy={loading||undefined}>{content}</section></div>}</>;
}

function AccountField({label,hint,error,...props}:{label:string;hint?:string;error?:string}&React.InputHTMLAttributes<HTMLInputElement>){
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

function ResearchFields({application,onUploading,disabled,onEdited,fieldError}:{application:Application;onUploading:(busy:boolean)=>void;disabled:boolean;onEdited:()=>void;fieldError:(name:string)=>string|undefined}) {
 const d=application.details,[idFileId,setIdFileId]=useState<string|null>(typeof d.idFileId==="string"?d.idFileId:null),[graduation,setGraduation]=useState(String(d.graduationStatus||"enrolled")),[year,setYear]=useState(d.graduationYear?String(d.graduationYear):""),[registration,setRegistration]=useState(String(d.registrationNumber||""));
 const graduationId=useId(),yearId=useId(),graduationError=fieldError("graduationStatus"),yearError=fieldError("graduationYear"),lastYear=new Date().getFullYear()+(graduation==="enrolled"?15:0);
 const selectedYear=year&&Number(year)>=1950&&Number(year)<=lastYear?year:"";
 return <>
  <AccountField label="Institution / University name" name="institution" error={fieldError("institution")} required maxLength={160} readOnly={!!application.profile.institution} defaultValue={application.profile.institution||String(d.institution||"")}/>
  <AccountField label="Designation" name="designation" error={fieldError("designation")} readOnly value={application.profile.designation} hint="From your account details."/>
  <AccountField label="Department / Faculty" name="department" error={fieldError("department")} maxLength={120} defaultValue={String(d.department||"")} hint="Optional · Up to 120 characters"/>
  <AccountField label="Programme / Degree" name="programme" error={fieldError("programme")} required maxLength={120} list="application-programmes" placeholder="For example, MPhil, International Relations" defaultValue={String(d.programme||"")} hint="Up to 120 characters"/>
  <datalist id="application-programmes">{["BS, International Relations","MPhil, International Relations","PhD, Strategic Studies"].map(value=><option key={value} value={value}/>)}</datalist>
  <fieldset className="auth-graduation" aria-describedby={graduationError?graduationId+"-error":undefined}><legend>Graduation status</legend>{[["enrolled","Currently enrolled"],["graduated","Graduated"],["professional","Not applicable (faculty / professional)"]].map(([value,label])=><label className="auth-radio" key={value}><input type="radio" name="graduationStatus" value={value} checked={graduation===value} disabled={disabled} required aria-invalid={!!graduationError||undefined} onChange={()=>setGraduation(value)}/><span>{label}</span></label>)}{graduationError&&<small id={graduationId+"-error"} className="field-error">{graduationError}</small>}</fieldset>
  {graduation!=="professional"&&<><div className="auth-field"><label htmlFor={yearId}>{graduation==="enrolled"?"Expected graduation year":"Graduation year"}</label><select id={yearId} name="graduationYear" required value={selectedYear} disabled={disabled} aria-invalid={!!yearError||undefined} aria-describedby={yearError?yearId+"-error":undefined} onChange={e=>setYear(e.target.value)}><option value="">Choose a year</option>{Array.from({length:lastYear-1949},(_,i)=>lastYear-i).map(value=><option value={value} key={value}>{value}</option>)}</select>{yearError&&<small id={yearId+"-error"} className="field-error">{yearError}</small>}</div><AccountField label="University registration / roll number" name="registrationNumber" error={fieldError("registrationNumber")} maxLength={40} required={graduation==="enrolled"} value={registration} onChange={e=>setRegistration(e.target.value)} hint={graduation==="enrolled"?"Required for currently enrolled applicants":"Optional"}/></>}
  <input type="hidden" name="idFileId" value={idFileId||""}/><PrivateFileField purpose="application_id" value={idFileId} onChange={value=>{setIdFileId(value);onEdited();}} disabled={disabled} onUploading={onUploading}/>
  <AccountField label="ORCID iD" name="orcid" error={fieldError("orcid")} placeholder="0000-0000-0000-000X" maxLength={19} defaultValue={String(d.orcid||"")} hint="Optional · 0000-0000-0000-000X"/>
  <ApplicationLinks name="profileUrls" label="Google Scholar / LinkedIn / profile URL" initial={d.profileUrls as string[]||[]} disabled={disabled} onEdited={onEdited} error={fieldError("profileUrls")}/>
  <ApplicationTextarea label="Research interests" name="interests" minLength={50} maxLength={1000} required defaultValue={String(d.interests||"")} hint="50–1,000 characters." error={fieldError("interests")}/>
  <ApplicationTextarea label="Why do you want to register on PSF?" name="purpose" minLength={50} maxLength={1000} required defaultValue={String(d.purpose||"")} hint="50–1,000 characters." error={fieldError("purpose")}/>
  <ApplicationTextarea label="Previous publications" name="publications" maxLength={2000} defaultValue={String(d.publications||"")} hint="Optional · Citations or links, up to 2,000 characters." error={fieldError("publications")}/>
 </>;
}
