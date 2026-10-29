"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, ApiError, SITE_URL } from "@/lib/api";
import { safeReturnTo } from "@/lib/navigation";
import { useSession } from "@/lib/session";
import { AuthFrame } from "../AuthFrame";

function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const { refresh } = useSession();
  const [err, setErr] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);
  const [mfa, setMfa] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setErr(null);
    try {
      await api("/auth/login", { body: { email: f.get("email"), password: f.get("password"), code: f.get("code") || undefined } });
      await refresh();
      // Only same-site relative paths are honoured (no open redirects).
      const destination = safeReturnTo(next, window.location.origin, SITE_URL);
      if (destination.startsWith("/")) router.replace(destination); else window.location.assign(destination);
    } catch (e) {
      const ae = e as ApiError;
      if (ae.code === "mfa_required") setMfa(true);
      else setErr(ae);
    }
    setBusy(false);
  }

  return (
    <>
      <h1>Sign in</h1>
      <p className="muted">Welcome back to Pakistan Strategic Forum.</p>
      <form method="post" className="form" onSubmit={submit}>
        {err && <p className="alert alert-error" role="alert">{err.message}</p>}
        <label>Email<input type="email" name="email" autoComplete="username" required maxLength={254} /></label>
        <label>Password<span className="password-field"><input type={showPassword ? "text" : "password"} name="password" autoComplete="current-password" required maxLength={128} /><button type="button" aria-pressed={showPassword} onClick={() => setShowPassword((v) => !v)}>{showPassword ? "Hide" : "Show"}</button></span></label>
        {mfa && (
          <label>Authenticator code
            <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} placeholder="6-digit code" autoFocus required />
          </label>
        )}
        <button className="btn btn-primary btn-block" type="submit" disabled={!ready || busy}>{busy ? "Signing in…" : mfa ? "Verify and sign in" : "Sign in"}</button>
      </form>
      <div className="auth-links"><Link href="/forgot">Forgot password?</Link><Link href={`/signup${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Create an account</Link></div>
    </>
  );
}

export default function LoginPage() {
  return <AuthFrame><Suspense><LoginForm /></Suspense></AuthFrame>;
}
