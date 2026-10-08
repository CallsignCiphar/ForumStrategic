"use client";

import { useState } from "react";
import { ActionDialog, ErrorNote, Loading } from "@/components/kit";
import { useToast } from "@/components/Toast";
import { Avatar, Card, Empty, PageHeader } from "@/components/ui";
import { api, fmtDate, initials } from "@/lib/api";
import { useApi } from "@/lib/session";

type App = { id: string; kind: string; statement: string; credentials: string | null; links: string | null; status: string; createdAt: string; name: string; email: string; affiliation: string | null; title: string | null; note: string | null };

export default function Applications() {
  const toast = useToast();
  const [status, setStatus] = useState("pending");
  const { data, error, loading, reload } = useApi<{ applications: App[] }>(`/admin/applications?status=${status}`);
  const [dlg, setDlg] = useState<{ a: App; decision: "approved" | "rejected" } | null>(null);
  return (
    <>
      <PageHeader eyebrow="Moderation" title="Applications" sub="Readers applying to write or review. Approving grants the role immediately." />
      <div className="toolbar"><div className="seg">{["pending", "approved", "rejected"].map((s) => <button key={s} aria-pressed={status === s} onClick={() => setStatus(s)} style={{ textTransform: "capitalize" }}>{s}</button>)}</div></div>
      <ErrorNote error={error} />
      {loading && !data ? <Loading /> : !data?.applications.length ? <Card><Empty title="Nothing here" text="No applications in this list." /></Card> : (
        <div className="stack">
          {data.applications.map((a) => (
            <Card key={a.id}>
              <div className="stack">
                <div className="user-cell"><Avatar initials={initials(a.name)} /><span><strong>{a.name}</strong><span>{a.email}{a.affiliation ? ` · ${a.affiliation}` : ""}</span></span></div>
                <p><span className="badge tone-navy" style={{ textTransform: "capitalize" }}>{a.kind}</span> <span className="small muted">applied {fmtDate(a.createdAt)}</span></p>
                <p className="review-box">{a.statement}</p>
                {a.credentials && <p className="small"><strong>Qualifications:</strong> {a.credentials}</p>}
                {a.links && <p className="small"><strong>Links:</strong> {a.links}</p>}
                {a.note && <p className="small"><strong>Decision note:</strong> {a.note}</p>}
                {a.status === "pending" && (
                  <div className="actions-inline">
                    <button className="btn btn-primary btn-sm" onClick={() => setDlg({ a, decision: "approved" })}>Approve as {a.kind}</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setDlg({ a, decision: "rejected" })}>Decline</button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
      {dlg && <ActionDialog title={dlg.decision === "approved" ? `Approve ${dlg.a.name}?` : `Decline ${dlg.a.name}?`} text={dlg.decision === "approved" ? `They’ll get the ${dlg.a.kind} role and an email.` : "They’ll receive your note by email."}
        confirm={dlg.decision === "approved" ? "Approve" : "Decline"} tone={dlg.decision === "approved" ? "primary" : "warn"} needNote="optional"
        onClose={() => setDlg(null)} onConfirm={async (note) => { await api(`/admin/applications/${dlg.a.id}`, { body: { decision: dlg.decision, note: note || undefined } }); await reload(); toast(dlg.decision === "approved" ? "Approved" : "Declined"); }} />}
    </>
  );
}
