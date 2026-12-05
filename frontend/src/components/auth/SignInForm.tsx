"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle,ArrowLeft,ArrowRight,Smartphone,KeyRound,Lock,LogIn } from "lucide-react";
import {OtpCode} from "./OtpCode";
import { accountApi, AccountError, safeAccountDestination, type AccountUser } from "@/lib/auth-client";
import { Challenge,useChallengeAvailability } from "./Challenge";
import { PasswordField } from "./PasswordField";
import { AuthTitle, IconBadge } from "./AuthPresentation";
import { btn } from "@/components/ui";

export function SignInForm({ next, accountReady=false, accountDeactivated=false }: { next: string | null; accountReady?:boolean; accountDeactivated?:boolean }) {
  const feedback = useRef<HTMLParagraphElement>(null), email = useRef<HTMLInputElement>(null), codeInput = useRef<HTMLInputElement>(null), exportToken = useRef<string|null>(null);
  const [attempt, setAttempt] = useState(0), [needsChallenge, setNeedsChallenge] = useState(false);
  const [error, setError] = useState(""), [errorField, setErrorField] = useState<string>(), [errorCode,setErrorCode]=useState("");
  const [busy, setBusy] = useState(false), [mfa, setMfa] = useState(false), [locked, setLocked] = useState(false);
  const [recovery, setRecovery] = useState(false), [code, setCode] = useState(""), [trustDevice,setTrustDevice]=useState(false);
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
    <section className="auth-panel source-auth-card">
    <AuthTitle title={mfa ? "Enter your code" : "Sign in"}
      icon={mfa ? <IconBadge icon={recovery ? KeyRound : Smartphone} /> : undefined}
      desc={mfa ? recovery ? "Enter one of the backup codes you saved when you set up two-factor authentication." : "Open your authenticator app and enter the 6-digit code for Pakistan Strategic Forum." : "Use the email you registered with Pakistan Strategic Forum."} />
    <form method="post" className="auth-form auth-sign-in source-credential-form" data-mfa={mfa || undefined} aria-busy={busy} onSubmit={async e => {
      e.preventDefault(); if (busy) return;
      if (mfa && !validCode) { setError(recovery ? "Enter one of your backup codes." : "Enter the 6-digit code from your authenticator app."); setErrorField("code"); setErrorCode(""); return; }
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
        else {
          const reason=err instanceof AccountError?err.code:"";
          const message=reason==="challenge_required"&&challengeUnavailable?"Verification is temporarily unavailable. Please try again later."
            :reason==="locked"?"Sign-in is temporarily locked."
            :reason==="mfa_invalid"&&recovery?"That backup code didn’t work. Enter an unused backup code."
            :(err as Error).message;
          setError(message); setErrorField(err instanceof AccountError ? err.field : undefined); setErrorCode(reason);
        }
        setBusy(false);
      }
    }}>
      {!error&&!needsCode&&accountDeactivated&&<p className="auth-success" role="status">Your account is deactivated. <Link href="/contact" className="text-link">Contact PSF</Link> to request reactivation.</p>}
      {!error&&!needsCode&&!accountDeactivated&&accountReady&&<p className="auth-success" role="status">Account setup is complete. Sign in to continue.</p>}
      {error && <p id="sign-in-error" ref={feedback} tabIndex={-1} className="source-credential-alert" data-locked={locked || undefined} role="alert">{locked ? <Lock className="size-5 shrink-0" aria-hidden /> : <AlertCircle className="size-5 shrink-0" aria-hidden />}<span>{error}{errorCode==="unauthorized"&&<small className="auth-invitation-help">If you were invited to PSF, use the invitation link in your email to finish setting up your account.</small>}{["suspended","banned"].includes(errorCode)&&<> <Link className="auth-feedback-action" href="/contact">Contact PSF</Link></>}</span></p>}
      <div className="auth-credentials" hidden={mfa}>
        <label>Email<input ref={email} type="email" name="email" autoComplete="username" maxLength={254} aria-invalid={errorCode === "unauthorized" || errorField === "email" || undefined} aria-describedby={errorCode === "unauthorized" || errorField === "email" ? "sign-in-error" : undefined} required/></label>
        <PasswordField source />
        <fieldset className="auth-session">
          <legend>Session</legend>
          <div className="auth-options">
            <label className="auth-check"><input type="checkbox" name="remember" defaultChecked/><span>Keep me signed in</span></label>
            <Link className="auth-forgot" href="/forgot-password">Forgot password?</Link>
          </div>
        </fieldset>
      </div>
      {needsCode && <>
        {recovery ? <label>Backup code<input className="auth-backup-code" placeholder="xxxxx-xxxxx-xxxxx-xxxxx" ref={codeInput} name="recovery-code" disabled={busy} value={code} onChange={e => { setCode(e.target.value); setErrorField(undefined); }} autoComplete="one-time-code" pattern="[a-fA-F0-9]{5}(-[a-fA-F0-9]{5}){3}" maxLength={23} required={codeRequired} autoFocus aria-invalid={errorField === "code" || undefined} aria-describedby={codeDescription}/><small className="auth-backup-hint">Each backup code works once.</small></label> : mfa ? <OtpCode hideLabel label="Authentication code" value={code} onChange={value=>{setCode(value);setErrorField(undefined);}} disabled={busy} invalid={errorField==="code"} describedBy={codeDescription}/> : <label>Authentication code<input ref={codeInput} className="auth-totp" name="authentication-code" value={code} onChange={e => { setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); setErrorField(undefined); }} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required={codeRequired} autoFocus disabled={busy} aria-invalid={errorField === "code" || undefined} aria-describedby={codeDescription}/></label>}
      </>}
      {needsCode && !recovery && <label className="auth-check"><input type="checkbox" name="trustDevice" checked={trustDevice} onChange={e=>setTrustDevice(e.target.checked)} disabled={busy}/>Trust this device for up to two days, if permitted by site settings. Only use this on a device you control.</label>}
      {locked&&!mfa&&<p id="sign-in-lock-help" className="auth-code-help">If you use two-factor authentication, enter a current code to verify now. Otherwise leave this blank and try again after the lock expires. Locks last up to 15 minutes.</p>}
      {needsChallenge && !verificationUnavailable && <Challenge action="login" attempt={attempt}/>}
      <button className={btn("primary", "lg", mfa ? "w-full rounded-full" : "w-full rounded-full h-13")} disabled={!ready || busy || verificationUnavailable || !mfa && !canVerify}>{!mfa && <LogIn className="size-5 shrink-0" aria-hidden />}{busy ? mfa ? "Verifying…" : "Signing in…" : mfa ? "Verify" : "Sign in"}</button>
      {needsCode && <div className="auth-mfa-actions"><button className="source-mfa-mode" type="button" disabled={busy} onClick={() => { setRecovery(v => !v); setCode(""); setError(""); setErrorField(undefined); setErrorCode(""); }}>{recovery ? <Smartphone className="size-4 shrink-0" aria-hidden /> : <KeyRound className="size-4 shrink-0" aria-hidden />}{recovery ? "Use your authenticator app" : "Use a backup code instead"}</button><button className="source-mfa-back" type="button" disabled={busy} onClick={back}><ArrowLeft className="size-4 shrink-0" aria-hidden />Back to sign in</button></div>}
    </form>
    </section>
    {!mfa && <Link href="/join" className="mt-5 flex items-center justify-between gap-3 rounded-[22px] bg-mint-100 px-5 py-4 group">
      <span><span className="block text-sm text-ink-600">New to Pakistan Strategic Forum?</span><span className="block font-semibold text-brand-800">Write for us</span></span>
      <span className="size-10 shrink-0 rounded-full bg-white text-brand-800 grid place-items-center shadow-soft transition group-hover:translate-x-0.5"><ArrowRight className="size-5" aria-hidden /></span>
    </Link>}
  </>;
}
