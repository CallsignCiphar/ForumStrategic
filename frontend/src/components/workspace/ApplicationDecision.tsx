"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { accountApi, AccountError } from "@/lib/auth-client";
import { WorkspaceDialog } from "./WorkspaceDialog";

type Decision = "approve" | "return" | "reject_temporary" | "reject_permanent" | "request_info";
const titles: Record<Decision, string> = {
  approve: "Approve application",
  request_info: "Request more information",
  return: "Return for changes",
  reject_temporary: "Temporarily reject application",
  reject_permanent: "Permanently reject application",
};

export function ApplicationDecision({ id, version, name, email, canReject, canSetUpCard = false, state = "pending" }: {
  id: string; version: number; name: string; email: string; canReject: boolean; canSetUpCard?: boolean; state?: string;
}) {
  const [action, setAction] = useState<Decision | null>(null);
  const [note, setNote] = useState("");
  const [allowAttachments, setAllowAttachments] = useState(true);
  const [setUpCard, setSetUpCard] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errorField, setErrorField] = useState<string>();
  const [stale, setStale] = useState(false);
  const feedback = useRef<HTMLParagraphElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const saved = useRef(false);
  const submitting = useRef(false);
  const fieldId = useId();
  const router = useRouter();
  useEffect(() => { if (error) feedback.current?.focus(); }, [error]);

  function open(next: Decision, button: HTMLButtonElement) {
    trigger.current = button;
    saved.current = false;
    setSetUpCard(true); setAllowAttachments(true); setNote(""); setError(""); setErrorField(undefined); setStale(false); setAction(next);
  }
  function close() { if (!submitting.current) setAction(null); }
  const title = action ? titles[action] : "";
  const description = action === "approve"
    ? `${name} will be able to submit work under the selected contributor track.`
    : action === "request_info"
      ? "Ask a specific question. The application stays read-only while the applicant replies with text" + (allowAttachments ? " and an optional private attachment." : ". Attachments will not be accepted for this request.")
      : action === "return"
        ? "The applicant will receive your feedback and can edit and resubmit their application."
        : action === "reject_temporary"
          ? "The applicant will receive your feedback and can reopen this application 30 days after this decision. Their account and existing contributor access stay available. Use Return for changes if they should edit immediately."
        : "This account will be banned and its email blocked from future applications. This decision is permanent.";
  const requiresNote = action !== "approve";

  return <>
    <div className="workspace-decisionbar application-decisionbar">
      <strong>Decision for {name}</strong>
      <div className="btn-row">
        {state === "pending" && <>
          <button className="btn btn-primary" onClick={e => open("approve", e.currentTarget)}>Approve</button>
          <button className="btn btn-outline" onClick={e => open("request_info", e.currentTarget)}>Request more information</button>
        </>}
        <button className="btn btn-outline" onClick={e => open("return", e.currentTarget)}>Return for changes</button>
        <button className="btn btn-outline" onClick={e => open("reject_temporary", e.currentTarget)}>Reject temporarily</button>
        {canReject && <button className="btn btn-danger" onClick={e => open("reject_permanent", e.currentTarget)}>Reject permanently</button>}
      </div>
    </div>
    {action && <WorkspaceDialog title={title} onClose={close} trigger={trigger.current}
      restoreFocus={() => !saved.current} className="confirmation-dialog application-decision-dialog">
      <form className="workspace-modal-form" onSubmit={async e => {
        e.preventDefault();
        if (submitting.current || stale || (requiresNote && note.trim().length < 20)) return;
        const form = new FormData(e.currentTarget);
        const openCardSetup = action === "approve" && canSetUpCard && setUpCard;
        submitting.current = true; setBusy(true); setError(""); setErrorField(undefined);
        try {
          await accountApi("/admin/contributor-applications/" + id, "PATCH", {
            version, action, note: note.trim(), confirmEmail: form.get("confirmEmail") || undefined,
            ...(action === "request_info" ? { allowAttachments } : {}),
          });
          saved.current = true;
          setAction(null);
          if (openCardSetup) { router.push("/admin/id-cards?create=1"); return; }
          requestAnimationFrame(() => document.getElementById("application-review-heading")?.focus());
          router.refresh();
        } catch (caught) {
          setError((caught as Error).message);
          setErrorField(caught instanceof AccountError ? caught.field : undefined);
          // Field validation can be corrected here; only stale records require a reload.
          setStale(caught instanceof AccountError && caught.code === "conflict" && (!caught.field || caught.field === "version"));
        } finally {
          submitting.current = false; setBusy(false);
        }
      }}>
        <div className="workspace-modal-body">
          <p>{description}</p>
          {error && <p id={fieldId + "-error"} ref={feedback} tabIndex={-1} className="auth-error" role="alert">{error}</p>}
          {stale && <button type="button" className="btn btn-outline application-reload" onClick={() => { close(); router.refresh(); }}>Reload latest application</button>}
          <div className="auth-form">
            {action === "approve" && canSetUpCard && <>
              <label className="auth-check application-decision-choice">
                <input type="checkbox" name="setUpCard" checked={setUpCard} disabled={busy || stale}
                  aria-describedby={fieldId + "-card-hint"} onChange={e => setSetUpCard(e.target.checked)} />
                <span>Open ID card setup after approval</span>
              </label>
              <p id={fieldId + "-card-hint"} className="application-note-hint">Approval is saved first. Enter the card’s printed ID and designation next. A card is issued only when you choose Create card.</p>
            </>}
            <label htmlFor={fieldId + "-note"}>{action === "approve" ? "Welcome note (optional)" : "Feedback to the applicant"}</label>
            <textarea id={fieldId + "-note"} name="note" value={note}
              onChange={e => setNote(e.target.value)} disabled={busy || stale}
              required={requiresNote} minLength={requiresNote ? 20 : undefined} maxLength={2000}
              aria-invalid={errorField === "note" || undefined}
              aria-describedby={fieldId + "-hint" + (errorField === "note" ? " " + fieldId + "-error" : "")} />
            <p id={fieldId + "-hint"} className="application-note-hint">
              {requiresNote ? "20–2,000 characters. " : "Up to 2,000 characters. "}{note.trim().length.toLocaleString()} entered.
            </p>
            {action === "request_info" && <label className="auth-check application-decision-choice">
              <input type="checkbox" name="allowAttachments" checked={allowAttachments} disabled={busy || stale}
                onChange={e => setAllowAttachments(e.target.checked)} />
              <span>Allow the applicant to upload a file</span>
            </label>}
            {action === "reject_permanent" && <label>Type {email} to confirm
              <input name="confirmEmail" type="email" required autoComplete="off" disabled={busy || stale}
                aria-invalid={errorField === "confirmEmail" || undefined}
                aria-describedby={errorField === "confirmEmail" ? fieldId + "-error" : undefined} />
            </label>}
          </div>
        </div>
        <div className="workspace-modal-actions">
          <button type="button" className="btn btn-outline" data-dialog-cancel disabled={busy} onClick={close}>Cancel</button>
          <button className={"btn " + (action === "reject_permanent" ? "btn-danger" : "btn-primary")}
            disabled={busy || stale || (requiresNote && note.trim().length < 20)}>
            {busy ? "Saving decision…" : action === "approve" && canSetUpCard && setUpCard ? "Approve and open card setup" : title}
          </button>
        </div>
      </form>
    </WorkspaceDialog>}
  </>;
}
