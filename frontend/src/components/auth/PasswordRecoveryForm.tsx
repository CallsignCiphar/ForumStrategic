"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { accountApi, AccountError } from "@/lib/auth-client";
import { isPasswordResetLinkToken, resetLinkUnavailable } from "../../../../shared/auth-links";
import { Challenge,useChallengeAvailability } from "./Challenge";
import { PasswordField } from "./PasswordField";

type Inspection = "checking" | "ready" | "unavailable" | "error";
export function PasswordRecoveryForm({ token }: { token?: string }) {
 const challengeUnavailable=useChallengeAvailability();
  const reset = token !== undefined;
  const [inspection, setInspection] = useState<Inspection>(reset ? isPasswordResetLinkToken(token) ? "checking" : "unavailable" : "ready");
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [done, setDone] = useState(false), [attempt, setAttempt] = useState(0);
  const [field, setField] = useState<string>();
  const feedback = useRef<HTMLParagraphElement>(null), success = useRef<HTMLParagraphElement>(null);
  const inspectionRequest = useRef<AbortController | null>(null), retrying = useRef(false);
  const formRef = useRef<HTMLFormElement>(null), unavailableHeading = useRef<HTMLHeadingElement>(null);
  const inspect = useCallback(async () => {
    inspectionRequest.current?.abort();
    const request = new AbortController(); inspectionRequest.current = request;
    const signal = request.signal;
    if (token === undefined) return;
    if (!isPasswordResetLinkToken(token)) { setInspection("unavailable"); return; }
    setInspection("checking"); setError("");
    try {
      await accountApi("/auth/reset/inspect", "POST", { token }, signal);
      if (!signal?.aborted) setInspection("ready");
    } catch (err) {
      if (signal?.aborted) return;
      if (err instanceof AccountError && (err.code === "reset_link_unavailable" || err.field === "token")) {
        setInspection("unavailable");
      } else { setInspection("error"); setError((err as Error).message); }
    }
  }, [token]);
  useEffect(() => { void inspect(); return () => inspectionRequest.current?.abort(); }, [inspect]);
  useEffect(() => { if (error) feedback.current?.focus(); }, [error]);
  useEffect(() => { if (done) success.current?.focus(); }, [done]);
  useEffect(() => {
    if (inspection === "unavailable") unavailableHeading.current?.focus();
    if (inspection === "ready" && retrying.current) { retrying.current = false; formRef.current?.querySelector<HTMLInputElement>("input")?.focus(); }
  }, [inspection]);

  if (reset && inspection === "unavailable") return <>
    <h1 ref={unavailableHeading} tabIndex={-1}>Reset link unavailable</h1><p>{resetLinkUnavailable}</p>
    <p>Reset links are valid for 60 minutes and can only be used once.</p>
    <div className="auth-form"><Link className="btn btn-primary" href="/forgot-password">Request a new link</Link></div>
    <p className="auth-link-note"><Link href="/sign-in">Back to sign in</Link></p>
  </>;
  if (reset && inspection !== "ready") return <>
    <h1>Reset your password</h1>
    {inspection === "checking" ? <p role="status">Checking your reset link…</p> : <>
      <p ref={feedback} tabIndex={-1} className="auth-error" role="alert">{error}</p>
      <div className="auth-form"><button type="button" className="btn btn-primary" onClick={() => { retrying.current = true; void inspect(); }}>Try again</button></div>
      <p className="auth-link-note"><Link href="/forgot-password">Request a new link</Link></p>
    </>}
  </>;
  return <>
    <h1>{done ? reset ? "Your password was changed." : "Check your email" : reset ? "Choose a new password" : "Reset your password"}</h1>
    {done ? <>
      <p ref={success} tabIndex={-1} className="auth-complete-message" role="status">{reset ? "Your password was changed. All other sessions have been signed out." : "If an account exists for that email, we’ve sent a reset link. Check your inbox and spam folder."}</p>
      {reset ? <div className="auth-complete-actions"><Link className="btn btn-primary" href="/sign-in">Sign in</Link></div> : <p className="auth-link-note auth-complete-link"><Link href="/sign-in">Back to sign in</Link></p>}
    </> : <>
      <p>{reset ? "Choose a password you haven’t used elsewhere." : "Enter your account email to request a reset link."}</p>
      <form ref={formRef} method="post" className="auth-form auth-recovery-form" aria-busy={busy} onSubmit={async e => {
        e.preventDefault(); if (busy) return;
        const data = new FormData(e.currentTarget);
        if (reset && data.get("password") !== data.get("confirmPassword")) { setField("confirmPassword"); setError("The passwords don’t match."); return; }
        setBusy(true); setError(""); setField(undefined);
        try {
          await accountApi(reset ? "/auth/reset" : "/auth/forgot", "POST", reset ? { token, password: data.get("password") } : { email: data.get("email"), challengeToken: data.get("cf-turnstile-response") || undefined });
          setDone(true);
        } catch (err) {
          if (reset && err instanceof AccountError && (err.code === "reset_link_unavailable" || err.field === "token")) { setInspection("unavailable"); }
          else { setError((err as Error).message); setField(err instanceof AccountError ? err.field : undefined); setAttempt(a => a + 1); }
        } finally { setBusy(false); }
      }}>
        {error && <p ref={feedback} tabIndex={-1} className="auth-error" role="alert">{error}</p>}
        {reset ? <>
          <PasswordField label="New password" hint="Use at least 10 characters, including a letter and a number." autoComplete="new-password" error={field === "password" ? error : undefined}/>
          <PasswordField name="confirmPassword" label="Confirm password" autoComplete="new-password" error={field === "confirmPassword" ? error : undefined}/>
        </> : <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>}
        {!reset && <Challenge attempt={attempt} action="forgot-password"/>}
        <button className="btn btn-primary" disabled={busy||!reset&&challengeUnavailable}>{busy ? "Please wait…" : reset ? "Reset password" : "Send reset link"}</button>
      </form>
      <p className="auth-link-note"><Link href="/sign-in">Back to sign in</Link>{reset && <> · <Link href="/forgot-password">Request a new link</Link></>}</p>
    </>}
  </>;
}
