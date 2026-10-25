"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { AuthFrame } from "../AuthFrame";

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try { await api("/auth/reset", { body: { token, password: new FormData(e.currentTarget).get("password") } }); setOk(true); }
    catch (e) { setErr((e as ApiError).message); }
  }
  if (ok) return <><h2>Password changed</h2><p className="alert alert-ok">You’ve been signed out everywhere for safety. Sign in with your new password.</p><Link href="/login" className="btn btn-primary btn-block">Sign in</Link></>;
  return (
    <>
      <h2>Choose a new password</h2>
      <form method="post" className="form" onSubmit={submit}>
        {err && <p className="alert alert-error" role="alert">{err}</p>}
        <label>New password<input type="password" name="password" autoComplete="new-password" minLength={10} maxLength={128} required /></label>
        <button className="btn btn-primary btn-block" type="submit" disabled={!token}>Set password</button>
      </form>
    </>
  );
}
export default function ResetPage() { return <AuthFrame><Suspense><ResetForm /></Suspense></AuthFrame>; }
