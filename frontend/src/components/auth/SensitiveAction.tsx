"use client";
import { useEffect, useRef, useState } from "react";
import { accountApi } from "@/lib/auth-client";
import { WorkspaceDialog } from "@/components/workspace/WorkspaceDialog";
import { PasswordField } from "./PasswordField";
import "./sensitive-action.css";

/** Raw proof stays in a closure, never a URL, browser storage or DOM attribute. */
export function useSensitiveAction() {
  const [action, setAction] = useState<string | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const pending = useRef<{ resolve: (token: string) => void; reject: (error: Error) => void } | null>(null);
  const trigger = useRef<HTMLElement | null>(null), feedback = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (error) feedback.current?.focus(); }, [error]);
  useEffect(() => () => { pending.current?.reject(new DOMException("Verification cancelled.", "AbortError")); pending.current = null; }, []);
  function verify(action: string) {
    if (pending.current) return Promise.reject(new Error("A security verification is already open."));
    trigger.current = document.activeElement as HTMLElement | null;
    setError(""); setAction(action);
    return new Promise<string>((resolve, reject) => { pending.current = { resolve, reject }; });
  }
  function cancel() {
    if (busy) return;
    pending.current?.reject(new DOMException("Verification cancelled.", "AbortError"));
    pending.current = null; setAction(null); setError("");
  }
  const dialog = action && <WorkspaceDialog className="sensitive-action-dialog" title="Confirm it’s you" trigger={trigger.current} onClose={cancel}>
    <form className="auth-form sensitive-action-form" method="post" onSubmit={async e => {
      e.preventDefault(); if (busy) return;
      const form = e.currentTarget, data = new FormData(form); setBusy(true); setError("");
      try {
        const result = await accountApi<{ token: string }>("/admin/reauth", "POST", { action, password: data.get("password"), code: data.get("code") });
        form.reset(); pending.current?.resolve(result.token); pending.current = null; setAction(null);
      } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
    }}>
      <div className="workspace-modal-body"><p>This sensitive change requires your current password and a fresh authenticator code, even on a trusted device.</p>
        <PasswordField label="Current password"/>
        <label>Authenticator code<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required disabled={busy}/></label>
        <p className="editor-help">Codes can be used once. If you just used a code to sign in, wait for the next one. Recovery codes cannot authorise this action.</p>
        {error && <p ref={feedback} tabIndex={-1} role="alert" className="auth-error">{error}</p>}
      </div><footer className="workspace-modal-actions"><div className="btn-row">
        <button type="button" data-dialog-cancel className="btn btn-outline" disabled={busy} onClick={cancel}>Cancel</button>
        <button className="btn btn-primary" disabled={busy}>{busy ? "Verifying…" : "Verify"}</button>
      </div></footer>
    </form>
  </WorkspaceDialog>;
  return { verify, dialog };
}
