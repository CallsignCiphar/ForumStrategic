"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { AuthFrame } from "../AuthFrame";

function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const { refresh } = useSession();
  const [err, setErr] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [mfa, setMfa] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setErr(null);
    try {
      await api("/auth/login", { body: { email: f.get("email"), password: f.get("password"), code: f.get("code") || undefined } });
      await refresh();
      // Only same-site relative paths are honoured (no open redirects).
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
    } catch (e) {
      const ae = e as ApiError;
      if (ae.code === "mfa_required") setMfa(true);
      else setErr(ae);
    }
    setBusy(false);
  }

  return (
    <>
      <h2>Sign in</h2>
      <p className="muted">Welcome back to Pakistan Strategic Forum.</p>
      <form className="form" onSubmit={submit} noValidate>
        {err && <p className="alert alert-error" role="alert">{err.message}</p>}
        <label>Email<input type="email" name="email" autoComplete="username" required maxLength={254} /></label>
        <label>Password<input type="password" name="password" autoComplete="current-password" required maxLength={128} /></label>
        {mfa && (
          <label>Authenticator code
            <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} placeholder="6-digit code" autoFocus required />
          </label>
        )}
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>{busy ? "Signing in…" : mfa ? "Verify and sign in" : "Sign in"}</button>
      </form>
      <div className="auth-links"><Link href="/forgot">Forgot password?</Link><Link href="/signup">Create an account</Link></div>
    </>
  );
}

export default function LoginPage() {
  return <AuthFrame><Suspense><LoginForm /></Suspense></AuthFrame>;
}
