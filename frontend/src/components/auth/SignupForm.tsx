"use client";
import {LegalAcknowledgement,formLegalVersions} from "@/components/LegalAcknowledgement";
import Link from "next/link";
import {useRouter} from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { AlertCircle, Check, ArrowLeft } from "lucide-react";
import type { Topic } from "@psf/contracts";
import { accountApi, AccountError } from "@/lib/auth-client";
import { PasswordField } from "./PasswordField";
import { OtpCode } from "./OtpCode";
import {AccountField,ApplicationBackgroundFields} from "./ApplicationBackgroundFields";
import {applicationDetails,type ApplicationRecord as Application,type ApplicationProfile as Profile,type ApplicationView as ApplicationResult} from "@/lib/applications";
import {ApplicationRecordHeader,ApplicationDecisionFeedback,ApplicationReadSummary} from "./ApplicationRecord";
import {ApplicationProfileEditor} from "./ApplicationProfileEditor";
import {WorkspaceDialog} from "@/components/workspace/WorkspaceDialog";
import type {ProfilePhoto} from "@/components/workspace/ProfileFields";
import "@/styles/applications.css";
import {SettingsLeaveGuard} from '@/components/workspace/SettingsLeaveGuard';
import {ProfilePhotoField} from '@/components/workspace/ProfilePhotoField';
import type {PreparedImageSelection} from '@psf/editor/image-upload';
import type {ProfileData} from '@/components/workspace/ProfileFields';
import { Challenge,challengeUnavailable } from "./Challenge";

