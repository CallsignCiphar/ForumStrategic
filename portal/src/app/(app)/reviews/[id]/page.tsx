"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { ActionDialog, ErrorNote, Loading, StatusBadge } from "@/components/kit";
import { Manuscript, type SubView } from "@/components/SubmissionParts";
import { useToast } from "@/components/Toast";
import { Card, PageHeader } from "@/components/ui";
import { api, ApiError, fmtDate, SITE_URL } from "@/lib/api";
import { useApi } from "@/lib/session";

type R = { draftRevision:number; scores:Record<string,number>|null; id: string; status: string; dueAt: string | null; submissionId: string; recommendation: string | null; commentsToAuthor: string | null; commentsToEditor: string | null; submission: { id: string } };
const RECS = [["accept", "Accept"], ["minor_revisions", "Minor revisions"], ["major_revisions", "Major revisions"], ["reject", "Reject"]] as const;

export default function ReviewWorkspace() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const list = useApi<{ reviews: R[] }>("/reviews");
  const r = list.data?.reviews.find((x) => x.id === id);
  const sub = useApi<{ submission: SubView }>(r ? `/submissions/${r.submissionId}` : null);
  const [scores,setScores]=useState<Record<string,number>>({});
  const [rec, setRec] = useState<string>("");
  const [toAuthor, setToAuthor] = useState("");
  const [toEditor, setToEditor] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [decline, setDecline] = useState(false);
  if (list.loading) return <Loading />;
  if (!r) return <ErrorNote error="Review not found." />;
  const send = async (body: object) => { setErr(null); try { await api(`/reviews/${r.id}`, { body }); await list.reload(); await sub.reload(); } catch (e) { setErr((e as ApiError).message); throw e; } };

  return (
    <>
      <PageHeader eyebrow="Review" title={sub.data?.submission.title ?? "Manuscript"} back={{ href: "/reviews", label: "My reviews" }}
        actions={<><StatusBadge status={r.status} />{r.dueAt && <span className="due">Due {fmtDate(r.dueAt)}</span>}</>} />
      <ErrorNote error={err} />
      {r.status === "invited" && (
        <Card>
          <p style={{ marginBottom: 12 }}>The editors invite you to review this manuscript. Please accept only if you have no conflict of interest and can finish by the due date.</p>
          <form method="post" className="row-gap" onSubmit={e=>{e.preventDefault();send({ action:"accept",declaration:true }).then(()=>toast("Invitation accepted")).catch(()=>undefined);}}><label className="check"><input type="checkbox" required/>I have no conflict of interest with this paper.</label>
            <button className="btn btn-primary" type="submit">Accept invitation</button>
            <button className="btn btn-ghost" type="button" onClick={() => setDecline(true)}>Decline</button>
          </form>
        </Card>
      )}
      <div className="review-layout" style={{ marginTop: 16 }}>
        <Card>{sub.data ? <Manuscript s={sub.data.submission} /> : <Loading />}</Card>
        <div className="stack">
          {r.status === "accepted" && (
            <Card title="Your review">
              <form method="post" className="form" onSubmit={(e) => { e.preventDefault(); send({ action: "submit", draftRevision:r.draftRevision, scores, recommendation: rec, commentsToAuthor: toAuthor, commentsToEditor: toEditor || undefined, declaration: true }).then(() => toast("Review submitted", "Thank you — the editor has been notified.")).catch(() => undefined); }}>
                <fieldset><legend className="field-label">Recommendation</legend>
                  <div className="rec-grid">{RECS.map(([k, l]) => <button key={k} type="button" className={`rec rec-${k.split("_")[0]}`} aria-pressed={rec === k} onClick={() => setRec(k)}>{l}</button>)}</div>
                </fieldset>
                <fieldset><legend>Review scores</legend>{[["originality","Originality"],["methodology","Methodological rigour"],["evidence","Evidence"],["clarity","Clarity"],["relevance","Relevance"]].map(([key,label])=><label key={key}>{label}<select required value={scores[key]||""} onChange={e=>setScores({...scores,[key]:Number(e.target.value)})}><option value="">Choose score</option>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>)}</fieldset>
                <label>Comments to the author <span className="small muted">— shared anonymously; be specific and constructive</span>
                  <textarea rows={10} value={toAuthor} onChange={(e) => setToAuthor(e.target.value)} minLength={100} required />
                </label>
                <label>Confidential note to the editor (optional)<textarea rows={4} value={toEditor} onChange={(e) => setToEditor(e.target.value)} /></label>
                <label className="check declaration">
                  <input type="checkbox" required />
                  <span>I have kept this manuscript and my review confidential, I have not uploaded either to an AI tool or other third-party service, and I have no conflict of interest with this work (<a href={`${SITE_URL}/contributor-agreement#review`} target="_blank" rel="noopener">reviewer terms</a>).</span>
                </label>
                <button className="btn btn-primary" type="submit" disabled={!rec || toAuthor.length < 100}>Submit review</button>
                {toAuthor.length > 0 && toAuthor.length < 100 && <p className="small muted">{100 - toAuthor.length} more characters needed.</p>}
              </form>
            </Card>
          )}
          {r.status === "submitted" && (
            <Card title="Submitted review">
              <p><StatusBadge status={r.recommendation ?? "submitted"} /></p>
              <div className="review-box" style={{ marginTop: 10 }}><p>{r.commentsToAuthor}</p></div>
            </Card>
          )}
          <Card title="Reviewer guidance">
            <ul role="list" className="check-pills">
              <li>Is the question clear and the method sound?</li>
              <li>Are claims supported by cited evidence?</li>
              <li>Is anything sensitive or unsafe to publish?</li>
              <li>Don’t try to identify the author.</li>
            </ul>
          </Card>
        </div>
      </div>
      {decline && <ActionDialog title="Decline this review?" confirm="Decline" tone="warn" needNote={true} notePlaceholder="For example, a conflict of interest, or suggest another reviewer" onClose={() => setDecline(false)} onConfirm={(n) => send({ action: "decline", note: n || undefined }).then(() => toast("Declined"))} />}
    </>
  );
}
