"use client";
import { Stepper } from "./SignupStepper";
import { SignupExpertise } from "./SignupExpertise";
import { IconBadge } from "./AuthPresentation";
import clsx from "clsx";
import {LegalAcknowledgement,formLegalVersions} from "@/components/LegalAcknowledgement";
import Link from "next/link";
import {useRouter} from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { AlertCircle, CircleCheck, BadgeCheck, Check, ArrowLeft, ArrowRight, MailCheck, Send } from "lucide-react";
import type { Topic } from "@psf/contracts";
import { accountApi, AccountError } from "@/lib/auth-client";
import { PasswordField } from "./PasswordField";
import { OtpCode } from "./OtpCode";
import {AccountField,ApplicationBackgroundFields} from "./ApplicationBackgroundFields";
import {applicationDetails,type ApplicationRecord as Application,type ApplicationProfile as Profile,type ApplicationView as ApplicationResult} from "@/lib/applications";
import {ApplicationInformationHistory,ApplicationInformationReply} from './ApplicationInformation';
import {ApplicationReapplicationPanel} from './ApplicationReapplication';
import {ApplicationStatusTimeline} from './ApplicationStatusTimeline';
import type {ApplicationInfoRequest} from '@/lib/applications';
import {ApplicationRecordHeader,ApplicationDecisionFeedback,ApplicationReadSummary} from "./ApplicationRecord";
import {ApplicationProfileEditor} from "./ApplicationProfileEditor";
import {WorkspaceDialog} from "@/components/workspace/WorkspaceDialog";
import type {ProfilePhoto} from "@/components/workspace/ProfileFields";
import "@/styles/applications.css";
import {SettingsLeaveGuard} from '@/components/workspace/SettingsLeaveGuard';
import {ProfilePhotoField} from '@/components/workspace/ProfilePhotoField';
import type {PreparedImageSelection} from '@psf/editor/image-upload';
import type {ProfileData} from '@/components/workspace/ProfileFields';
import { Challenge,useChallengeAvailability } from "./Challenge";