const steps = ["Account", "Verify email", "About you", "Submitted"];
const date = (value: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" }).format(new Date(value));

export function SignupForm({ track, topics, statusOnly = false,roleApplication=false,institutions=[] }: { institutions?:string[];roleApplication?:boolean;track: "article" | "research"; topics: Topic[]; statusOnly?: boolean }) {
  const [step, setStep] = useState(0), [busy, setBusy] = useState(false), [loading, setLoading] = useState(true);
  const [documentBusy,setDocumentBusy]=useState(false),[detailsDirty,setDetailsDirty]=useState(false);
  const [profileDraft,setProfileDraft]=useState<Profile|null>(null),[profileRevision,setProfileRevision]=useState<string|undefined>(),[applicationPhoto,setApplicationPhoto]=useState<ProfilePhoto|null>(null),[stale,setStale]=useState(false),[reloadConfirm,setReloadConfirm]=useState(false),[formGeneration,setFormGeneration]=useState(0),[needsLegal,setNeedsLegal]=useState(false);
  const [photoSelection,setPhotoSelection]=useState<PreparedImageSelection|null>(null),[photoError,setPhotoError]=useState(''),[photoBusy,setPhotoBusy]=useState(false);
  const [roleEligible,setRoleEligible]=useState(true),[existingTrack,setExistingTrack]=useState<'article'|'research'|null>(null);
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
  const showApplication=useCallback((result:ApplicationResult)=>{setApplication(result.item);setUser(result.user);setProfileRevision(result.profileRevision);setProfileDraft(result.editableProfile||null);setApplicationPhoto(result.photo||null);setRoleEligible(result.roleUpgradeEligible!==false);setExistingTrack(result.existingTrack||null);setStep(result.roleUpgradeEligible===false?3:['pending','approved','permanently_rejected'].includes(result.item.status)?3:2);},[]);
  const loadApplication=async()=>{showApplication(await accountApi<ApplicationResult>(`/me/applications/${track}`));};
  async function reloadApplication(){setBusy(true);setError('');try{await loadApplication();setDetailsDirty(false);setStale(false);setNeedsLegal(false);setPhotoSelection(null);setFormGeneration(value=>value+1);setReloadConfirm(false);setMessage('Saved application reloaded. Review its current details before continuing.');router.refresh();}catch(err){fail(err);}finally{setBusy(false);}}
  useEffect(() => {
    let active = true; const controller=new AbortController();
    setLoading(true);setLoadError("");
    accountApi<ApplicationResult>(`/me/applications/${track}`,"GET",undefined,controller.signal).then(result => {
      if (!active) return;
      showApplication(result);
    }).catch(err => {
      if(!active)return;
      if(err instanceof AccountError&&["unauthorized","not_found"].includes(err.code)){
        if(statusOnly)setError(err.code==="unauthorized"?"Sign in to view your application.":err.message);
      }else setLoadError((err as Error).message);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false;controller.abort(); };
  }, [track, statusOnly,loadAttempt,showApplication]);
  useEffect(()=>{if(!loading&&!statusOnly&&application?.status==="pending")router.replace("/join/submitted?track="+track);},[application?.status,loading,statusOnly,router,track]);
  useEffect(() => { if (countdown <= 0) return; const timer = setTimeout(() => setCountdown(s => Math.max(0, s - 1)), 1000); return () => clearTimeout(timer); }, [countdown]);
  useEffect(() => { if (!loading){heading.current?.focus({preventScroll:true});if(statusOnly&&heading.current&&heading.current.getBoundingClientRect().top<(document.querySelector(".workspace-topbar")?.getBoundingClientRect().bottom||0))heading.current.scrollIntoView({block:"start",behavior:"instant"});} }, [step, loading,statusOnly]);
  useEffect(() => { if(error||message) feedback.current?.focus(); },[error,message]);
  useEffect(() => { if(step===1 && /^\d{6}$/.test(code) && !busy) otpForm.current?.requestSubmit(); }, [code,step]);
  const fail = (err: unknown) => { setErrorField(err instanceof AccountError?err.field||"":"");setError((err as Error).message);setStale(!!application&&err instanceof AccountError&&(err.code==="conflict"&&(!err.field||["version","profileRevision"].includes(err.field))||err.field==="applicationAccess"));if(err instanceof AccountError&&err.field==="legalVersions")setNeedsLegal(!!application); setBusy(false); setAttempt(a => a + 1); };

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
    try{const response=await fetch('/api/v1/me/profile/photo',{method:'POST',body:photoSelection.form,credentials:'same-origin',signal:AbortSignal.timeout(90000)}),result=await response.json();if(!response.ok)throw Error(result?.error?.message||'Your photo could not be saved.');const current=await accountApi<ProfileData>('/me/profile');const saved=await accountApi<ProfileData>('/me/profile','PATCH',{revision:current.revision,photoId:result.media.id});setProfileRevision(saved.revision);setApplicationPhoto(saved.photo||null);setProfileDraft(value=>value?{...value,photoId:saved.photo?.id||null}:value);setPhotoSelection(null);}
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
    e.preventDefault(); if (!application||photoBusy||documentBusy||busy||stale) return; const saving=(e.nativeEvent as SubmitEvent).submitter?.getAttribute("value")==="save"; setBusy(true); setError(""); setMessage(""); const f = new FormData(e.currentTarget);
    const profile=statusOnly&&application.kind==='signup'&&profileDraft?(({track:_,...editable})=>editable)(profileDraft):null,details=applicationDetails(f,track,profileDraft||application.profile);
    try { const result = await accountApi<{ item: Application;profileRevision?:string }>(`/me/applications/${track}`, "PATCH", { version: application.version, action: saving?"save":"submit", details,...profile?{profile,profileRevision}:application.kind==='role_upgrade'&&profileRevision?{profileRevision}:{},...!saving&&f.has("currentApplicationAgreements")?{acceptTerms:true,legalVersions:formLegalVersions(f)}:{} }); setApplication(result.item);if(result.profileRevision)setProfileRevision(result.profileRevision);if(profile)setUser(value=>value?{...value,name:profile.firstName+" "+profile.lastName}:value);setDetailsDirty(false);setStale(false);if(!saving)setNeedsLegal(false);if(profile)router.refresh(); if(!saving){setStep(3);if(roleApplication){router.replace("/portal/application?track="+track);router.refresh();}}else setMessage("Application draft saved. You can return to it from your account."); setBusy(false); }
    catch (err) { fail(err); }
  }

  const progress=<ol className="auth-steps" role="list" aria-label="Application progress">{(application?.kind==="role_upgrade"?steps.slice(2):steps).map((s,index)=>{const i=application?.kind==="role_upgrade"?index+2:index;return <li key={s} aria-current={!loading&&i===step?"step":undefined} data-complete={!loading&&i<step||undefined}><span aria-hidden="true">{i<step?<Check size={14}/>:index+1}</span>{s}</li>;})}</ol>;
  const content=loading?<p role="status">Loading your application…</p>:loadError?<><h1 ref={heading} tabIndex={-1}>Application unavailable</h1><p className="auth-error" role="alert">{loadError}</p><button className="btn btn-primary" type="button" onClick={()=>void retryApplication()}>Try again</button></>:<>
    {statusOnly&&!roleApplication&&<Link className="workspace-backlink" href="/portal/account">← Account</Link>}
    <h1 ref={heading} tabIndex={-1}>{statusOnly?(roleApplication?"Apply for another role":"Application status"):step === 0 ? "Create your account" : step === 1 ? "Check your email" : step === 2 ? "About you" : application?.status === "approved" ? "Application approved" : application?.status === "permanently_rejected" ? "Application not accepted" : "Application submitted"}</h1>
    {!statusOnly&&(step===0||step===2)&&<p className="eyebrow">{label} application</p>}
    {application?.kind==="role_upgrade"&&<p className={roleEligible?"application-access-note":"application-status-banner"}>{roleEligible?"Your current contributor access continues while this application is reviewed.":<>Your previous contributor access is not currently available. This application is read-only. <Link href="/contact">Contact PSF</Link> before continuing.</>}</p>}
    {message&&<p ref={feedback} tabIndex={-1} className="auth-success" role="status">{message}</p>}
    {error && <p ref={feedback} id={feedbackId} tabIndex={-1} className="auth-error" role="alert"><AlertCircle size={16} />{error}</p>}
    {stale&&<button type="button" className="btn btn-outline application-reload" disabled={busy} onClick={()=>detailsDirty?setReloadConfirm(true):void reloadApplication()}>Reload saved application</button>}
    {statusOnly&&application&&<><ApplicationRecordHeader showStatus={!(roleApplication&&application.status==="draft")} item={application} user={user} topics={topics} photo={applicationPhoto} mayEdit={roleEligible} currentTrack={existingTrack} profileMode={roleApplication}/>{application.kind==='role_upgrade'&&<p className="application-intro">Your account details are read-only here. They come from your saved profile. Update your profile before submitting if they need to change. <Link href="/portal/profile">Open your profile</Link>.</p>}</>}
    {statusOnly && !application ? <p className="auth-link-note"><Link href={"/sign-in?next=" + encodeURIComponent("/portal/application?track=" + track)}>Sign in</Link></p> : <>
      {step === 0 && <form method="post" className="auth-form" onSubmit={start}>
        <AccountField label="First name" name="firstName" autoComplete="given-name" minLength={2} maxLength={50} required defaultValue={accountDraft.firstName} hint="2 to 50 characters" error={fieldError("firstName")}/>
        <AccountField label="Last name" name="lastName" autoComplete="family-name" minLength={2} maxLength={50} required defaultValue={accountDraft.lastName} hint="2 to 50 characters" error={fieldError("lastName")}/>
        <AccountField label="Email" name="email" type="email" autoComplete="email" maxLength={254} required defaultValue={accountDraft.email} error={fieldError("email")}/>
        <div className="signup-password"><PasswordField autoComplete="new-password" error={fieldError("password")} onChange={setPassword} hint={"At least 10 characters, including a letter and a number."+(password?" Strength: "+(["Not entered","Weak","Fair","Strong"][strength])+".":"")}/><meter className="auth-strength" min={0} max={3} low={1} high={2} optimum={3} value={strength} aria-label="Password strength" aria-valuetext={["Not entered","Weak","Fair","Strong"][strength]}/></div>
        <PasswordField name="confirmPassword" label="Confirm password" autoComplete="new-password" error={errorField==="confirmPassword"?error:undefined} onChange={()=>{if(errorField==="confirmPassword"){setErrorField("");setError("");}}}/>
        <div className="auth-field"><span id="expertise-label">Areas of expertise</span><details className="auth-expertise"><summary aria-labelledby="expertise-label expertise-selection" aria-describedby={expertiseHintId} aria-invalid={errorField==="expertise"||undefined}><span id="expertise-selection">{selectedLabels.join(" · ")||"Choose areas of expertise"}</span></summary><div className="expertise-options" role="group" aria-labelledby="expertise-label">{topics.map(t=><fieldset key={t.slug}><legend>{t.name}</legend>{[{slug:t.slug,name:"All "+t.name},...t.subtopics.map(s=>({slug:t.slug+"/"+s.slug,name:s.name}))].map(option=><label className="auth-check" key={option.slug}><input type="checkbox" value={option.slug} checked={selected.includes(option.slug)} disabled={busy||!selected.includes(option.slug)&&selected.length>=5} onChange={e=>{setSelected(prev=>e.target.checked?[...prev,option.slug]:prev.filter(v=>v!==option.slug));if(errorField==="expertise"){setError("");setErrorField("");}}}/>{option.name}</label>)}</fieldset>)}</div></details><small id={expertiseHintId} aria-live="polite">{selected.length} of 5 selected. Choose topics or subtopics.</small></div>
        <AccountField label="Institution / University" name="institution" list="signup-institutions" autoComplete="organization" maxLength={120} defaultValue={accountDraft.institution} hint="Optional · Choose a suggestion or enter your institution." error={fieldError("institution")}/>
        <datalist id="signup-institutions">{institutions.map(value=><option key={value} value={value}/>)}</datalist>
        <AccountField label="Designation" name="designation" list="designations" autoComplete="organization-title" maxLength={80} required defaultValue={accountDraft.designation} hint="Student, Research Associate, Lecturer, Retired Officer, Analyst, Journalist" error={fieldError("designation")}/>
        <datalist id="designations">{["Student","Research Associate","Lecturer","Retired Officer","Analyst","Journalist"].map(s=><option value={s} key={s}/>)}</datalist>
        <ProfilePhotoField title="Profile picture" photo={photoSelection?{id:String(photoSelection.form.get('uploadId')),url:photoSelection.preview,alt:String(photoSelection.form.get('alt')),credit:String(photoSelection.form.get('credit'))}:null} disabled={busy} onChange={()=>setPhotoSelection(null)} onPrepared={setPhotoSelection}/>
        <fieldset className="auth-agreements"><legend>Agreements</legend><LegalAcknowledgement disabled={busy}/></fieldset>
        <Challenge attempt={attempt}/><button className="btn btn-primary" disabled={busy||challengeUnavailable}>{busy?"Sending verification code…":"Continue"}</button><Link className="text-link" href="/join"><ArrowLeft size={16}/>Back to choose a track</Link>
      </form>}
      {step === 1 && <><p>If this email can be registered, a six-digit code has been sent to <strong>{maskedEmail}</strong>. The code expires in 10 minutes.</p><form method="post" className="auth-form" ref={otpForm} onSubmit={verify}><OtpCode value={code} onChange={setCode} disabled={busy} invalid={!!error&&errorField==="code"} describedBy={error?feedbackId:undefined}/><button className="btn btn-primary" disabled={busy||!/^\d{6}$/.test(code)}>{busy?"Verifying…":"Verify email"}</button><button type="button" className="text-button" disabled={busy||countdown>0} onClick={async()=>{setBusy(true);setError("");try{await accountApi("/auth/signup/resend","POST",{challenge});setCountdown(60);setCode("");setBusy(false);}catch(err){fail(err);}}}>{countdown>0?`Resend code in ${countdown}s`:"Send a new code"}</button><button className="text-button" type="button" disabled={busy} onClick={()=>{setStep(0);setError("");setChallenge("");setCode("");}}>Use a different email</button></form></>}
      {step === 2 && application && <>
        {!statusOnly&&<div className="auth-summary"><strong>{user?.name}</strong><p>{user?.email} · Email verified</p></div>}
        {(photoBusy||photoError)&&<section className="auth-feedback"><p role={photoError?'alert':'status'}>{photoBusy?'Saving your profile photo…':photoError}</p>{photoError&&<div className="btn-row"><button type="button" className="btn btn-outline" disabled={photoBusy} onClick={()=>void savePendingPhoto()}>Retry photo</button><button type="button" className="btn btn-ghost" disabled={photoBusy} onClick={()=>{setPhotoSelection(null);setPhotoError('');}}>Continue without photo</button></div>}</section>}
        <ApplicationDecisionFeedback item={application}/>
        <form method="post" className="auth-form" onSubmit={submitApplication} onChange={markDetailsDirty} key={application.id+":"+formGeneration} onInvalidCapture={event=>{const target=event.target as HTMLElement;requestAnimationFrame(()=>target.scrollIntoView({block:"center",behavior:"instant"}));}}>
         <fieldset className="auth-application-fields" disabled={busy}>
          {statusOnly&&profileDraft&&application.kind==='signup'&&<ApplicationProfileEditor value={profileDraft} email={user?.email||''} topics={topics} photo={applicationPhoto} disabled={busy} onChange={value=>{setProfileDraft(value);markDetailsDirty();}} onPhoto={photo=>{setApplicationPhoto(photo);setProfileDraft(value=>value?{...value,photoId:photo?.id||null}:value);markDetailsDirty();}} fieldError={fieldError}/>}
          <ApplicationBackgroundFields registeredProfile={profileDraft||undefined} application={application} onUploading={setDocumentBusy} disabled={busy} onEdited={markDetailsDirty} fieldError={fieldError} sectioned={statusOnly}/>
          {needsLegal&&<section className="workspace-panel application-panel"><h2>Current agreements</h2><p>Review the updated policies before resubmitting. Your application draft is kept.</p><LegalAcknowledgement name="currentApplicationAgreements" disabled={busy}/></section>}
          <p className="application-update-note"><small>You can review your details before submitting. Once submitted, the application is read-only while our editors review it.</small></p>
          <div className="btn-row application-actions">{!statusOnly&&<Link className="btn btn-outline" href="/join">Back<span className="sr-only"> to choose a track</span></Link>}<button className="btn btn-ghost" type="submit" value="save" formNoValidate disabled={busy||stale||photoBusy||documentBusy}>Save draft</button><button className="btn btn-primary" type="submit" value="submit" disabled={busy||stale||photoBusy||documentBusy}>{busy?"Saving…":application.status==="returned"?"Edit and resubmit":"Submit application"}</button></div>
         </fieldset>
        </form>
      </>}
      {step === 3 && application && !statusOnly && <>
        <div className="auth-success" role="status"><Check size={24}/><p>{application.status==="approved"?"Your application has been approved. You can now contribute through your dashboard.":application.status==="permanently_rejected"?"This application has not been accepted and cannot be resubmitted.":"Your application is under review. We will email you when a decision is made."}</p></div>
        <dl className="auth-summary"><dt>Name</dt><dd>{user?.name}</dd><dt>Email</dt><dd>{user?.email}</dd><dt>Track</dt><dd>{label}</dd>{application.submittedAt&&<><dt>Submitted</dt><dd>{date(application.submittedAt)}</dd></>}</dl>
        <div className="btn-row"><Link className="btn btn-primary" href={application.status==="approved"?"/portal":"/"}>{application.status==="approved"?"Open dashboard":"Back to home"}</Link>{!statusOnly&&<Link className="btn btn-outline" href={"/portal/application?track="+track}>View application status</Link>}</div>
      </>}
      {step===3&&application&&statusOnly&&<><ApplicationReadSummary item={application}/><ApplicationDecisionFeedback item={application}/><p className="application-update-note">You can check the decision here. Account notifications use {user?.email}.</p>{application.status==='pending'&&<form method="post" className="auth-form application-withdraw" onSubmit={async event=>{event.preventDefault();if(busy)return;setBusy(true);setError('');try{const result=await accountApi<{item:Application}>(`/me/applications/${track}`,'PATCH',{version:application.version,action:'withdraw'});await loadApplication();setDetailsDirty(false);setStale(false);setFormGeneration(value=>value+1);setMessage('Application withdrawn. You can now edit and save it before resubmitting.');router.refresh();}catch(err){fail(err);}finally{setBusy(false);}}}><label className="auth-check"><input type="checkbox" required disabled={busy}/><span>I want to withdraw this application from review so I can edit it.</span></label><button className="btn btn-outline" disabled={busy||stale}>{busy?'Withdrawing…':'Withdraw application'}</button></form>}</>}

    </>}
  </>;
  return <><SettingsLeaveGuard dirty={detailsDirty||busy&&step>=2||!!photoSelection||photoBusy||documentBusy}/>{statusOnly?<>{content}</>:<div className="auth-flow">{progress}<section className="auth-panel" aria-busy={loading||undefined}>{content}</section></div>}{reloadConfirm&&<WorkspaceDialog title="Reload the saved application?" onClose={()=>setReloadConfirm(false)}><div className="workspace-modal-body"><p>Your unsaved edits will be discarded. Load the current saved record to continue with its latest status and version.</p></div><div className="workspace-modal-actions"><div className="btn-row"><button type="button" className="btn btn-outline" data-dialog-cancel onClick={()=>setReloadConfirm(false)}>Keep editing</button><button type="button" className="btn btn-primary" disabled={busy} onClick={()=>void reloadApplication()}>Reload saved application</button></div></div></WorkspaceDialog>}</>;
}
