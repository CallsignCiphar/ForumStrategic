"use client";

import Link from "next/link";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { AuthFrame } from "../AuthFrame";

export default function ForgotPage() {
  const [done, setDone] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const r = await api<{ message: string }>("/auth/forgot", { body: { email: new FormData(e.currentTarget).get("email") } });
      setDone(r.message);
    } catch (e) { setErr((e as ApiError).message); }
  }
  return (
    <AuthFrame>
      <h1>Reset your password</h1>
      <p className="muted">Enter your email and we’ll send a link to choose a new password.</p>
      {done ? <p className="alert alert-ok" role="status">{done}</p> : (
        <form method="post" className="form" onSubmit={submit}>
          {err && <p className="alert alert-error" role="alert">{err}</p>}
          <label>Email<input type="email" name="email" autoComplete="email" required maxLength={254} /></label>
          <button className="btn btn-primary btn-block" type="submit">Send reset link</button>
        </form>
      )}
      <p className="muted center"><Link href="/login">Back to sign in</Link></p>
    </AuthFrame>
  );
}
