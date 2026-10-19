"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { accountApi, AccountError, safeAccountDestination, type AccountUser } from "@/lib/auth-client";
import { Challenge } from "./Challenge";
import { PasswordField } from "./PasswordField";

export function SignInForm({ next }: { next: string | null }) {
  const feedback = useRef<HTMLParagraphElement>(null), email = useRef<HTMLInputElement>(null), exportToken = useRef<string|null>(null);
  const [attempt, setAttempt] = useState(0), [needsChallenge, setNeedsChallenge] = useState(false);
  const [error, setError] = useState(""), [errorField, setErrorField] = useState<string>();
  const [busy, setBusy] = useState(false), [mfa, setMfa] = useState(false), [locked, setLocked] = useState(false);
  const [recovery, setRecovery] = useState(false), [code, setCode] = useState("");
  const needsCode = mfa || locked;
  const [ready, setReady] = useState(false);
  useEffect(() => { exportToken.current = new URLSearchParams(window.location.hash.slice(1)).get("token"); setReady(true); }, [next]);
  useEffect(() => { if (error) feedback.current?.focus(); }, [error]);
  function back() {
    setMfa(false); setLocked(false); setRecovery(false); setCode(""); setError(""); setErrorField(undefined);
    requestAnimationFrame(() => email.current?.focus());
  }
  return <>
    <h1>{mfa ? recovery ? "Use a recovery code" : "Enter your code" : "Sign in"}</h1>
    {mfa && <p>{recovery ? "Enter one of the recovery codes saved when you set up two-factor authentication. Each code can be used once." : "Open your authenticator app and enter the six-digit code for PSF."}</p>}
    <form method="post" className="auth-form auth-sign-in" aria-busy={busy} onSubmit={async e => {
      e.preventDefault(); if (busy) return;
      const form = new FormData(e.currentTarget); setBusy(true); setError(""); setErrorField(undefined);
      try {
        await accountApi("/auth/login", "POST", { email: form.get("email"), password: form.get("password"), code: needsCode ? code.trim() || undefined : undefined, remember: form.get("remember") === "on", challengeToken: form.get("cf-turnstile-response") || undefined });
        const { user } = await accountApi<{ user: AccountUser }>("/auth/me");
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
        else { setError((err as Error).message); setErrorField(err instanceof AccountError ? err.field : undefined); }
        setBusy(false);
      }
    }}>
      {error && <p id="sign-in-error" ref={feedback} tabIndex={-1} className="auth-error" role="alert"><AlertCircle size={16}/>{error}</p>}
      <div className="auth-credentials" hidden={mfa}>
        <label>Email<input ref={email} type="email" name="email" autoComplete="username" maxLength={254} required/></label>
        <PasswordField/>
        <fieldset className="auth-session"><legend>Session</legend><div className="auth-options"><label className="auth-check"><input type="checkbox" name="remember"/>Keep me signed in</label></div></fieldset>
      </div>
      {needsCode && <>
        {recovery ? <label>Recovery code<input name="recovery-code" value={code} onChange={e => { setCode(e.target.value); setErrorField(undefined); }} autoComplete="one-time-code" pattern="[a-fA-F0-9]{5}(-[a-fA-F0-9]{5}){3}" maxLength={23} required autoFocus aria-invalid={errorField === "code" || undefined} aria-describedby={errorField === "code" ? "sign-in-error" : undefined}/></label> : <label>Authentication code<input className="auth-totp" name="authentication-code" value={code} onChange={e => { setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); setErrorField(undefined); }} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus disabled={busy} aria-invalid={errorField === "code" || undefined} aria-describedby={errorField === "code" ? "sign-in-error" : undefined}/></label>}
      </>}
      {(needsChallenge || attempt >= 2) && <Challenge action="login" attempt={attempt}/>}
      <button className="btn btn-primary" disabled={!ready || busy || (needsCode && !recovery && !/^\d{6}$/.test(code))}>{busy ? mfa ? "Verifying…" : "Signing in…" : mfa ? "Verify" : "Sign in"}</button>
      {!mfa && <Link className="auth-forgot" href="/forgot-password">Forgot password?</Link>}
      {needsCode && <div className="auth-mfa-actions"><button className="text-button" type="button" disabled={busy} onClick={() => { setRecovery(v => !v); setCode(""); setError(""); setErrorField(undefined); }}>{recovery ? "Use an authenticator code" : "Use a recovery code instead"}</button><button className="text-button" type="button" disabled={busy} onClick={back}>Back to sign in</button></div>}
    </form>
    {!mfa && <p className="auth-link-note">New to PSF? <Link href="/join">Write for PSF</Link></p>}
  </>;
}
