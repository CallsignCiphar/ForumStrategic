"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { I } from "@/components/Icons";
import { ActionDialog, ErrorNote, Loading, StatusBadge } from "@/components/kit";
import { Manuscript, type SubView, Timeline } from "@/components/SubmissionParts";
import { useToast } from "@/components/Toast";
import { Avatar, Card, PageHeader } from "@/components/ui";
import { api, fmtDate, initials, STATUS_LABEL } from "@/lib/api";
import { useApi, useSession } from "@/lib/session";

type Reviewer = { id: string; name: string; email: string; title: string | null; affiliation: string | null; expertise: string[] | null; active: number };
type Dlg = { action: string; title: string; text: string; confirm: string; tone?: "primary" | "danger" | "warn"; note?: boolean | "optional"; placeholder?: string } | null;

export default function EditorSubmission() {
  const { id } = useParams<{ id: string }>();
  const { me, can } = useSession();
  const toast = useToast();
  const { data, error, reload } = useApi<{ submission: SubView }>(`/submissions/${id}`);
  const pool = useApi<{ reviewers: Reviewer[] }>(can("pipeline.assign") ? "/staff/reviewers" : null);
  const [dlg, setDlg] = useState<Dlg>(null);
  const [version, setVersion] = useState<number | undefined>();
  const [screening,setScreening]=useState<Record<string,boolean>>({});
  const [err, setErr] = useState<string | null>(null);
  if (error) return <ErrorNote error={error} />;
  if (!data || !me) return <Loading />;
  const s = data.submission;
  const act = async (action: string, note?: string) => { await api(`/submissions/${s.id}/actions`, { body: { action, note: note || undefined,...action==="send_to_review"?{screening}:{} } }); await reload(); };
  const st = s.status;
  const activeReviews = s.reviews.filter((r) => r.status !== "cancelled" && r.status !== "declined" && r.version === s.currentVersion);
  const invited = new Set(activeReviews.map((r) => r.reviewerId));
  const isHandlingEditor = s.editorId === me.id;

  const buttons: { show: boolean; label: string; dlg: NonNullable<Dlg>; cls?: string }[] = [
    { show: can("pipeline.desk") && ["submitted", "desk_review", "in_review"].includes(st) && !isHandlingEditor, label: "Take this submission", cls: "btn-ghost", dlg: { action: "claim", title: "Become the handling editor?", text: "You’ll be named as the editor the author deals with.", confirm: "Take it" } },
    { show: can("pipeline.assign") && ["submitted", "desk_review"].includes(st), label: "Send to review", dlg: { action: "send_to_review", title: "Send to peer review?", text: "Invited reviewers can start once they accept.", confirm: "Send to review" } },
    { show: can("pipeline.desk") && ["submitted", "desk_review", "in_review"].includes(st), label: "Request revisions", cls: "btn-warn", dlg: { action: "request_revisions", title: "Request revisions", text: "The author is notified and can upload a new version.", confirm: "Request revisions", tone: "warn", note: true, placeholder: "What should the author change? (shared with the author)" } },
    { show: can("pipeline.recommend") && ["desk_review", "in_review"].includes(st), label: "Recommend for publication", dlg: { action: "recommend", title: "Recommend for publication?", text: "It goes to a moderator or admin for final approval. Peer-reviewed types need two completed reviews.", confirm: "Recommend", note: "optional", placeholder: "Summary for the approver (optional)" } },
    { show: can("pipeline.desk") && ["submitted", "desk_review"].includes(st), label: "Decline at desk", cls: "btn-text", dlg: { action: "desk_reject", title: "Decline without review?", text: "The author receives your reason.", confirm: "Decline", tone: "danger", note: true, placeholder: "Why it isn’t suitable (shared with the author)" } },
    { show: can("pipeline.approve") && st === "awaiting_approval", label: "Give final approval", dlg: { action: "approve", title: "Approve for publication?", text: "Final approval must come from someone other than the handling editor.", confirm: "Approve", note: "optional" } },
    { show: can("pipeline.approve") && ["awaiting_approval", "approved"].includes(st), label: "Return to editor", cls: "btn-ghost", dlg: { action: "return_to_editor", title: "Return to the editor", text: "Internal note — not shown to the author.", confirm: "Return", tone: "warn", note: true } },
    { show: can("pipeline.approve") && ["awaiting_approval", "in_review", "desk_review"].includes(st), label: "Decline", cls: "btn-text", dlg: { action: "reject", title: "Decline this submission?", text: "The author receives your reason.", confirm: "Decline", tone: "danger", note: true } },
    { show: can("pipeline.publish") && st === "approved", label: "Publish now", dlg: { action: "publish", title: "Publish to the website?", text: "Creates a public article from the approved version and notifies the author.", confirm: "Publish" } },
  ];

  return (
    <>
      <PageHeader eyebrow={`${s.code} · ${s.type}`} title={s.title} back={{ href: can("pipeline.approve") && !can("pipeline.desk") ? "/approvals" : "/editor", label: "Back" }}
        actions={<StatusBadge status={st} />} />
      <ErrorNote error={err} />
      {can("pipeline.assign")&&["submitted","desk_review"].includes(st)&&<Card title="Research screening"><div className="stack">{[["inScope","In scope"],["anonymised","Anonymised correctly"],["formatting","Formatting checked"],["references","References present"],["wordCount","Word count appropriate"]].map(([key,label])=><label key={key}><input type="checkbox" checked={!!screening[key]} onChange={e=>setScreening({...screening,[key]:e.target.checked})}/>{label}</label>)}</div></Card>}
      <div className="actions-inline" style={{ marginBottom: 18 }}>
        {buttons.filter((b) => b.show).map((b) => <button key={b.label} className={`btn ${b.cls ?? "btn-primary"}`} onClick={() => setDlg(b.dlg)}>{b.label}</button>)}
      </div>

      <div className="grid-main">
        <div className="stack">
          {s.versions.length > 1 && (
            <div className="seg" role="group" aria-label="Version">{s.versions.map((v) => <button key={v.version} type="button" aria-pressed={(version ?? s.versions[0].version) === v.version} onClick={() => setVersion(v.version)}>Version {v.version}</button>)}</div>
          )}
          <Card><Manuscript s={s} version={version} /></Card>
          {s.reviews.length > 0 && (
            <Card title="Reviews">
              <div className="stack">
                {s.reviews.map((r) => (
                  <div key={r.id} className="review-box">
                    <strong>{r.reviewerName} · v{r.version} · <StatusBadge status={r.status === "submitted" ? r.recommendation ?? "submitted" : r.status ?? ""} /></strong>
                    {r.commentsToAuthor && <p>{r.commentsToAuthor}</p>}
                    {r.commentsToEditor && <p className="small"><strong>To editor:</strong> {r.commentsToEditor}</p>}
                    <span className="small muted">{r.submittedAt ? `Submitted ${fmtDate(r.submittedAt)}` : r.dueAt ? `Due ${fmtDate(r.dueAt)}` : ""}</span>
                    {can("pipeline.assign") && (r.status === "invited" || r.status === "accepted") && (
                      <button className="btn btn-text" style={{ justifySelf: "start" }} onClick={async () => { await api(`/submissions/${s.id}/reviewers`, { body: { reviewerId: r.reviewerId, cancel: true } }); reload(); }}>Cancel invitation</button>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
        <div className="stack">
          <Card title="Details">
            <dl className="kv">
              <dt>Author</dt><dd>{s.author?.name}<br /><span className="small muted">{s.author?.email}</span></dd>
              <dt>Stage</dt><dd>{STATUS_LABEL[st]}</dd>
              <dt>Editor</dt><dd>{s.editor?.name ?? "Unassigned"}</dd>
              <dt>Area</dt><dd>{s.areaTopic}{s.areaSub ? ` · ${s.areaSub}` : ""}</dd>
              <dt>Submitted</dt><dd>{fmtDate(s.submittedAt)}</dd>
            </dl>
            {s.versions[0]?.coverNote && <p className="review-box" style={{ marginTop: 12 }}><strong>Author’s note:</strong> {s.versions[0].coverNote}</p>}
          </Card>
          {can("pipeline.assign") && ["submitted", "desk_review", "in_review"].includes(st) && (
            <Card title="Invite reviewers">
              {!pool.data ? <Loading /> : (
                <ul role="list" className="pool">
                  {pool.data.reviewers.map((r) => (
                    <li key={r.id}>
                      <Avatar initials={initials(r.name)} size="sm" tone="gold" />
                      <div className="pool-info"><strong>{r.name}</strong><span className="small muted">{(r.expertise ?? []).join(", ") || r.affiliation} · {r.active} active</span></div>
                      {invited.has(r.id) ? <span className="badge tone-navy">Invited</span> : (
                        <button className="btn btn-ghost btn-sm" onClick={async () => { setErr(null); try { await api(`/submissions/${s.id}/reviewers`, { body: { reviewerId: r.id, dueInDays: 21 } }); await reload(); toast("Invitation sent", r.name); } catch (e) { setErr((e as Error).message); } }}><I.Plus size={14} /> Invite</button>
                      )}
                    </li>
                  ))}
                  {!pool.data.reviewers.length && <li className="muted">No reviewers yet — approve reviewer applications first.</li>}
                </ul>
              )}
            </Card>
          )}
          <Card title="Timeline"><Timeline events={s.events} /></Card>
        </div>
      </div>
      {dlg && <ActionDialog title={dlg.title} text={dlg.text} confirm={dlg.confirm} tone={dlg.tone} needNote={dlg.note} notePlaceholder={dlg.placeholder} onClose={() => setDlg(null)}
        onConfirm={async (n) => { await act(dlg.action, n); toast(dlg.confirm, s.code); }} />}
    </>
  );
}
