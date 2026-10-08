"use client";

import { useState } from "react";
import { STATUS_LABEL, STATUS_TONE } from "@/lib/api";

export function StatusBadge({ status, kind }: { status: string; kind?: "post" }) {
  const label = STATUS_LABEL[status] ?? status.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
  const tone = STATUS_TONE[kind === "post" && status === "in_review" ? "in_review_post" : status] ?? "grey";
  return <span className={`badge tone-${tone}`}>{kind === "post" && status === "under_review" ? "Hidden · under review" : label}</span>;
}

export function Loading() {
  return <p className="muted" aria-busy="true"><span className="spinner" style={{ width: 16, height: 16, verticalAlign: "-3px", marginRight: 8 }} />Loading…</p>;
}
export function ErrorNote({ error }: { error: string | null }) {
  return error ? <p className="alert alert-error" role="alert">{error}</p> : null;
}

/** Confirm-with-reason dialog used for every consequential staff action. */
export function ActionDialog({ title, text, confirm, tone = "primary", needNote, notePlaceholder, onConfirm, onClose, children }: {
  title: string; text?: string; confirm: string; tone?: "primary" | "danger" | "warn"; needNote?: boolean | "optional"; notePlaceholder?: string;
  onConfirm: (note: string) => Promise<void>; onClose: () => void; children?: React.ReactNode;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="modal-back" role="presentation" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="dlg-h">
        <h2 id="dlg-h">{title}</h2>
        {text && <p className="muted">{text}</p>}
        {children}
        {needNote && (
          <label className="field-label">{needNote === "optional" ? "Note (optional)" : "Reason (required, kept in the audit log)"}
            <textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} placeholder={notePlaceholder} autoFocus />
          </label>
        )}
        <ErrorNote error={err} />
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="button" className={`btn ${tone === "danger" ? "btn-danger" : tone === "warn" ? "btn-warn" : "btn-primary"}`} disabled={busy}
            onClick={async () => { setBusy(true); setErr(null); try { await onConfirm(note); onClose(); } catch (e) { setErr((e as Error).message); } setBusy(false); }}>
            {busy ? "Working…" : confirm}
          </button>
        </div>
      </div>
    </div>
  );
}
