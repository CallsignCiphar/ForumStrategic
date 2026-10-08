"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError, SITE_URL } from "@/lib/api";
import { useSession } from "@/lib/session";
import { AuthFrame } from "../AuthFrame";

export default function SignupPage() {
  const router = useRouter();
  const { refresh } = useSession();
  const [err, setErr] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setErr(null);
    try {
      await api("/auth/signup", { body: { name: f.get("name"), email: f.get("email"), password: f.get("password"), acceptTerms: f.get("terms") === "on" } });
      await refresh();
      router.replace("/dashboard?welcome=1");
    } catch (e) { setErr(e as ApiError); }
    setBusy(false);
  }
  const strength = pw.length === 0 ? 0 : pw.length < 10 ? 1 : pw.length < 14 || !/[^a-z]/i.test(pw) ? 2 : 3;

  return (
    <AuthFrame>
      <h2>Create your account</h2>
      <p className="muted">Readers save research and follow trackers. Writers and reviewers apply from their dashboard after signing up.</p>
      <form className="form" onSubmit={submit} noValidate>
        {err && <p className="alert alert-error" role="alert">{err.message}</p>}
        <label>Full name<input name="name" autoComplete="name" required minLength={2} maxLength={80} /></label>
        <label>Email<input type="email" name="email" autoComplete="email" required maxLength={254} /></label>
        <label>Password
          <input type="password" name="password" autoComplete="new-password" required minLength={10} maxLength={128} value={pw} onChange={(e) => setPw(e.target.value)} aria-describedby="pw-hint" />
          <span id="pw-hint" className="small muted">At least 10 characters. A short phrase is easiest to remember. Strength: {["—", "too short", "okay", "strong"][strength]}</span>
        </label>
        <label className="check"><input type="checkbox" name="terms" required /> I am 16 or over, and I agree to the <a href={`${SITE_URL}/terms`} target="_blank" rel="noopener">Terms of Use</a> and <a href={`${SITE_URL}/privacy`} target="_blank" rel="noopener">Privacy Policy</a>.</label>
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
      </form>
      <p className="muted center">Already have an account? <Link href="/login">Sign in</Link></p>
    </AuthFrame>
  );
}
