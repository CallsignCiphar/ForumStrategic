"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { accountApi, AccountError } from "@/lib/auth-client";
import { WorkspaceDialog } from "../WorkspaceDialog";
import { SettingsLeaveGuard } from "../SettingsLeaveGuard";
import { useMediaDiscard } from "../MediaDiscardPrompt";
import type { RowDialog } from "../row-dialog";

/** Deactivate or reactivate straight from the Users list. Same endpoint and rules as the account page. */
export function UserAccessDialog({ id, name, version, published, reactivate, dialog }: { id: string; name: string; version: number; published: number; reactivate: boolean; dialog: RowDialog }) {
  const router = useRouter(), [reason, setReason] = useState("inactive"), [note, setNote] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState(""), [stale, setStale] = useState(false), alert = useRef<HTMLParagraphElement>(null);
  const dirty = !!note || reason !== "inactive", leave = useMediaDiscard(dirty, busy, { title: "Discard this account action?", description: "No account will be changed. Your unsaved note will be discarded." });
  useEffect(() => { if (error) alert.current?.focus(); }, [error]);
  const title = reactivate ? `Reactivate ${name}?` : `Deactivate ${name}?`;
  const noteRequired = !reactivate && reason === "other";
  return <><SettingsLeaveGuard dirty={dirty || busy} /><WorkspaceDialog title={title} trigger={dialog.trigger} className="confirmation-dialog" onClose={() => { if (!busy) leave.attempt(dialog.onClose); }}>
    <form method="post" className="workspace-modal-form" onSubmit={async (e) => {
      e.preventDefault(); if (busy || stale) return; setBusy(true); setError("");
      try {
        const result = await accountApi<{ reviewsFlagged?: number }>(`/admin/users/${id}/availability`, "POST", { action: reactivate ? "reactivate" : "deactivate", version, reason: reactivate ? undefined : reason, note });
        router.refresh();
        dialog.onDone(reactivate ? `${name} reactivated. They must sign in again.` : `${name} deactivated.${result.reviewsFlagged ? ` ${result.reviewsFlagged} open review(s) flagged for reassignment.` : ""}`);
      } catch (cause) { setError((cause as Error).message); setStale(cause instanceof AccountError && cause.code === "conflict"); } finally { setBusy(false); }
    }}>
      <div className="workspace-modal-body auth-form">
        <p>{reactivate ? `${name} can sign in again with their existing roles. Previous sessions stay closed. They are notified by email.` : `${name} is signed out and cannot sign in. ${published === 1 ? "Their 1 live item stays" : `Their ${published} live items stay`} published. You can reactivate the account later. They are notified by email.`}</p>
        {error && <p ref={alert} tabIndex={-1} role="alert" className="auth-error">{error}</p>}
        {!reactivate && <label>Reason<select value={reason} disabled={busy || stale} onChange={(e) => setReason(e.target.value)}><option value="inactive">Inactive</option><option value="requested">Requested by user</option><option value="investigation">Under investigation</option><option value="other">Other</option></select></label>}
        <label>{noteRequired ? "Explanation" : "Note (optional)"}<textarea rows={3} value={note} disabled={busy || stale} required={noteRequired} minLength={noteRequired ? 5 : undefined} maxLength={1000} onChange={(e) => setNote(e.target.value)} /><small>Kept in the account history and included in the email.</small></label>
        {stale && <button type="button" className="text-link" onClick={() => { router.refresh(); dialog.onClose(); }}>Reload the list and close</button>}
      </div>
      <footer className="workspace-modal-actions"><button type="button" data-dialog-cancel className="btn btn-outline" disabled={busy} onClick={() => leave.attempt(dialog.onClose)}>Cancel</button><button className={"btn " + (reactivate ? "btn-primary" : "btn-danger")} disabled={busy || stale}>{busy ? "Saving…" : reactivate ? "Reactivate" : "Deactivate"}</button></footer>
    </form>
  </WorkspaceDialog>{leave.prompt}</>;
}
