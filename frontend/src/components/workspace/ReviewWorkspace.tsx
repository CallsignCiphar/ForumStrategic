"use client";
import Link from "next/link";
import { useEffect,useRef,useState } from "react";
import { useRouter } from "next/navigation";
import { Modal,RichEditor,type JSONContent,type PassageSelection } from "@psf/editor";
import { accountApi } from "@/lib/auth-client";
import { workspaceDate } from "@/lib/workspace";
import { documentText,textDoc } from "@/lib/submissions";
import { VersionComparison } from "./VersionComparison";
import { Manuscript } from "./Manuscript";
import { FileStatus,PrivateFileField,type DocumentFile } from "./PrivateFileField";
import { StatusBadge } from "./StatusBadge";
import { ReviewFeedback,type PassageComment } from "./ReviewFeedback";

type Feedback={recommendation:string|null;commentsToAuthor:string|null;commentsDoc?:JSONContent|null;passageComments?:PassageComment[];scores:Record<string,number>|null;submittedAt:string|null};
export type ReviewData={
 responseToReviewers?:string|null;
 previousRound?:{version:number;body:string;doc:JSONContent|null;files:DocumentFile[];review:Feedback}|null;
 review:Feedback&{round?:number;availability?:{state:string;canOpen:boolean;canRespond:boolean;reason:string|null};annotatedFileId?:string|null;id:string;status:string;version:number;draftRevision:number;dueAt:string|null;createdAt:string;commentsToEditor:string|null};
 submission:{id:string;code:string;title:string;type:string;abstract:string;areaTopic:string;keywords:string[];version:number;body:string;doc:JSONContent|null;files:DocumentFile[]};
};
const recommendations=[["accept","Approve"],["minor_revisions","Minor revisions"],["major_revisions","Major revisions"],["reject","Reject"]];
function passages(doc:JSONContent){const items:{text:string;section:string}[]=[];let section="Manuscript";const walk=(n:JSONContent)=>{if(n.type==="heading")section=documentText(n);if(["paragraph","heading"].includes(n.type||""))items.push({text:documentText(n),section});else n.content?.forEach(walk);};walk(doc);return items;}
const dimensions=[["originality","Originality"],["methodology","Methodological rigour"],["evidence","Evidence and sourcing"],["clarity","Clarity of writing"],["relevance","Relevance to PSF readers"]];

