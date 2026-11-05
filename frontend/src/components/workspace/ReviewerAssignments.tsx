"use client";
import { useEffect,useRef,useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@psf/editor";
import { accountApi } from "@/lib/auth-client";
import { workspaceDate } from "@/lib/workspace";
import type { EditorialReview } from "@/lib/editorial";
import { ReviewFeedback } from "./ReviewFeedback";
import { StatusBadge } from "./StatusBadge";
import { PrivateFileList } from "./PrivateFileField";
type Reviewer={slots:("academic"|"psf")[];id:string;name:string;email:string;title:string|null;affiliation:string|null;expertise:string[]|null;active:number;completed:number;overdue:number;averageDays:number|null};
export function ReviewerAssignments({id,version,reviews,canAssign,openForAssignment,reviewModel="legacy_double_blind"}:{reviewModel?:"legacy_double_blind"|"academic_psf";id:string;version:number;reviews:EditorialReview[];canAssign:boolean;openForAssignment:boolean}) {
  const [slot,setSlot]=useState<"academic"|"psf">("academic");
  const [dueDays,setDueDays]=useState(21),noticeRef=useRef<HTMLParagraphElement>(null);
  const router=useRouter(),[dialog,setDialog]=useState<"invite"|EditorialReview|null>(null),[reviewers,setReviewers]=useState<Reviewer[]>([]),[q,setQ]=useState(""),[selected,setSelected]=useState(""),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[retry,setRetry]=useState(0),[notice,setNotice]=useState("");
  useEffect(()=>{if(dialog!=="invite")return;let active=true;setLoading(true);setError("");accountApi<{reviewers:Reviewer[];defaultDueDays:number}>("/staff/reviewers").then(d=>{if(active){setReviewers(d.reviewers);setDueDays(d.defaultDueDays);}}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[dialog,retry]);
  const assigned=new Set(reviews.filter(r=>r.version===version&&!["cancelled","declined"].includes(r.status)).map(r=>r.reviewerId));
  const visible=reviewers.filter(r=>(reviewModel!=="academic_psf"||r.slots.includes(slot))&&(r.name+" "+r.affiliation+" "+r.expertise?.join(" ")).toLowerCase().includes(q.toLowerCase()));
  return <section className="workspace-panel"><div className="workspace-panel-header"><h2>Peer review</h2>{canAssign&&openForAssignment&&<button className="btn btn-outline" onClick={()=>{setError("");setSelected("");setQ("");setDialog("invite");}}>Invite reviewer</button>}</div>
    {notice&&<p ref={noticeRef} tabIndex={-1} role="status" className="auth-success">{notice}</p>}{error&&!dialog&&<p role="alert" className="auth-error">{error}</p>}
    {!reviews.length?<p>No reviewers assigned yet.</p>:<ul className="workspace-activity" role="list">{reviews.map((r,i)=><li key={r.id||i}>
      <div className="editorial-review-heading"><strong>{r.reviewerName||r.label||"Reviewer "+(i+1)}</strong><StatusBadge status={r.status}/></div><small>Round {r.round||1} · Version {r.version}{r.dueAt?" · Due "+workspaceDate(r.dueAt):""}</small>
      {r.declineReason&&<p>Declined: {r.declineReason.replaceAll("_"," ")}</p>}{r.suggestedReviewer&&<p>Suggested replacement: {r.suggestedReviewer}</p>}
      {r.reassignmentReason&&<p className="editor-help">{r.reassignmentReason==="round_closed_for_revision"?"This round was closed for revision.":r.reassignmentReason==="invitation_expired"?"This invitation expired without a response.":"This reviewer is no longer available for this assignment."}</p>}
      {r.recommendation&&<p><strong>Recommendation:</strong> {r.recommendation.replaceAll("_"," ")}</p>}
      {r.scores&&<dl className="editorial-scores">{Object.entries(r.scores).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value} / 5</dd></div>)}</dl>}
      {r.commentsToAuthor&&<details open><summary>Comments to author</summary><ReviewFeedback body={r.commentsToAuthor} doc={r.commentsDoc} comments={r.passageComments}/></details>}
      {r.commentsToEditor&&<details><summary>Confidential comments</summary><p className="preserve-lines">{r.commentsToEditor}</p></details>}
      {r.annotatedFileId&&<PrivateFileList ids={[r.annotatedFileId]}/>}
      {r.acceptedAt&&<small>Accepted {workspaceDate(r.acceptedAt)}</small>}{r.lastReminderAt&&<small>Last reminder {workspaceDate(r.lastReminderAt)}</small>}
      {canAssign&&openForAssignment&&r.id&&r.version===version&&["invited","accepted"].includes(r.status)&&<button type="button" className="btn btn-outline" disabled={busy||!!r.lastReminderAt&&Date.now()-new Date(r.lastReminderAt).getTime()<86400000} onClick={async()=>{setBusy(true);setError("");try{await accountApi(`/submissions/${id}/reviewers/${r.id}/remind`,"POST",{});setNotice("Reminder queued for delivery. You can send another reminder after 24 hours.");requestAnimationFrame(()=>noticeRef.current?.focus());router.refresh();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>Send reminder</button>}
      {canAssign&&openForAssignment&&r.version===version&&["invited","accepted"].includes(r.status)&&r.lastReminderAt&&Date.now()-new Date(r.lastReminderAt).getTime()<86400000&&<small>Next reminder available {workspaceDate(new Date(new Date(r.lastReminderAt).getTime()+86400000).toISOString())}.</small>}
      {canAssign&&openForAssignment&&r.version===version&&["invited","accepted"].includes(r.status)&&r.reviewerId&&<button className="btn btn-ghost" onClick={()=>{setError("");setDialog(r);}}>Cancel assignment</button>}
    </li>)}</ul>}
    {dialog&&<Modal title={dialog==="invite"?"Invite a reviewer":"Cancel this assignment?"} onClose={()=>{if(!busy)setDialog(null);}}><form method="post" className="auth-form" onSubmit={async e=>{
      e.preventDefault();setBusy(true);setError("");const form=new FormData(e.currentTarget);
      try{await accountApi("/submissions/"+id+"/reviewers","POST",dialog==="invite"?{reviewerId:selected,...(reviewModel==="academic_psf"?{slot}:{}),dueInDays:Number(form.get("days"))}:{reviewerId:dialog.reviewerId,cancel:true});setDialog(null);router.refresh();}catch(e){setError((e as Error).message);}finally{setBusy(false);}
    }}>{dialog==="invite"?<>
      <p>{reviewModel==="academic_psf"?"The reviewer can see the author’s name and institution. Authors cannot see reviewer identities.":`The reviewer receives version ${version} without author identities.`} Authors and co-authors cannot be assigned.</p>{reviewModel==="academic_psf"&&<label>Reviewer slot<select value={slot} onChange={e=>{setSlot(e.target.value as "academic"|"psf");setSelected("");}}><option value="academic">Reviewer 1 (academic)</option><option value="psf">Reviewer 2 (PSF)</option></select></label>}
      <label>Find a reviewer<input type="search" value={q} onChange={e=>setQ(e.target.value)} placeholder="Name, institution or expertise"/></label>
      {loading?<p role="status">Loading reviewers…</p>:<fieldset className="reviewer-options"><legend>Choose reviewer</legend>{visible.map(r=><label className="reviewer-option" key={r.id}><input type="radio" name="reviewer" value={r.id} checked={selected===r.id} disabled={assigned.has(r.id)} onChange={()=>setSelected(r.id)} required/><span><strong>{r.name}</strong>{assigned.has(r.id)&&<small>Already assigned to this version</small>}<small>{[r.title,r.affiliation].filter(Boolean).join(" · ")}</small><small>{r.active} open {r.active===1?"review":"reviews"}{r.overdue?` · ${r.overdue} overdue`:""}{r.averageDays!==null?` · ${r.averageDays} days average turnaround`:""}{r.expertise?.length?" · "+r.expertise.join(", "):""}</small></span></label>)}{!visible.length&&<p>No matching reviewers. Check the name or invite an approver through Users.</p>}</fieldset>}
      <label>Review due in days<input name="days" type="number" min={7} max={60} value={dueDays} onChange={e=>setDueDays(Number(e.target.value))} required/><small>7–60 days. Unaccepted invitations expire after five days.</small></label>
    </>:<p>{dialog.reviewerName||"This reviewer"} will lose access to this assignment. Their previous submitted reviews remain in the record.</p>}
    {error&&<div className="auth-error" role="alert"><p>{error}</p>{dialog==="invite"&&!reviewers.length&&<button type="button" className="btn btn-outline" onClick={()=>setRetry(n=>n+1)}>Retry reviewer list</button>}</div>}
    <div className="modal-actions"><button type="button" className="btn btn-outline" disabled={busy} onClick={()=>setDialog(null)}>Keep editing</button><button className="btn btn-primary" disabled={busy||dialog==="invite"&&(!selected||loading)}>{busy?"Saving…":dialog==="invite"?"Send invitation":"Cancel assignment"}</button></div>
    </form></Modal>}
  </section>;
}
