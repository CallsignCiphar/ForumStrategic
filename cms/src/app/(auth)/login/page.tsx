"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, ApiError, PORTAL_URL } from "@/lib/api";
import { useSession } from "@/lib/session";

function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const { refresh } = useSession();
  const [err, setErr] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);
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
    <form method="post" className="form" onSubmit={submit} noValidate>
      {err && <p className="alert alert-error" role="alert">{err.message}</p>}
      <label>Email<input type="email" name="email" autoComplete="username" required maxLength={254} /></label>
      <label>Password<input type="password" name="password" autoComplete="current-password" required maxLength={128} /></label>
      {mfa && <label>Authenticator code<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} placeholder="6-digit code" autoFocus required /></label>}
      <button className="btn btn-primary btn-block" type="submit" disabled={!ready || busy}>{busy ? "Signing in…" : mfa ? "Verify and sign in" : "Sign in"}</button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <main className="cms-login">
      <div className="cms-login-card">
        <div className="cms-login-brand"><Image src="/psf-emblem-64.png" alt="" width={44} height={44} /><span><strong>PSF CMS</strong><span>Staff content management</span></span></div>
        <h1>Sign in to PSF CMS</h1>
        <Suspense><LoginForm /></Suspense>
        <p className="small muted">Forgot your password or need an account? Use the <a href={`${PORTAL_URL}/forgot`}>PSF Portal</a>. Access is limited to editors and staff, and every action is logged.</p>
      </div>
    </main>
  );
}