export function ReviewWorkspace({data}:{data:ReviewData}){
 const {review:r,submission:s}=data,router=useRouter();
 const [rec,setRec]=useState(r.recommendation||""),[feedback,setFeedback]=useState<JSONContent>(r.commentsDoc||textDoc(r.commentsToAuthor||"")),[editor,setEditor]=useState(r.commentsToEditor||"");
 const [scores,setScores]=useState<Record<string,number>>(r.scores||{}),[revision,setRevision]=useState(r.draftRevision),[declaration,setDeclaration]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[saved,setSaved]=useState(false),[dirty,setDirty]=useState(false),[modal,setModal]=useState<"decline"|"submit"|null>(null);
 const [fileTab,setFileTab]=useState("paper"),[annotatedFileId,setAnnotatedFileId]=useState(r.annotatedFileId||null),[comments,setComments]=useState<PassageComment[]>(r.passageComments||[]);
 const [selection,setSelection]=useState<PassageSelection|null>(null),[commenting,setCommenting]=useState<PassageSelection|null>(null),[highlight,setHighlight]=useState<(PassageSelection&{key:string})|null>(null);
 const canRespond=r.availability?.canRespond??["invited","accepted"].includes(r.status),closed=r.availability?.state==="closed",editable=r.status==="accepted"&&canRespond;
 const manuscript=s.files?.find(f=>f.purpose==="research_manuscript"),supplements=s.files?.filter(f=>["research_supplement","research_response"].includes(f.purpose))||[];
 const paperPassages=passages(s.doc||textDoc(s.body));
 const savedNotice=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{if(saved)savedNotice.current?.focus();},[saved]);
 const changed=()=>{setSaved(false);setDirty(true);};
 useEffect(()=>{if(!dirty||!editable)return;const handler=(e:BeforeUnloadEvent)=>{e.preventDefault();};window.addEventListener("beforeunload",handler);return()=>window.removeEventListener("beforeunload",handler);},[dirty,editable]);
 const payload={annotatedFileId,recommendation:rec||null,commentsToAuthor:documentText(feedback),commentsDoc:feedback,passageComments:comments,commentsToEditor:editor,scores,draftRevision:revision};
 const send=async(value:unknown)=>{setBusy(true);setError("");try{const result=await accountApi<{draftRevision:number}>("/reviews/"+r.id,"POST",value);setRevision(result.draftRevision);setDirty(false);return true;}catch(e){setError((e as Error).message);return false;}finally{setBusy(false);}};
 const tabs=[["paper","Paper"],["pdf","PDF"],["files","Files"],...(data.previousRound?[["previous","Previous round"]]:[])];
 return <>
  <Link className="workspace-backlink" href="/portal/reviews">← Reviews</Link>
  <div className="workspace-heading"><div><p className="eyebrow">{s.code} · Round {r.round||1} · Version {s.version}</p><h1>{s.title}</h1><div className="workspace-badges"><StatusBadge status={closed?"closed":r.status}/><span>{s.type} · {s.body.trim().split(/\s+/).filter(Boolean).length.toLocaleString()} words</span>{r.dueAt&&<span>Due {workspaceDate(r.dueAt)}</span>}</div></div></div>
  {error&&<p className="auth-error" role="alert">{error}</p>}
  {closed&&<p className="featured-notice" role="status">{r.availability?.reason}</p>}
  {r.status==="invited"&&canRespond&&<section className="workspace-panel"><h2>Review invitation</h2><p>Accept if this paper is within your expertise and you can complete the review by the due date. Invitations expire after five days.</p><form method="post" className="auth-form" onSubmit={async e=>{e.preventDefault();if(await send({action:"accept",declaration:true}))router.refresh();}}><label className="auth-check"><input type="checkbox" required/>I have no conflict of interest with this paper.</label><div className="btn-row"><button className="btn btn-primary" disabled={busy}>Accept invitation</button><button type="button" className="btn btn-outline" disabled={busy} onClick={()=>setModal("decline")}>Decline</button></div></form></section>}
  <div className="review-workspace"><div className="review-reading-column">
   <section className="workspace-panel"><h2>Abstract</h2><p>{s.abstract}</p><p className="editor-help">{s.keywords.join(" · ")}</p></section>
   <section className="workspace-panel"><h2>Anonymised manuscript</h2><p className="editor-help">Review the argument and evidence. Keep the manuscript confidential.</p>
    <div className="review-file-tabs" role="tablist" aria-label="Manuscript views" onKeyDown={e=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;e.preventDefault();const nodes=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("[role=tab]"));const i=nodes.indexOf(document.activeElement as HTMLButtonElement);const n=e.key==="Home"?0:e.key==="End"?nodes.length-1:(i+(e.key==="ArrowRight"?1:-1)+nodes.length)%nodes.length;nodes[n].click();nodes[n].focus();}}>{tabs.map(([key,label])=><button type="button" key={key} role="tab" id={"review-tab-"+key} aria-controls={"review-panel-"+key} aria-selected={fileTab===key} tabIndex={fileTab===key?0:-1} onClick={()=>setFileTab(key)}>{label}</button>)}</div>
    <div role="tabpanel" id={"review-panel-"+fileTab} aria-labelledby={"review-tab-"+fileTab}>
     {fileTab==="previous"&&data.previousRound?<div className="review-previous">
      <section className="review-subpanel"><h3>Response to reviewers</h3><p className="preserve-lines">{data.responseToReviewers||"No separate response was provided."}</p>{s.files.filter(f=>f.purpose==="research_response").map(f=><FileStatus file={f} key={f.id}/>)}</section>
      <section className="review-subpanel"><h3>Your previous comments</h3><p className="editor-help">Version {data.previousRound.version} · Submitted {workspaceDate(data.previousRound.review.submittedAt)}</p>{data.previousRound.review.recommendation&&<StatusBadge status={data.previousRound.review.recommendation}/>}<ReviewFeedback body={data.previousRound.review.commentsToAuthor} doc={data.previousRound.review.commentsDoc} comments={data.previousRound.review.passageComments}/></section>
      <section className="review-subpanel"><h3>Text changes</h3><VersionComparison before={data.previousRound.body} after={s.body}/></section>
      <details className="review-subpanel"><summary>Read previous version {data.previousRound.version}</summary><Manuscript doc={data.previousRound.doc} body={data.previousRound.body}/>{data.previousRound.files.map(f=><FileStatus file={f} key={f.id}/>)}</details>
     </div>:fileTab==="paper"?<>
      {editable&&<div className="review-comment-tools"><p>Select text within one paragraph, or use Choose a passage to attach a comment.</p><button type="button" className="btn btn-outline" disabled={!selection||busy} onMouseDown={e=>e.preventDefault()} onClick={()=>{if(selection)setCommenting(selection);}}>Comment on selected text</button><button type="button" className="btn btn-outline" disabled={busy||!paperPassages.length} onClick={()=>{const block=paperPassages.findIndex(p=>p.text.trim());if(block>=0)setCommenting({block,start:0,end:Math.min(2000,paperPassages[block].text.length),quote:paperPassages[block].text.slice(0,2000)});}}>Choose a passage</button></div>}
      <RichEditor content={s.doc||textDoc(s.body)} onChange={()=>{}} pickImage={async()=>null} readOnly label="Anonymised manuscript" onPassageSelect={setSelection} highlightPassage={highlight}/>
     </>:fileTab==="pdf"?manuscript?.url?<><FileStatus file={manuscript}/><iframe className="review-pdf" src={manuscript.url} title="Anonymised manuscript PDF"/></>:<p>No PDF is attached to this version.</p>:supplements.length?<div className="document-list">{supplements.map(f=><FileStatus key={f.id} file={f}/>)}</div>:<p>No supplementary files are attached to this version.</p>}
    </div>
   </section>
  </div><aside><section className="workspace-panel"><h2>{r.status==="submitted"?"Your submitted review":closed?"Your saved feedback":"Your review"}</h2>
   {editable?<form method="post" className="auth-form review-form" onChange={changed} onSubmit={e=>{e.preventDefault();if(rec!=="accept"&&documentText(feedback).trim().length<100){setError("Give the author at least 100 characters of actionable feedback.");return;}setModal("submit");}}>
    <fieldset className="review-recommendations"><legend>Recommendation</legend>{recommendations.map(([value,label])=><label className="auth-check" key={value}><input type="radio" name="recommendation" value={value} checked={rec===value} onChange={()=>setRec(value)} required/>{label}</label>)}</fieldset>
    <fieldset className="review-scores"><legend>Scores</legend>{dimensions.map(([key,label])=><label key={key}>{label}<select value={scores[key]||""} required onChange={e=>setScores({...scores,[key]:Number(e.target.value)})}><option value="">Choose score</option>{[1,2,3,4,5].map(n=><option value={n} key={n}>{n} / 5</option>)}</select></label>)}</fieldset>
    <section className="review-feedback-editor"><h3>Comments to the author</h3><p className="editor-help">Shared anonymously. At least 100 characters when requesting changes or rejecting.</p><RichEditor compact content={feedback} onChange={value=>{setFeedback(value);changed();}} pickImage={async()=>null} label="Comments to the author"/></section>
    {comments.length>0&&<section><h3>Passage comments</h3><ol className="review-passage-list">{comments.map(c=><li key={c.id}><blockquote>{c.quote}</blockquote><p className="preserve-lines">{c.comment}</p><div className="btn-row"><button type="button" className="btn btn-ghost" onClick={()=>{setFileTab("paper");setHighlight({...c,key:c.id+Date.now()});}}>Show passage</button><button type="button" className="btn btn-ghost" onClick={()=>{setComments(comments.filter(x=>x.id!==c.id));changed();}}>Remove comment</button></div></li>)}</ol></section>}
    <label>Confidential comments to the editor<textarea value={editor} onChange={e=>setEditor(e.target.value)} maxLength={5000} rows={5}/><small>These comments are not shared with the author.</small></label>
    <PrivateFileField purpose="review_annotation" value={annotatedFileId} onChange={id=>{setAnnotatedFileId(id);changed();}}/>
    <label className="auth-check"><input type="checkbox" checked={declaration} onChange={e=>setDeclaration(e.target.checked)} required/>I have kept this paper and my review confidential, have not uploaded either to an AI tool or other third-party service, and have no conflict of interest.</label>
    {saved&&<p ref={savedNotice} tabIndex={-1} role="status" className="auth-success">Review draft saved.</p>}
    <div className="review-actions"><button type="button" className="btn btn-outline" disabled={busy} onClick={async()=>{if(await send({...payload,action:"save"}))setSaved(true);}}>Save draft review</button><button className="btn btn-primary" disabled={busy}>Submit review</button></div>
   </form>:r.status==="submitted"||closed?<>{r.recommendation&&<StatusBadge status={r.recommendation}/>}<dl className="editorial-record">{dimensions.filter(([key])=>r.scores?.[key]).map(([key,label])=><div key={key}><dt>{label}</dt><dd>{r.scores?.[key]} / 5</dd></div>)}</dl><h3 className="review-section-title">Comments to the author</h3><ReviewFeedback body={r.commentsToAuthor} doc={r.commentsDoc} comments={r.passageComments}/>{r.commentsToEditor&&<><h3 className="review-section-title">Confidential comments</h3><p className="preserve-lines">{r.commentsToEditor}</p></>}</>:<p>Accept the invitation to begin your review.</p>}
  </section></aside></div>
  {commenting&&<Modal title="Comment on this passage" onClose={()=>setCommenting(null)}><form method="post" className="auth-form" onSubmit={e=>{e.preventDefault();const text=String(new FormData(e.currentTarget).get("comment")||"").trim();if(text.length<5)return;setComments([...comments,{...commenting,id:crypto.randomUUID(),section:"",comment:text}]);changed();setCommenting(null);}}><label>Passage<select value={commenting.block} onChange={e=>{const block=Number(e.target.value),quote=paperPassages[block].text.slice(0,2000);setCommenting({block,start:0,end:quote.length,quote});}}>{paperPassages.map((p,i)=>p.text.trim()&&<option key={i} value={i}>Passage {i+1} · {p.section} · {p.text.slice(0,75)}</option>)}</select><small>Long passages are limited to their first 2,000 characters. You can select a more specific excerpt in the Paper view.</small></label><blockquote className="review-quoted-passage">{commenting.quote}</blockquote><label>Comment<textarea name="comment" required minLength={5} maxLength={3000} rows={5}/><small>Shared anonymously with the author when you submit your review.</small></label><div className="modal-actions"><button type="button" className="btn btn-outline" onClick={()=>setCommenting(null)}>Cancel</button><button className="btn btn-primary">Add comment</button></div></form></Modal>}
  {modal&&<Modal title={modal==="decline"?"Decline this invitation?":"Submit your review?"} onClose={()=>{if(!busy)setModal(null);}}><form method="post" className="auth-form" onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);if(await send(modal==="decline"?{action:"decline",reason:f.get("reason"),note:f.get("note"),suggestedReviewer:f.get("suggestedReviewer")}:{...payload,action:"submit",declaration})){setModal(null);if(modal==="decline")router.push("/portal/reviews");else router.refresh();}}}>
   {modal==="decline"?<><label>Reason<select name="reason" required defaultValue=""><option value="" disabled>Choose a reason</option><option value="conflict">Conflict of interest</option><option value="expertise">Outside my expertise</option><option value="unavailable">Unavailable</option><option value="other">Other</option></select></label><label>Details<textarea name="note" required minLength={5} maxLength={1000}/></label><label>Suggest another reviewer (optional)<input name="suggestedReviewer" maxLength={300}/><small>Name and professional contact or profile. Only the editorial team sees this suggestion; it does not create an invitation.</small></label></>:<p>You are recommending <strong>{recommendations.find(([k])=>k===rec)?.[1]}</strong>. Your author feedback and passage comments will be shared anonymously. A submitted review cannot be edited.</p>}
   {error&&<p className="auth-error" role="alert">{error}</p>}<div className="modal-actions"><button className="btn btn-outline" type="button" disabled={busy} onClick={()=>setModal(null)}>Go back</button><button className="btn btn-primary" disabled={busy}>{busy?"Submitting…":modal==="decline"?"Decline invitation":"Confirm and submit"}</button></div>
  </form></Modal>}
 </>;
}