import {CONTRIBUTOR_NAMES,type ContributorTrack} from '../../../../shared/contributor-tracks';
const steps = ["Account", "Verify email", "About you", "Submitted"];
const strengthLabels = ["", "Weak", "Fair", "Strong", "Very strong"];
const statusPill:Record<string,string>={draft:"Draft",pending:"Under review",info_requested:"More info requested",returned:"Changes requested",approved:"Approved",temporarily_rejected:"Rejected",permanently_rejected:"Rejected",withdrawn:"Withdrawn"};
const date = (value: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" }).format(new Date(value));

export function SignupForm({ track, topics, statusOnly = false,roleApplication=false,institutions=[] }: { institutions?:string[];roleApplication?:boolean;track: ContributorTrack; topics: Topic[]; statusOnly?: boolean }) {
 const challengeUnavailable=useChallengeAvailability();
  const [step, setStep] = useState(0), [busy, setBusy] = useState(false), [loading, setLoading] = useState(true);
  const [documentBusy,setDocumentBusy]=useState(false),[detailsDirty,setDetailsDirty]=useState(false);
  const [profileDraft,setProfileDraft]=useState<Profile|null>(null),[profileRevision,setProfileRevision]=useState<string|undefined>(),[applicationPhoto,setApplicationPhoto]=useState<ProfilePhoto|null>(null),[stale,setStale]=useState(false),[reloadConfirm,setReloadConfirm]=useState(false),[formGeneration,setFormGeneration]=useState(0),[needsLegal,setNeedsLegal]=useState(false);
  const [photoSelection,setPhotoSelection]=useState<PreparedImageSelection|null>(null),[photoError,setPhotoError]=useState(''),[photoBusy,setPhotoBusy]=useState(false);
  const [roleEligible,setRoleEligible]=useState(true),[existingTrack,setExistingTrack]=useState<ContributorTrack|null>(null);
  const [message,setMessage]=useState("");
  const [errorField,setErrorField]=useState("");
  const [error, setError] = useState(""), [attempt, setAttempt] = useState(0), [password, setPassword] = useState(""), [confirmation, setConfirmation] = useState("");
  const [challenge, setChallenge] = useState(""), [maskedEmail, setMaskedEmail] = useState(""), [countdown, setCountdown] = useState(0);
  const [infoRequests,setInfoRequests]=useState<ApplicationInfoRequest[]>([]),[infoRequestsHasMore,setInfoRequestsHasMore]=useState(false);
  const [application, setApplication] = useState<Application | null>(null), [user, setUser] = useState<{ name: string; email: string } | null>(null);
  const [selected, setSelected] = useState<string[]>([]), [code, setCode] = useState("");
  const [accountDraft, setAccountDraft] = useState<Record<string, string>>({});
  const otpForm = useRef<HTMLFormElement>(null), heading = useRef<HTMLHeadingElement>(null), feedback = useRef<HTMLParagraphElement>(null);
  const router=useRouter();
  const markDetailsDirty=()=>{setDetailsDirty(true);setMessage("");};
  const label = CONTRIBUTOR_NAMES[track];
  const [affiliationType,setAffiliationType]=useState<'independent'|'institution'>(track==='research'?'institution':'independent');
  const feedbackId=useId();
  const [loadAttempt,setLoadAttempt]=useState(0),[loadError,setLoadError]=useState(""),[signupVerified,setSignupVerified]=useState(false);
  const fieldError=(name:string)=>errorField===name||errorField.startsWith(name+".")?error:undefined;
  const strength = password ? Math.max(1, [
    password.length >= 10,
    /[a-z]/i.test(password) && /[0-9]/.test(password),
    /[A-Z]/.test(password) && /[a-z]/.test(password),
    /[^a-z0-9]/i.test(password) || password.length >= 14,
  ].filter(Boolean).length) : 0;
  const passwordsMatch = !!confirmation && password === confirmation;
  const showApplication=useCallback((result:ApplicationResult)=>{setApplication(result.item);setNeedsLegal(result.requiresLegalAcceptance===true);setInfoRequests(result.infoRequests||[]);setInfoRequestsHasMore(result.infoRequestsHasMore||false);setUser(result.user);setProfileRevision(result.profileRevision);setProfileDraft(result.editableProfile||null);setApplicationPhoto(result.photo||null);setRoleEligible(result.roleUpgradeEligible!==false);setExistingTrack(result.existingTrack||null);setStep(result.roleUpgradeEligible===false?3:['pending','info_requested','approved','temporarily_rejected','permanently_rejected'].includes(result.item.status)?3:2);},[]);
  const loadApplication=useCallback(async(signal?:AbortSignal)=>{showApplication(await accountApi<ApplicationResult>(`/me/applications/${track}`,"GET",undefined,signal));},[track,showApplication]);
  async function reloadApplication(){setBusy(true);setError('');try{await loadApplication();setDetailsDirty(false);setStale(false);setPhotoSelection(null);setFormGeneration(value=>value+1);setReloadConfirm(false);setMessage('Saved application reloaded. Review its current details before continuing.');router.refresh();}catch(err){fail(err);}finally{setBusy(false);}}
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
    if (track!=="photographer"&&!selected.length) { setErrorField("expertise");setError("Choose at least one area of expertise."); return; }
    setBusy(true);
    try {
      const result = await accountApi<{ challenge: string; email: string; resendAfter: number }>("/auth/signup/start", "POST", { ...values, track, legalVersions:formLegalVersions(f), password: f.get("password"), expertise: track==='photographer'?[]:selected, affiliationType, acceptTerms: f.get("agreements") === "on", challengeToken: f.get("cf-turnstile-response") || undefined });
      setChallenge(result.challenge); setMaskedEmail(result.email); setCountdown(result.resendAfter); setCode(""); setStep(1); setPassword(""); setConfirmation(""); setBusy(false);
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
    const profile=statusOnly&&application.kind==='signup'&&profileDraft?{firstName:profileDraft.firstName,lastName:profileDraft.lastName,institution:profileDraft.institution,designation:profileDraft.designation,affiliationType:profileDraft.affiliationType||'independent',expertise:profileDraft.expertise,photoId:profileDraft.photoId}:null,details=applicationDetails(f,track,profileDraft||application.profile,application.applicationModel);
    try { const result = await accountApi<{ item: Application;profileRevision?:string }>(`/me/applications/${track}`, "PATCH", { version: application.version, action: saving?"save":"submit", details,...profile?{profile,profileRevision}:application.kind==='role_upgrade'&&profileRevision?{profileRevision}:{},...!saving&&f.has("currentApplicationAgreements")?{acceptTerms:true,legalVersions:formLegalVersions(f)}:{} }); setApplication(result.item);if(result.profileRevision)setProfileRevision(result.profileRevision);if(profile)setUser(value=>value?{...value,name:profile.firstName+" "+profile.lastName}:value);setDetailsDirty(false);setStale(false);if(!saving)setNeedsLegal(false);if(profile)router.refresh(); if(!saving){setStep(3);if(roleApplication){router.replace("/portal/application?track="+track);router.refresh();}}else setMessage("Application draft saved. You can return to it from your account."); setBusy(false); }
    catch (err) { fail(err); }
  }

  const displaySteps=track==='photographer'?['Account','Verify email','Social links','Submitted']:steps;
  const isRoleUpgrade = application?.kind === "role_upgrade";
  const inlineCodeError = !statusOnly && step === 1 && errorField === "code";
  const statusHeading = statusOnly && !roleApplication;
  const progress = <Stepper current={isRoleUpgrade ? step - 2 : step} labels={isRoleUpgrade ? displaySteps.slice(2) : displaySteps} loading={loading} />;
  const content=loading?<p role="status">Loading your application…</p>:loadError?<><h1 ref={heading} tabIndex={-1}>Application unavailable</h1><p className="auth-error" role="alert">{loadError}</p><button className="btn btn-primary" type="button" onClick={()=>void retryApplication()}>Try again</button></>:<>
    {!statusOnly&&step===2&&<div className="auth-who">{applicationPhoto?<img src={applicationPhoto.url} alt="" width={44} height={44}/>:<span className="auth-who-initials" aria-hidden>{user?.name.trim().split(/\s+/).map(part=>[...part][0]).slice(0,2).join('').toUpperCase()||'PSF'}</span>}<div><strong>{user?.name}</strong><p title={user?.email}>{user?.email}</p></div><span className="auth-who-verified"><BadgeCheck size={14} aria-hidden/>Verified<span className="sr-only"> email</span></span></div>}
    {!statusOnly&&(step===0||step===2)&&<p className="eyebrow">{label} application</p>}
    {!statusOnly&&step===1&&<div className="mb-5"><IconBadge icon={MailCheck} tone="mint" /></div>}
    {statusHeading ? <div className="application-status-view flex flex-wrap items-center justify-between gap-3"><h1 ref={heading} tabIndex={-1}>Application status</h1>{application&&<span className="application-status-pill" data-status={application.status}>{statusPill[application.status]||application.status.replaceAll('_',' ')}</span>}</div>
     : <h1 ref={heading} tabIndex={-1}>{statusOnly?"Apply for another role":step === 0 ? "Create your account" : step === 1 ? "Check your email" : step === 2 ? track==='photographer'?"Your social links":track==='research'?"Your research profile":"About you" : application?.status === "approved" ? "Application approved" : application?.status === "permanently_rejected" ? "Application not accepted" : application?.status === "temporarily_rejected" ? "Application not accepted this time" : "Application submitted"}</h1>}
    {!statusOnly&&step===2&&track!=='photographer'&&<p className="source-signup-intro">{track==='research'?'We use this to verify your academic standing and match you with the right editors.':'Help our editors understand your background and what you want to write.'}</p>}
    {!statusOnly&&step===0&&<p className="source-signup-intro">This takes about three minutes. Fields marked * are required; everything else is optional.</p>}
    {application?.kind==="role_upgrade"&&<p className={roleEligible?"application-access-note":"application-status-banner"}>{roleEligible?"Your current contributor access continues while this application is reviewed.":<>Your previous contributor access is not currently available. This application is read-only. <Link href="/contact">Contact PSF</Link> before continuing.</>}</p>}
    {message&&<p ref={feedback} tabIndex={-1} className="auth-success" role="status">{message}</p>}
    {error && !inlineCodeError && <p ref={feedback} id={feedbackId} tabIndex={-1} className="auth-error" role="alert"><AlertCircle size={16} aria-hidden />{error}</p>}
    {stale&&<button type="button" className="btn btn-outline application-reload" disabled={busy} onClick={()=>detailsDirty?setReloadConfirm(true):void reloadApplication()}>Reload saved application</button>}
    {statusOnly&&application&&<><ApplicationRecordHeader showStatus={!message&&!(roleApplication&&application.status==="draft")} item={application} user={user} topics={topics} photo={applicationPhoto} mayEdit={roleEligible} currentTrack={existingTrack} profileMode={roleApplication} compact={statusHeading}/>{application.kind==='role_upgrade'&&<p className="application-intro">Your account details are read-only here. They come from your saved profile. Update your profile before submitting if they need to change. <Link href="/portal/profile">Open your profile</Link>.</p>}</>}
    {statusOnly && !application ? <p className="auth-link-note"><Link href={"/sign-in?next=" + encodeURIComponent("/portal/application?track=" + track)}>Sign in</Link></p> : <>
      {step === 0 && <form method="post" className="auth-form source-signup" onSubmit={start}>
        <fieldset className="auth-signup-section">
          <legend>Your details</legend>
          <div className="grid sm:grid-cols-2 gap-5">
            <AccountField label="First name" name="firstName" autoComplete="given-name" minLength={2} maxLength={50} required defaultValue={accountDraft.firstName} error={fieldError("firstName")}/>
            <AccountField label="Last name" name="lastName" autoComplete="family-name" minLength={2} maxLength={50} required defaultValue={accountDraft.lastName} error={fieldError("lastName")}/>
          </div>
          <AccountField label="Email" name="email" type="email" autoComplete="email" maxLength={254} required defaultValue={accountDraft.email} hint="We will send a 6-digit code to verify it." error={fieldError("email")}/>
          <div className="grid sm:grid-cols-2 gap-5 items-start">
            <PasswordField autoComplete="new-password" error={fieldError("password")} onChange={setPassword} source>
              <div className="grid grid-cols-4 gap-1.5" aria-hidden>{[1, 2, 3, 4].map(level => <span key={level} className={clsx("h-1.5 rounded-full transition", strength < level ? "bg-line" : strength <= 1 ? "bg-danger-700" : strength === 2 ? "bg-attn-700" : "bg-brand-600")} />)}</div>
              <p className="text-[13px] text-ink-500" aria-live="polite">{strength > 0 && <><strong className={clsx("font-semibold", strength <= 1 ? "text-danger-700" : strength === 2 ? "text-attn-700" : "text-brand-700")}>{strengthLabels[strength]}.</strong>{" "}</>}At least 10 characters with a letter and a number.</p>
            </PasswordField>
            <PasswordField name="confirmPassword" label="Confirm password" autoComplete="new-password" source error={fieldError("confirmPassword") || (confirmation && !passwordsMatch ? "Passwords don’t match." : undefined)} onChange={value => {
              setConfirmation(value);
              if (errorField === "confirmPassword") { setErrorField(""); setError(""); }
            }}>
              {passwordsMatch&&<p className="source-password-match text-[13px] text-brand-700 font-semibold flex items-center gap-1.5"><Check className="size-4" aria-hidden />Passwords match</p>}
            </PasswordField>
          </div>
        </fieldset>
        <fieldset className="auth-signup-section auth-signup-work">
          <legend>{track === "photographer" ? "Your profile" : "Your work"}</legend>
          {track !== "photographer" && <SignupExpertise topics={topics} selected={selected} disabled={busy} error={fieldError("expertise")} onChange={value => {
            setSelected(value);
            if (errorField === "expertise") { setError(""); setErrorField(""); }
          }} />}
          {track === "article" && <fieldset className="source-affiliation min-w-0">
            <legend className="text-sm font-semibold mb-2">Affiliation<span aria-hidden className="text-danger-700 ml-0.5">*</span></legend>
            <div className="flex flex-wrap gap-2">
              {([["independent", "Independent"], ["institution", "Associated with an institution"]] as const).map(([key, title]) => <label key={key} className={clsx("min-h-11 py-2 px-4 rounded-xl text-sm font-semibold cursor-pointer transition ring-1 text-left", affiliationType === key ? "bg-brand-800 text-white ring-brand-800" : "bg-white text-ink-700 ring-line-strong hover:ring-brand-300")}>
                <input className="sr-only" type="radio" name="affiliationType" value={key} checked={affiliationType === key} disabled={busy} required onChange={() => {
                  setAffiliationType(key);
                  if (key === "independent") setAccountDraft(value => ({ ...value, institution: "" }));
                }} />{title}
              </label>)}
            </div>
            <small className="block mt-2">Tell us whether you write independently or on behalf of an institution or university.</small>
          </fieldset>}
          {track !== "photographer" && <div className="grid sm:grid-cols-2 gap-5 items-start">
            {(track === "research" || affiliationType === "institution") && <>
              <AccountField label="Institution / University" name="institution" list="signup-institutions" autoComplete="organization" maxLength={120} required defaultValue={accountDraft.institution} placeholder={track === "research" ? "For example, Quaid-i-Azam University" : "For example, National Defence University"} error={fieldError("institution")}/>
              <datalist id="signup-institutions">{institutions.map(value => <option key={value} value={value}/>)}</datalist>
            </>}
            <AccountField label="Designation" name="designation" list="designations" autoComplete="organization-title" maxLength={80} required={track === "research"} defaultValue={accountDraft.designation} placeholder={track === "research" ? "For example, MPhil candidate or Lecturer" : affiliationType === "independent" ? "For example, Analyst or Retired officer" : "For example, Lecturer"} hint={track === "article" ? "Optional." : undefined} error={fieldError("designation")}/>
            <datalist id="designations">{["Student", "Research Associate", "Lecturer", "Retired Officer", "Analyst", "Journalist"].map(value => <option value={value} key={value}/>)}</datalist>
          </div>}
          <ProfilePhotoField title="Profile picture" photo={photoSelection?{id:String(photoSelection.form.get('uploadId')),url:photoSelection.preview,alt:String(photoSelection.form.get('alt')),credit:String(photoSelection.form.get('credit'))}:null} disabled={busy} onChange={()=>setPhotoSelection(null)} onPrepared={setPhotoSelection} sourceSignup/>
        </fieldset>
        <div className="auth-signup-agreements space-y-5">
          <LegalAcknowledgement disabled={busy}/>
          <Challenge attempt={attempt}/>
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
            <Link className="source-signup-back inline-flex min-h-12 justify-center items-center gap-2 px-5 rounded-full text-sm font-semibold text-brand-800 hover:bg-brand-50 transition" href="/join"><ArrowLeft className="size-4" aria-hidden />Back to choose a track</Link>
            <button className="min-h-12 px-5 sm:px-8 rounded-full bg-brand-800 text-white font-semibold inline-flex items-center justify-center gap-2 hover:bg-brand-700 transition disabled:opacity-60" disabled={busy||challengeUnavailable}>{busy?"Sending verification code…":"Continue"}<ArrowRight className="size-4" aria-hidden /></button>
          </div>
        </div>
      </form>}
      {step === 1 && <>
        <p className="source-signup-intro">If this email can be registered, a 6-digit code was sent to <strong>{maskedEmail}</strong>. It expires in 10 minutes.</p>
        <form method="post" className="auth-form source-verify-form" ref={otpForm} onSubmit={verify}>
          <OtpCode value={code} onChange={setCode} disabled={busy} invalid={!!error&&errorField==="code"} describedBy={error?feedbackId:undefined}/>
          {error && inlineCodeError && <p ref={feedback} id={feedbackId} tabIndex={-1} className="source-verify-error text-[14px] font-semibold" role="alert">{error}</p>}
          <div className="flex items-center justify-between gap-4 text-sm">
            {countdown > 0 ? <span className="text-ink-500">Resend code in <strong className="tabular-nums">{Math.floor(countdown / 60)}:{String(countdown % 60).padStart(2, "0")}</strong></span> : <button type="button" className="source-verify-link" disabled={busy} onClick={async()=>{
              setBusy(true);setError("");
              try { await accountApi("/auth/signup/resend","POST",{challenge});setCountdown(60);setCode("");setBusy(false); } catch(err) { fail(err); }
            }}>Resend code</button>}
            <button type="button" className="source-verify-link" disabled={busy} onClick={()=>{setStep(0);setError("");setChallenge("");setCode("");}}>Use a different email</button>
          </div>
          <button className="btn btn-primary w-full rounded-full mt-2" disabled={busy}>{busy?"Verifying…":"Verify email"}</button>
        </form>
        <p className="mt-6 text-sm text-ink-500">Can’t find it? Check your spam or promotions folder.</p>
      </>}
      {step === 2 && application && <>
        {(photoBusy||photoError)&&<section className="auth-feedback"><p role={photoError?'alert':'status'}>{photoBusy?'Saving your profile photo…':photoError}</p>{photoError&&<div className="btn-row"><button type="button" className="btn btn-outline" disabled={photoBusy} onClick={()=>void savePendingPhoto()}>Retry photo</button><button type="button" className="btn btn-ghost" disabled={photoBusy} onClick={()=>{setPhotoSelection(null);setPhotoError('');}}>Continue without photo</button></div>}</section>}
        <ApplicationDecisionFeedback item={application}/>
        <form method="post" className={statusOnly?"auth-form":"auth-form source-signup source-application-step"} onSubmit={submitApplication} onChange={markDetailsDirty} key={application.id+":"+formGeneration} onInvalidCapture={event=>{const target=event.target as HTMLElement;requestAnimationFrame(()=>target.scrollIntoView({block:"center",behavior:"instant"}));}}>
         <fieldset className="auth-application-fields" disabled={busy}>
          {statusOnly&&profileDraft&&application.kind==='signup'&&<ApplicationProfileEditor value={profileDraft} email={user?.email||''} topics={topics} photo={applicationPhoto} disabled={busy} onChange={value=>{setProfileDraft(value);markDetailsDirty();}} onPhoto={photo=>{setApplicationPhoto(photo);setProfileDraft(value=>value?{...value,photoId:photo?.id||null}:value);markDetailsDirty();}} fieldError={fieldError} legacy={application.applicationModel!=='november_2026'}/>}

          <ApplicationBackgroundFields registeredProfile={profileDraft||undefined} application={application} onUploading={setDocumentBusy} disabled={busy} onEdited={markDetailsDirty} fieldError={fieldError} sectioned={statusOnly}/>
          {needsLegal&&<section className="workspace-panel application-panel"><h2>Current agreements</h2><p>Review the updated policies before resubmitting. Your application draft is kept.</p><LegalAcknowledgement name="currentApplicationAgreements" disabled={busy}/></section>}
          {statusOnly&&<p className="application-update-note"><small>You can review your details before submitting. Once submitted, the application is read-only while our editors review it.</small></p>}
          <div className="btn-row application-actions source-application-actions">{!statusOnly&&<Link className="source-signup-back inline-flex min-h-12 justify-center items-center gap-2 px-5 rounded-full text-sm font-semibold text-brand-800 hover:bg-brand-50 transition" href="/join"><ArrowLeft className="size-4" aria-hidden />Back<span className="sr-only"> to choose a track</span></Link>}{statusOnly&&<button className="btn btn-ghost" type="submit" value="save" formNoValidate disabled={busy||stale||photoBusy||documentBusy}>Save draft</button>}<button className="btn btn-primary" type="submit" value="submit" disabled={busy||stale||photoBusy||documentBusy}><Send className="size-4" aria-hidden />{busy?"Saving…":application.status==="returned"?"Edit and resubmit":"Submit application"}</button></div>
         </fieldset>
        </form>
      </>}
      {step === 3 && application && !statusOnly && <>
        <div className="auth-success" role="status"><Check size={24}/><p>{application.status==="approved"?"Your application has been approved. You can now contribute through your dashboard.":application.status==="permanently_rejected"?"This application has not been accepted and cannot be resubmitted.":application.status==="temporarily_rejected"?"This application has not been accepted this time. Read the feedback and reapplication date on your application status page.":"Your application is under review. We will email you when a decision is made."}</p></div>
        <dl className="auth-summary"><dt>Name</dt><dd>{user?.name}</dd><dt>Email</dt><dd>{user?.email}</dd><dt>Track</dt><dd>{label}</dd>{application.submittedAt&&<><dt>Submitted</dt><dd>{date(application.submittedAt)}</dd></>}</dl>
        <div className="btn-row"><Link className="btn btn-primary" href={application.status==="approved"?"/portal":"/"}>{application.status==="approved"?"Open dashboard":"Back to home"}</Link>{!statusOnly&&<Link className="btn btn-outline" href={"/portal/application?track="+track}>View application status</Link>}</div>
      </>}
      {step===3&&application&&statusOnly&&<><ApplicationStatusTimeline item={application} questions={infoRequests} compact={statusHeading}/><ApplicationInformationHistory items={infoRequests} hasMore={infoRequestsHasMore}/>{application.status==='info_requested'&&roleEligible&&infoRequests.find(q=>!q.repliedAt&&!q.closedAt)&&<ApplicationInformationReply key={infoRequests.find(q=>!q.repliedAt&&!q.closedAt)!.id} track={track} version={application.version} question={infoRequests.find(q=>!q.repliedAt&&!q.closedAt)!} onEdited={markDetailsDirty} onReload={()=>detailsDirty?setReloadConfirm(true):void reloadApplication()} onSent={result=>{setApplication(result.item);setInfoRequests(result.infoRequests);setInfoRequestsHasMore(result.infoRequestsHasMore);setDetailsDirty(false);setStale(false);setMessage('Response sent. Our team will continue reviewing your application.');router.refresh();}}/>}<ApplicationDecisionFeedback item={application}/>{application.status==='temporarily_rejected'&&<ApplicationReapplicationPanel item={application} disabled={busy||stale||!roleEligible} onRefresh={loadApplication} onReapply={async()=>{if(busy||stale||!roleEligible)return;setBusy(true);setError('');try{await accountApi(`/me/applications/${track}`,'PATCH',{version:application.version,action:'reapply'});await loadApplication();setDetailsDirty(false);setStale(false);setFormGeneration(value=>value+1);setMessage('Your application draft is ready. Review your details and current agreements before submitting again.');router.refresh();}catch(err){fail(err);}finally{setBusy(false);}}}/>}{application.status==='approved'&&<div className="application-welcome"><CircleCheck className="size-8 shrink-0" aria-hidden/><p>Welcome to Pakistan Strategic Forum. Your contributor access is ready.</p><Link className="btn btn-primary rounded-full" href="/portal">Open contributor dashboard</Link></div>}<details className="application-more" open={!statusHeading||undefined}><summary>{application.status==='pending'?'View or withdraw your application':'View your application'}</summary><ApplicationReadSummary item={application}/><p className="application-update-note">Account notifications use {user?.email}.</p>{application.status==='pending'&&<form method="post" className="auth-form application-withdraw" onSubmit={async event=>{event.preventDefault();if(busy)return;setBusy(true);setError('');try{const result=await accountApi<{item:Application}>(`/me/applications/${track}`,'PATCH',{version:application.version,action:'withdraw'});await loadApplication();setDetailsDirty(false);setStale(false);setFormGeneration(value=>value+1);setMessage('Application withdrawn. You can now edit and save it before resubmitting.');router.refresh();}catch(err){fail(err);}finally{setBusy(false);}}}><label className="auth-check"><input type="checkbox" required disabled={busy}/><span>I want to withdraw this application from review so I can edit it.</span></label><button className="btn btn-outline" disabled={busy||stale}>{busy?'Withdrawing…':'Withdraw application'}</button></form>}</details></>}

    </>}
  </>;
  return <><SettingsLeaveGuard dirty={detailsDirty||busy&&step>=2||!!photoSelection||photoBusy||documentBusy}/>{statusOnly?<>{content}</>:<div className={clsx("auth-flow",step===1&&"mx-auto max-w-[416px]")}>{progress}<section className="auth-panel source-auth-card" aria-busy={loading||undefined}>{content}</section></div>}{reloadConfirm&&<WorkspaceDialog title="Reload the saved application?" onClose={()=>setReloadConfirm(false)}><div className="workspace-modal-body"><p>Your unsaved edits will be discarded. Load the current saved record to continue with its latest status and version.</p></div><div className="workspace-modal-actions"><div className="btn-row"><button type="button" className="btn btn-outline" data-dialog-cancel onClick={()=>setReloadConfirm(false)}>Keep editing</button><button type="button" className="btn btn-primary" disabled={busy} onClick={()=>void reloadApplication()}>Reload saved application</button></div></div></WorkspaceDialog>}</>;
}
