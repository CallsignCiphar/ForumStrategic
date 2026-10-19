"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { ActionDialog, ErrorNote, Loading, StatusBadge } from "@/components/kit";
import { useToast } from "@/components/Toast";
import { Card, PageHeader } from "@/components/ui";
import { api, SITE_URL, fmtDate, STATUS_LABEL } from "@/lib/api";
import { useApi } from "@/lib/session";
import { Manuscript, type SubView, Timeline } from "@/components/SubmissionParts";

export default function SubmissionPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const { data, error, reload } = useApi<{ submission: SubView }>(`/submissions/${id}`);
  const [dlg, setDlg] = useState<null | "withdraw">(null);
  if (error) return <ErrorNote error={error} />;
  if (!data) return <Loading />;
  const s = data.submission;
  const canEdit = s.access === "author" && ["draft","revisions_requested","returned_formatting","minor_edits"].includes(s.status);
  const family=["Research paper","Policy brief","Emerging Scholars"].includes(s.type)?"research":["Report","OSINT report"].includes(s.type)?"reports":"articles";
  const editorUrl=SITE_URL+"/portal/"+family+"/"+s.id+"/edit";
  const act = async (action: string, note?: string, declaration?: boolean) => { await api(`/submissions/${s.id}/actions`, { body: { action, note, declaration, editRevision:s.editRevision } }); await reload(); };

  return (
    <>
      <PageHeader eyebrow={s.code} title={s.title} back={{ href: "/submissions", label: "My submissions" }}
        actions={<><StatusBadge status={s.status}/>{canEdit&&<a className="btn btn-primary" href={editorUrl}>{s.status==="draft"?"Open draft editor":"Revise manuscript"}</a>}{s.access==="author"&&["submitted","desk_review","in_review","revisions_requested","returned_formatting","minor_edits"].includes(s.status)&&<button className="btn btn-text" onClick={()=>setDlg("withdraw")}>Withdraw</button>}</>}/>

      {canEdit&&<p className="alert alert-info" style={{marginBottom:16}}>Use the manuscript editor to update your text, files, images and declarations before submitting.</p>}

      <div className="grid-main">
        <div className="stack">
          <Card><Manuscript s={s}/></Card>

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
      {dlg === "withdraw" && <ActionDialog title="Withdraw this submission?" text={family==="research"?"Reviewers are released and the paper is withdrawn from this review process.":"The manuscript returns to Draft. You can revise it and submit again."} confirm="Withdraw" tone="danger" needNote={true} onClose={() => setDlg(null)} onConfirm={async (n) => { await act("withdraw", n || undefined); toast("Withdrawn"); }} />}
    </>
  );
}
