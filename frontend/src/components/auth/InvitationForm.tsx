"use client";
import {isInvitationLinkToken,invitationLinkUnavailable} from '../../../../shared/auth-links';
import {LegalAcknowledgement,formLegalVersions} from '@/components/LegalAcknowledgement';
import {useCallback,useEffect,useId,useRef,useState} from 'react';
import Link from 'next/link';
import {accountApi,AccountError} from '@/lib/auth-client';
import {PasswordField} from './PasswordField';
import {Clock} from 'lucide-react';
import {AuthTitle, IconBadge} from './AuthPresentation';
import {btn} from '@/components/ui';
type Invite={name:string;email:string;roles:string[];mfaRequired:boolean;isPublic:boolean};
export function InvitationForm({token}:{token:string}){
 const validToken=isInvitationLinkToken(token),inspectionRequest=useRef<AbortController|null>(null);
 const [invite,setInvite]=useState<Invite|null>(null),[error,setError]=useState(''),[field,setField]=useState<string>(),[busy,setBusy]=useState(false),[loading,setLoading]=useState(validToken),[requested,setRequested]=useState(false),[isPublic,setPublic]=useState(false),feedback=useRef<HTMLParagraphElement>(null),id=useId();
 const inspect=useCallback(async()=>{inspectionRequest.current?.abort();const request=new AbortController();inspectionRequest.current=request;const signal=request.signal;setInvite(null);setRequested(false);if(!validToken){setError('');setLoading(false);return;}setLoading(true);setError('');try{const value=await accountApi<Invite>('/auth/invitation','POST',{action:'inspect',token},signal);setInvite(value);setPublic(value.isPublic);}catch(e){if(!signal?.aborted)setError((e as Error).message);}finally{if(!signal?.aborted)setLoading(false);}},[token,validToken]);
 useEffect(()=>{void inspect();return()=>inspectionRequest.current?.abort();},[inspect]);useEffect(()=>{if(error||requested)feedback.current?.focus();},[error,requested]);
 async function renew(){setBusy(true);setError('');try{await accountApi('/auth/invitation/request','POST',{token});setRequested(true);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 const unavailable = !loading && !invite;
 const errorNotice = error && <p id={id} ref={feedback} tabIndex={-1} className="auth-error" role="alert">{error}</p>;
 if (!invite) return <div className={unavailable ? "text-center" : undefined}>
  <AuthTitle title={unavailable ? "Invitation link unavailable" : "Set up your account"}
   desc={validToken ? undefined : invitationLinkUnavailable}
   icon={unavailable ? <span className="flex justify-center"><IconBadge icon={Clock} tone="attn" /></span> : undefined} />
  {errorNotice}
  {loading ? <p role="status">Checking your invitation…</p> : <>
   <p>Invitation links are single-use and expire after 72 hours. PSF can review an eligible account and send a new link.</p>
   {requested ? <p ref={feedback} tabIndex={-1} className="auth-success mt-6 rounded-2xl" role="status">If this invitation is eligible, PSF administrators will review your request for a new link.</p> : validToken ?
    <div className="mt-6 grid gap-3">
     <button type="button" className={btn("primary", "lg", "w-full rounded-full")} disabled={busy} onClick={()=>void renew()}>{busy ? "Requesting…" : "Request a new link"}</button>
     <button type="button" className={btn("secondary", "md", "w-full rounded-full")} disabled={busy} onClick={()=>void inspect()}>Try again</button>
    </div> : <Link className={btn("primary", "lg", "mt-6 w-full rounded-full")} href="/contact">Contact PSF</Link>}
   {validToken && <p className="auth-link-note"><Link href="/contact">Contact PSF</Link></p>}
  </>}
 </div>;
 return <>
  <AuthTitle eyebrow={invite.mfaRequired ? "Step 1 of 2" : undefined} title="Set up your account" desc="You have been invited to join Pakistan Strategic Forum." />
  <dl className="rounded-2xl bg-canvas divide-y divide-line mb-7">
   {[["Name", invite.name], ["Email", invite.email], [invite.roles.length === 1 ? "Role" : "Roles", invite.roles.join(", ")]].map(([key, value]) =>
    <div key={key} className="grid gap-1 px-4 py-3 text-[15px] sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-4"><dt className="text-ink-500">{key}</dt><dd className="min-w-0 font-semibold wrap-anywhere sm:text-right">{key==="Email"?value.split(/([.@+_-])/).map((part,index)=><span key={index}>{part}{/[.@+_-]/.test(part)&&<wbr/>}</span>):value}</dd></div>)}
  </dl>
  {errorNotice}
  <form method="post" className="auth-form source-credential-form" onSubmit={async e=>{
   e.preventDefault();
   if (busy) return;
   const fields = new FormData(e.currentTarget);
   if (fields.get('password') !== fields.get('confirmPassword')) { setError('The passwords don’t match.'); setField('confirmPassword'); return; }
   setBusy(true); setError(''); setField(undefined);
   try {
    const result = await accountApi<{next:string}>('/auth/invitation','POST',{action:'accept',token,legalVersions:formLegalVersions(fields),password:fields.get('password'),acceptTerms:fields.get('agreements')==='on',isPublic});
    window.location.replace(result.next);
   } catch (e) {
    setError((e as Error).message);
    setField(e instanceof AccountError ? e.field : undefined);
    setBusy(false);
   }
  }}>
   <fieldset disabled={busy} className="grid min-w-0 gap-5">
    <PasswordField autoComplete="new-password" hint="At least 10 characters, including a letter and a number." error={field==='password'?error:undefined} source />
    <PasswordField name="confirmPassword" label="Confirm password" autoComplete="new-password" error={field==='confirmPassword'?error:undefined} source />
    {invite.isPublic && <>
     <label className="auth-check"><input type="checkbox" checked={isPublic} onChange={e=>setPublic(e.target.checked)}/>Show my profile photo, biography and professional details on my eligible public author page.</label>
     <p className="small">Your email and education details remain private. You can change this choice later.</p>
    </>}
    <fieldset className="auth-agreements"><legend>Agreements</legend><LegalAcknowledgement disabled={busy}/></fieldset>
   </fieldset>
   {invite.mfaRequired && <p className="auth-feedback auth-invitation-mfa">Your role requires two-factor authentication. You will set up an authenticator and save your recovery codes next.</p>}
   <button className={btn("primary", "lg", "w-full rounded-full")} disabled={busy}>{busy ? "Setting up account…" : "Set password and continue"}</button>
  </form>
 </>;
}
