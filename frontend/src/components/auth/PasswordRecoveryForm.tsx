"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CircleCheck, Info, KeyRound, LockKeyhole, MailCheck } from "lucide-react";
import { accountApi, AccountError } from "@/lib/auth-client";
import { isPasswordResetLinkToken, resetLinkUnavailable } from "../../../../shared/auth-links";
import { Challenge,useChallengeAvailability } from "./Challenge";
import { PasswordField } from "./PasswordField";
import { AuthTitle, IconBadge } from "./AuthPresentation";
import { btn } from "@/components/ui";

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
    <AuthTitle headingRef={unavailableHeading} icon={<IconBadge icon={LockKeyhole} tone="attn" />} title="Reset link unavailable" desc={resetLinkUnavailable} />
    <p className="text-sm">Reset links are valid for 60 minutes and can only be used once.</p>
    <Link className={btn("primary", "lg", "mt-6 w-full rounded-full")} href="/forgot-password">Request a new link</Link>
    <BackToSignIn />
  </>;
  if (reset && inspection !== "ready") return <>
    <AuthTitle icon={<IconBadge icon={LockKeyhole} />} title="Reset your password" />
    {inspection === "checking" ? <p role="status">Checking your reset link…</p> : <>
      <p ref={feedback} tabIndex={-1} className="auth-error" role="alert">{error}</p>
      <div className="auth-form"><button type="button" className="btn btn-primary" onClick={() => { retrying.current = true; void inspect(); }}>Try again</button></div>
      <p className="auth-link-note"><Link href="/forgot-password">Request a new link</Link></p>
    </>}
  </>;
  return <>
    <AuthTitle title={done ? reset ? "Your password was changed." : "Check your email" : reset ? "Choose a new password" : "Reset your password"}
      icon={<IconBadge icon={done ? reset ? CircleCheck : MailCheck : reset ? LockKeyhole : KeyRound} tone={done ? "mint" : "brand"} />}
      desc={done ? <span ref={success} tabIndex={-1} role="status">{reset ? "Your password was changed. All other sessions have been signed out." : "If an account exists for that email, we’ve sent a reset link. It’s valid for 60 minutes. Check your inbox and spam folder."}</span> : reset ? undefined : "Enter the email you use for Pakistan Strategic Forum and we’ll send you a link to reset your password."} />
    {done ? <>
      {reset ? <Link className={btn("primary", "lg", "w-full rounded-full")} href="/sign-in">Sign in</Link> : <BackToSignIn />}
    </> : <>
      <form ref={formRef} method="post" className="auth-form auth-recovery-form source-credential-form" aria-busy={busy} onSubmit={async e => {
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
          <PasswordField label="New password" hint="Use at least 10 characters, including a letter and a number." autoComplete="new-password" error={field === "password" ? error : undefined} source />
          <PasswordField name="confirmPassword" label="Confirm password" autoComplete="new-password" error={field === "confirmPassword" ? error : undefined} source />
        </> : <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>}
        {!reset && <Challenge attempt={attempt} action="forgot-password"/>}
        <button className={btn("primary", "lg", "w-full rounded-full")} disabled={busy||!reset&&challengeUnavailable}>{busy ? "Please wait…" : reset ? "Reset password" : "Send reset link"}</button>
        {reset && <p className="flex items-center gap-2 text-sm text-ink-500"><Info className="size-4 shrink-0" aria-hidden />Resetting signs you out of all other devices.</p>}
      </form>
      <div className="flex flex-wrap items-center justify-between gap-x-4"><BackToSignIn />{reset && <Link href="/forgot-password" className="mt-6 inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 hover:underline">Request a new link</Link>}</div>
    </>}
  </>;
}

function BackToSignIn() {
  return <Link href="/sign-in" className="mt-6 inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold text-brand-700 hover:underline"><ArrowLeft className="size-4" aria-hidden />Back to sign in</Link>;
}
