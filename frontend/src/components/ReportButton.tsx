"use client";

import { useState } from "react";

const REASONS = [["inaccurate", "Something is inaccurate"], ["misleading", "Misleading or out of context"], ["copyright", "Copyright"], ["security", "Security-sensitive information"], ["harassment", "Harassment or abuse"], ["other", "Something else"]] as const;

/** Readers flag problems; reports land in the Portal moderation queue. */
export function ReportButton({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done" | string>("idle");
  if (state === "done") return <p className="small" role="status">Thank you — the editors will look at this.</p>;
  return (
    <div>
      <button type="button" className="report-btn" aria-expanded={open} onClick={() => setOpen((v) => !v)}>Report a problem with this article</button>
      {open && (
        <form className="report-form" onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          setState("sending");
          const r = await fetch("/api/v1/reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ targetType: "post", targetId: slug, reason: f.get("reason"), details: f.get("details") || undefined }) }).catch(() => null);
          setState(r?.ok ? "done" : "Couldn’t send the report. Please try again.");
        }}>
          <label className="small">What’s wrong?<select name="reason" required>{REASONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label className="small">Details (optional)<textarea name="details" rows={3} maxLength={2000} /></label>
          {state !== "idle" && state !== "sending" && <p className="small" role="alert">{state}</p>}
          <button className="btn btn-primary btn-sm" type="submit" disabled={state === "sending"}>Send report</button>
        </form>
      )}
    </div>
  );
}
