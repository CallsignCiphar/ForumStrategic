"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { AlertIcon, CheckIcon, InfoIcon } from "./Icons";

type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "success"; message: string }
  | { kind: "unavailable"; message: string }
  | { kind: "error"; message: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function NewsletterForm({ apiBase }: { apiBase: string }) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const consentRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [fieldError, setFieldError] = useState<{ field: "email" | "consent"; message: string } | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = email.trim();
    if (!EMAIL_RE.test(value)) {
      setFieldError({ field: "email", message: "Enter a valid email address, for example name@example.com." });
      inputRef.current?.focus();
      return;
    }
    if (!consent) {
      setFieldError({ field: "consent", message: "Please confirm you agree to receive the newsletter." });
      consentRef.current?.focus();
      return;
    }
    setFieldError(null);
    setStatus({ kind: "loading" });
    try {
      const res = await fetch(`${apiBase}/v1/newsletter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: value, consent, source: "web-home" }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; error?: { message: string } };
      if (res.ok) setStatus({ kind: "success", message: data.message ?? "Check your inbox to confirm your subscription." });
      else if (res.status === 503) setStatus({ kind: "unavailable", message: data.message ?? "Newsletter sign-up is not connected yet." });
      else setStatus({ kind: "error", message: data.error?.message ?? "Something went wrong. Please try again." });
    } catch {
      setStatus({ kind: "error", message: "We couldn’t reach the server. Check your connection and try again." });
    }
  }

  const errId = `${id}-err`;
  return (
    <form className="nl-form" onSubmit={onSubmit} noValidate>
      <label htmlFor={`${id}-email`}>Email address</label>
      <div className="nl-row">
        <input
          ref={inputRef}
          id={`${id}-email`}
          className="nl-input"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          placeholder="name@example.com"
          value={email}
          onChange={(e) => { setEmail(e.target.value); if (fieldError?.field === "email") setFieldError(null); }}
          aria-invalid={fieldError?.field === "email" || undefined}
          aria-describedby={fieldError?.field === "email" ? errId : undefined}
          required
        />
      </div>
      <label className="nl-consent">
        <input ref={consentRef} type="checkbox" checked={consent} aria-invalid={fieldError?.field === "consent" || undefined} aria-describedby={fieldError?.field === "consent" ? errId : undefined} onChange={(e) => { setConsent(e.target.checked); if (fieldError?.field === "consent") setFieldError(null); }} />
        <span>
          I agree to receive the PSF newsletter and understand I can unsubscribe at any time. See our{" "}
          <Link href="/privacy">privacy notice</Link>.
        </span>
      </label>
      {fieldError && (
        <p id={errId} className="field-error" role="alert">
          {fieldError.message}
        </p>
      )}
      <button className="btn btn-primary nl-submit" type="submit" disabled={status.kind === "loading"}>
          {status.kind === "loading" ? (<><span className="spinner spinner-light" aria-hidden="true" /> Submitting</>) : "Subscribe"}
      </button>
      <div aria-live="polite">
        {status.kind === "success" && (
          <p className="nl-status" data-tone="success"><CheckIcon /> {status.message}</p>
        )}
        {status.kind === "unavailable" && (
          <p className="nl-status" data-tone="warning"><InfoIcon /> {status.message}</p>
        )}
        {status.kind === "error" && (
          <p className="nl-status" data-tone="error"><AlertIcon /> {status.message}</p>
        )}
      </div>
    </form>
  );
}
