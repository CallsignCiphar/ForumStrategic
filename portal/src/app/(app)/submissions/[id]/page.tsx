"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { ActionDialog, ErrorNote, Loading, StatusBadge } from "@/components/kit";
import { Declaration, SubmissionForm } from "@/components/SubmissionForm";
import { useToast } from "@/components/Toast";
import { Card, PageHeader } from "@/components/ui";
import { api, ApiError, fmtDate, STATUS_LABEL } from "@/lib/api";
import { useApi } from "@/lib/session";
import { Manuscript, type SubView, Timeline } from "@/components/SubmissionParts";

export default function SubmissionPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const { data, error, reload } = useApi<{ submission: SubView }>(`/submissions/${id}`);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [dlg, setDlg] = useState<null | "withdraw">(null);
  const [declared, setDeclared] = useState(false);
  if (error) return <ErrorNote error={error} />;
  if (!data) return <Loading />;
  const s = data.submission;
  const canEdit = s.status === "draft" || s.status === "revisions_requested";
  const latest = s.versions[0];
  const act = async (action: string, note?: string, declaration?: boolean) => { await api(`/submissions/${s.id}/actions`, { body: { action, note, declaration } }); await reload(); };

  return (
    <>
      <PageHeader eyebrow={s.code} title={s.title} back={{ href: "/submissions", label: "My submissions" }}
        actions={<><StatusBadge status={s.status} />{canEdit && !editing && <button className="btn btn-ghost" onClick={() => setEditing(true)}>{s.status === "draft" ? "Edit draft" : "Revise"}</button>}
          {s.status === "draft" && <button className="btn btn-primary" disabled={!declared} title={declared ? undefined : "Confirm the declaration below first"} onClick={async () => { try { await act("submit", undefined, true); toast("Submitted", "Follow its progress in the timeline."); } catch (e) { setErr((e as Error).message); } }}>Submit</button>}
          {s.status === "revisions_requested" && <button className="btn btn-primary" onClick={async () => { try { await act("resubmit"); toast("Revision submitted"); } catch (e) { setErr((e as Error).message); } }}>Resubmit</button>}
          {["submitted", "desk_review", "in_review", "revisions_requested", "draft"].includes(s.status) && <button className="btn btn-text" onClick={() => setDlg("withdraw")}>Withdraw</button>}</>} />
      <ErrorNote error={err} />
      {s.status === "draft" && !editing && <div className="alert alert-info" style={{ marginBottom: 16 }}><Declaration checked={declared} onChange={setDeclared} /></div>}
      {s.status === "revisions_requested" && <p className="alert alert-info" style={{ marginBottom: 16 }}>The editors asked for revisions — see the note in the timeline and the reviews below. Choose “Revise”, save your new version, then “Resubmit”.</p>}

      <div className="grid-main">
        <div className="stack">
          {editing ? (
            <Card title={s.status === "draft" ? "Edit draft" : `Revision (will become version ${latest.version + (new Date(latest.createdAt) < new Date(s.events.filter((e) => e.kind === "revisions_requested").at(-1)?.at ?? 0) ? 1 : 0)})`}>
              <SubmissionForm lockMeta={s.status !== "draft"} busy={busy} error={err} submitLabel="Save"
                initial={{ type: s.type, title: s.title, abstract: s.abstract, areaTopic: s.areaTopic, areaSub: s.areaSub, keywords: s.keywords, body: latest?.body ?? "", coverNote: latest?.coverNote ?? "" }}
                onSave={async (d) => {
                  setBusy(true); setErr(null);
                  try {
                    const { type, ...rest } = d;
                    await api(`/submissions/${s.id}`, { method: "PATCH", body: s.status === "draft" ? d : rest });
                    setEditing(false); await reload(); toast("Saved"); return true;
                  } catch (e) { setErr((e as ApiError).message); return false; }
                  finally { setBusy(false); }
                }} />
            </Card>
          ) : <Card><Manuscript s={s} /></Card>}

          {s.reviews.length > 0 && (
            <Card title="Peer reviews">
              <p className="small muted" style={{ marginBottom: 12 }}>Reviews are anonymous — you’ll never see reviewers’ names, and they never see yours.</p>
              <div className="stack">
                {s.reviews.map((r, i) => (
                  <div key={i} className="review-box">
                    <strong>{r.label} · version {r.version} · <StatusBadge status={r.recommendation ?? "submitted"} /></strong>
                    <p>{r.commentsToAuthor}</p>
                    <span className="small muted">{fmtDate(r.submittedAt)}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
        <div className="stack">
          <Card title="Details">
            <dl className="kv">
              <dt>Status</dt><dd>{STATUS_LABEL[s.status]}</dd>
              <dt>Type</dt><dd>{s.type}</dd>
              <dt>Area</dt><dd>{s.areaTopic}{s.areaSub ? ` · ${s.areaSub}` : ""}</dd>
              <dt>Versions</dt><dd>{s.versions.length}</dd>
              <dt>Editor</dt><dd>{s.editor?.name ?? "Not yet assigned"}</dd>
              <dt>Submitted</dt><dd>{fmtDate(s.submittedAt)}</dd>
            </dl>
          </Card>
          <Card title="Timeline"><Timeline events={s.events} /></Card>
        </div>
      </div>
      {dlg === "withdraw" && <ActionDialog title="Withdraw this submission?" text="Reviewers are released and the editors are told. This can’t be undone." confirm="Withdraw" tone="danger" needNote="optional" onClose={() => setDlg(null)} onConfirm={async (n) => { await act("withdraw", n || undefined); toast("Withdrawn"); }} />}
    </>
  );
}
