"use client";
import { useEffect, useRef, useState } from "react";
import { accountApi } from "@/lib/auth-client";
import { PasswordField } from "./PasswordField";

type Pending = { challenge: string; email: string; resendAfter: number; expiresIn: number };
export function EmailChangeForm({ email, mfaEnabled, onChanged }: { email: string; mfaEnabled: boolean; onChanged: () => Promise<void> }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [message, setMessage] = useState("");
  const [retryAt, setRetryAt] = useState(0), [remaining, setRemaining] = useState(0);
  const feedback = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (error || message) feedback.current?.focus(); }, [error, message]);
  useEffect(() => { const tick = () => setRemaining(Math.max(0, Math.ceil((retryAt - Date.now()) / 1000))); tick(); const timer = setInterval(tick, 1000); return () => clearInterval(timer); }, [retryAt]);
  const run = async (action: () => Promise<void>) => {
    setBusy(true); setError(""); setMessage("");
    try { await action(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return <section className="account-section account-email" aria-labelledby="email-heading">
    <h2 id="email-heading">Email address</h2>
    <p>Your current sign-in address is <strong>{email}</strong>. We’ll verify a new address before changing it.</p>
    {(error || message) && <p ref={feedback} tabIndex={-1} className={error ? "auth-error" : "auth-success"} role={error ? "alert" : "status"}>{error || message}</p>}
    {pending ? <form method="post" className="auth-form" onSubmit={e => {
      e.preventDefault(); const data = new FormData(e.currentTarget);
      void run(async () => { await accountApi("/auth/email", "PATCH", { challenge: pending.challenge, code: data.get("code") }); setPending(null); await onChanged(); setMessage("Email changed. Other devices have been signed out, and a notice was sent to your previous address."); });
    }}>
      <p>If <strong>{pending.email}</strong> is available, a verification code has been sent there. It expires in 10 minutes. Keep this page open.</p>
      <label>Six-digit verification code<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus disabled={busy}/></label>
      <button className="btn btn-primary" disabled={busy}>{busy ? "Verifying…" : "Verify and change email"}</button>
      <button className="btn btn-outline" type="button" disabled={busy} onClick={() => void run(async () => { await accountApi("/auth/email", "DELETE", { challenge: pending.challenge }); setPending(null); setMessage("Email change cancelled. Your original address is still active."); })}>Cancel email change</button>
      <button className="text-button" type="button" disabled={busy || remaining > 0} onClick={() => void run(async () => { await accountApi("/auth/email", "DELETE", { challenge: pending.challenge }); setPending(null); setMessage("Enter the address and your password again to request a new code."); })}>{remaining > 0 ? `Request another code in ${remaining}s` : "Request a new code or use another address"}</button>
    </form> : <form method="post" className="auth-form" onSubmit={e => {
      e.preventDefault(); const form = e.currentTarget, data = new FormData(form);
      void run(async () => { const next = await accountApi<Pending>("/auth/email", "POST", { email: data.get("email"), password: data.get("password"), code: data.get("code") || undefined }); form.reset(); setRetryAt(Date.now() + next.resendAfter * 1000); setPending(next); });
    }}>
      <label>New email address<input type="email" name="email" autoComplete="email" required maxLength={254} disabled={busy}/></label>
      <PasswordField label="Current password"/>
      {mfaEnabled && <label>Current authenticator code<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required disabled={busy}/><small>Use your authenticator app to confirm this change.</small></label>}
      <button className="btn btn-outline" disabled={busy}>{busy ? "Requesting verification…" : "Verify new email address"}</button>
    </form>}
  </section>;
}
