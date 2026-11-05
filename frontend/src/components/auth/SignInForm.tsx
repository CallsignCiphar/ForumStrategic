"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle,Smartphone,KeyRound } from "lucide-react";
import {OtpCode} from "./OtpCode";
import { accountApi, AccountError, safeAccountDestination, type AccountUser } from "@/lib/auth-client";
import { Challenge,useChallengeAvailability } from "./Challenge";
import { PasswordField } from "./PasswordField";

export function SignInForm({ next }: { next: string | null }) {
  const feedback = useRef<HTMLParagraphElement>(null), email = useRef<HTMLInputElement>(null), codeInput = useRef<HTMLInputElement>(null), exportToken = useRef<string|null>(null);
  const [attempt, setAttempt] = useState(0), [needsChallenge, setNeedsChallenge] = useState(false);
  const [error, setError] = useState(""), [errorField, setErrorField] = useState<string>(), [errorCode,setErrorCode]=useState("");
  const [busy, setBusy] = useState(false), [mfa, setMfa] = useState(false), [locked, setLocked] = useState(false);
  const [recovery, setRecovery] = useState(false), [code, setCode] = useState(""), [trustDevice,setTrustDevice]=useState(true);
  const needsCode = mfa || locked,challengeUnavailable=useChallengeAvailability();
  const verificationUnavailable=needsChallenge&&challengeUnavailable;
  const validCode = recovery ? /^[a-fA-F0-9]{5}(-[a-fA-F0-9]{5}){3}$/.test(code) : /^\d{6}$/.test(code);
  const codeRequired=mfa||!locked,canVerify=!needsCode||validCode||locked&&!mfa&&!code.trim(),codeDescription=[errorField==="code"?"sign-in-error":null,locked&&!mfa?"sign-in-lock-help":null].filter(Boolean).join(" ")||undefined;
  useEffect(() => { if (needsCode) codeInput.current?.focus(); }, [needsCode, recovery, mfa, locked]);
  const [ready, setReady] = useState(false);
  useEffect(() => { exportToken.current = new URLSearchParams(window.location.hash.slice(1)).get("token"); setReady(true); }, [next]);
  useEffect(() => { if (error) feedback.current?.focus(); }, [error]);
  function back() {
    setMfa(false); setLocked(false); setRecovery(false); setCode(""); setError(""); setErrorField(undefined); setErrorCode("");
    requestAnimationFrame(() => email.current?.focus());
  }
  return <>
    {mfa&&<span className="auth-mfa-icon" aria-hidden="true">{recovery?<KeyRound size={24}/>:<Smartphone size={24}/>}</span>}
    <h1>{mfa ? recovery ? "Use a recovery code" : "Enter your code" : "Sign in"}</h1>
    {!mfa && <p>Use the email you registered with Pakistan Strategic Forum.</p>}
    {mfa && <p>{recovery ? "Enter one of the recovery codes saved when you set up two-factor authentication. Each code can be used once." : "Open your authenticator app and enter the six-digit code for PSF."}</p>}
    <form method="post" className="auth-form auth-sign-in" aria-busy={busy} onSubmit={async e => {
      e.preventDefault(); if (busy) return;
      const form = new FormData(e.currentTarget); setBusy(true); setError(""); setErrorField(undefined); setErrorCode("");
      try {
        await accountApi("/auth/login", "POST", { email: form.get("email"), password: form.get("password"), code: needsCode ? code.trim() || undefined : undefined, remember: form.get("remember") === "on", trustDevice: form.get("trustDevice") === "on", challengeToken: form.get("cf-turnstile-response") || undefined });
        const { user } = await accountApi<{ user: AccountUser | null }>("/auth/me");
        if (!user) throw new AccountError("session_unavailable", "We couldn’t keep you signed in. Allow cookies for PSF, then try again.");
        const fallback = user.mfaRecoveryPending || user.mfaRequired && !user.mfaEnabled ? "/portal/account?setup=2fa" : "/portal";
        let destination=user.mfaRecoveryPending || user.mfaRequired && !user.mfaEnabled ? fallback : safeAccountDestination(next, fallback);
        // Export tokens stay in the fragment throughout sign-in, away from request URLs and server logs.
        if(/^\/account-export\/[0-9a-f-]{36}$/i.test(destination)&&exportToken.current&&/^[A-Za-z0-9_-]{43}$/.test(exportToken.current))destination+='#token='+exportToken.current;
        window.location.assign(destination);
      } catch (err) {
        setAttempt(v => v + 1);
        if (err instanceof AccountError && err.code === "challenge_required") setNeedsChallenge(true);
        if (err instanceof AccountError && err.code === "locked") setLocked(true);
        if (err instanceof AccountError && err.code === "mfa_required") { setMfa(true); setLocked(false); }
        else { setError(err instanceof AccountError&&err.code==="challenge_required"&&challengeUnavailable?"Verification is temporarily unavailable. Please try again later.":err instanceof AccountError&&err.code==="locked"?"Sign-in is temporarily locked.":(err as Error).message); setErrorField(err instanceof AccountError ? err.field : undefined); setErrorCode(err instanceof AccountError ? err.code : ""); }
        setBusy(false);
      }
    }}>
      {error && <p id="sign-in-error" ref={feedback} tabIndex={-1} className="auth-error" role="alert"><AlertCircle size={16} aria-hidden/><span>{error}{errorCode==="unauthorized"&&<small className="auth-invitation-help">If you were invited to PSF, use the invitation link in your email to finish setting up your account.</small>}{["suspended","banned"].includes(errorCode)&&<Link className="auth-feedback-action" href="/contact">Contact PSF</Link>}</span></p>}
      <div className="auth-credentials" hidden={mfa}>
        <label>Email<input ref={email} type="email" name="email" autoComplete="username" maxLength={254} required/></label>
        <PasswordField/>
        <fieldset className="auth-session"><legend>Session</legend><div className="auth-options"><label className="auth-check"><input type="checkbox" name="remember"/>Keep me signed in</label><Link className="auth-forgot" href="/forgot-password">Forgot password?</Link></div></fieldset>
      </div>
      {needsCode && <>
        {recovery ? <label>Recovery code<input ref={codeInput} name="recovery-code" disabled={busy} value={code} onChange={e => { setCode(e.target.value); setErrorField(undefined); }} autoComplete="one-time-code" pattern="[a-fA-F0-9]{5}(-[a-fA-F0-9]{5}){3}" maxLength={23} required={codeRequired} autoFocus aria-invalid={errorField === "code" || undefined} aria-describedby={codeDescription}/></label> : mfa ? <OtpCode label="Authentication code" value={code} onChange={value=>{setCode(value);setErrorField(undefined);}} disabled={busy} invalid={errorField==="code"} describedBy={codeDescription}/> : <label>Authentication code<input ref={codeInput} className="auth-totp" name="authentication-code" value={code} onChange={e => { setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); setErrorField(undefined); }} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required={codeRequired} autoFocus disabled={busy} aria-invalid={errorField === "code" || undefined} aria-describedby={codeDescription}/></label>}
      </>}
      {needsCode && !recovery && <label className="auth-check"><input type="checkbox" name="trustDevice" checked={trustDevice} onChange={e=>setTrustDevice(e.target.checked)} disabled={busy}/>Trust this device for up to two days, if permitted by site settings. Only use this on a device you control.</label>}
      {locked&&!mfa&&<p id="sign-in-lock-help" className="auth-code-help">If you use two-factor authentication, enter a current code to verify now. Otherwise leave this blank and try again after the lock expires. Locks last up to 15 minutes.</p>}
      {needsChallenge && !verificationUnavailable && <Challenge action="login" attempt={attempt}/>}
      <button className="btn btn-primary" disabled={!ready || busy || verificationUnavailable || !canVerify}>{busy ? mfa ? "Verifying…" : "Signing in…" : mfa ? "Verify" : "Sign in"}</button>
      {needsCode && <div className="auth-mfa-actions"><button className="text-button" type="button" disabled={busy} onClick={() => { setRecovery(v => !v); setCode(""); setError(""); setErrorField(undefined); setErrorCode(""); }}>{recovery ? "Use an authenticator code" : "Use a recovery code instead"}</button><button className="text-button" type="button" disabled={busy} onClick={back}>Back to sign in</button></div>}
    </form>
    {!mfa && <p className="auth-link-note">New to PSF? <Link href="/join">Write for PSF</Link></p>}
  </>;
}
