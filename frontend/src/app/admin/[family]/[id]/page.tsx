import {isCurrentAuthoring} from "../../../../../../shared/authoring-rules";
import {ExecutiveSummary} from "@/components/ExecutiveSummary";
import {EditorialInspection,type Inspection} from '@/components/workspace/EditorialInspection';
import {CoauthorEditor} from "@/components/workspace/Coauthors";
import Link from "next/link";
import {ResearchPublication} from "@/components/workspace/ResearchPublication";
import { ContentRecovery } from "@/components/workspace/ContentRecovery";
import { notFound,redirect } from "next/navigation";
import { privateApi,requireWorkspaceUser } from "@/lib/account-server";
import { contentFamily,workspaceDate,STATUS_LABEL } from "@/lib/workspace";
import { families,type Family,submissionFileIds,type SubmissionDetails } from "@/lib/submissions";
import { detailLabels,type EditorialSubmission } from "@/lib/editorial";
import { StatusBadge } from "@/components/workspace/StatusBadge";
import { Manuscript } from "@/components/workspace/Manuscript";
import { PrivateFileList } from "@/components/workspace/PrivateFileField";
import { EditorialDecisions } from "@/components/workspace/EditorialDecisions";
import { ReviewerAssignments } from "@/components/workspace/ReviewerAssignments";

export default async function EditorialDetail({params,searchParams}:{params:Promise<{family:string;id:string}>;searchParams:Promise<{action?:string}>}) {
  const {family,id}=await params,query=await searchParams;
  if(!families.includes(family as Family)||! /^[a-f0-9-]{36}$/.test(id))notFound();
  const user=await requireWorkspaceUser(family+".view_all");
  const {submission:s}=await privateApi<{submission:EditorialSubmission}>("/submissions/"+id);
  if(contentFamily(s.type)!==family)notFound();
  if(s.access==="author")redirect("/portal/"+family+"/"+id);
  if(s.access!=="staff")notFound();
  const inspection=await privateApi<Inspection>('/admin/submissions/'+id+'/inspection');
  const v=s.versions.find(v=>v.version===s.currentVersion)||s.versions[0],files=submissionFileIds(s.details);
  const metadata=Object.entries(detailLabels).filter(([key])=>{const value=s.details[key as keyof SubmissionDetails];return value!==undefined&&value!==null&&value!=="";});
  return <>
    <Link className="workspace-backlink" href={"/admin/"+family}>← {family==="research"?"Research papers":family[0].toUpperCase()+family.slice(1)}</Link>
    <div className="workspace-heading"><div><p className="eyebrow">{s.code}</p><h1>{s.title}</h1><div className="workspace-badges"><StatusBadge status={s.status}/><span>{s.type} · Version {s.currentVersion}</span></div></div>{s.published?.status==="published"&&<Link className="btn btn-outline" href={(family==="research"?"/research/":family==="reports"?"/reports/":"/articles/")+s.published.slug} target="_blank">View on site ↗</Link>}</div>
    <div className="editorial-detail-grid" data-actions={s.actions.length>0}><div>
      <section className="workspace-panel"><h2>{family==="research"?"Abstract":family==="reports"?(isCurrentAuthoring(s.details)?"Summary":"Executive summary"):"Standfirst"}</h2><ExecutiveSummary doc={family==="reports"?s.details.summaryDoc:null} text={s.abstract||"No summary provided."}/></section>
      <section className="workspace-panel"><div className="workspace-heading"><h2>Manuscript</h2>{s.canEdit&&<Link className="btn btn-outline" href={`/admin/${family}/${id}/edit`}>Edit manuscript</Link>}</div>{v?.body.trim()?<Manuscript doc={v.doc} body={v.body}/>:family==="reports"&&isCurrentAuthoring(s.details)?<p>This report uses the uploaded PDF. A separate web manuscript is optional.</p>:<p>No manuscript saved.</p>}</section>
      {!!s.details.takeaways?.length&&<section className="workspace-panel"><h2>{family==="reports"&&!isCurrentAuthoring(s.details)?"Key findings":"Key takeaways"}</h2><ul className="editorial-bullets">{s.details.takeaways.map((t,i)=><li key={i}>{t}</li>)}</ul></section>}
      {!!s.details.references?.length&&<section className="workspace-panel"><h2>References</h2><ol className="editorial-bullets">{s.details.references.map((ref,i)=><li key={i}>{ref.text}{ref.url&&<> <a href={ref.url} target="_blank" rel="noopener noreferrer">Source ↗</a></>}</li>)}</ol></section>}
      {files.length>0&&<section className="workspace-panel"><h2>Files</h2><PrivateFileList ids={files}/></section>}
      {family==="research"&&!!s.details.suggestedReviewers?.length&&<section className="workspace-panel"><h2>Author’s reviewer suggestions</h2><p>These are suggestions only. Check expertise and conflicts before making an independent assignment.</p><ul className="workspace-activity" role="list">{s.details.suggestedReviewers.map((person,index)=><li key={index}><strong>{person.name}</strong><small>{person.institution}</small><small>{person.email}</small></li>)}</ul></section>}
      {family==="research"&&<ReviewerAssignments reviewModel={s.reviewModel} id={id} version={s.currentVersion} reviews={s.reviews} canAssign={s.canAssign} openForAssignment={["submitted","desk_review","in_review","editor_decision"].includes(s.status)}/>}
      {s.details.responseToReviewers&&<section className="workspace-panel"><h2>Response to reviewers</h2><p className="preserve-lines">{s.details.responseToReviewers}</p></section>}
      <section className="workspace-panel" id="content-history"><h2>Saved versions</h2><div className="editorial-versions">{s.versions.map(version=><details key={version.version}><summary>Version {version.version} · {workspaceDate(version.createdAt)}{version.editedBy?" · Edited by "+(version.editedByName||"PSF editorial staff"):version.frozenAt?" · Locked snapshot":""}</summary><div className="editorial-version-body"><Manuscript doc={version.doc} body={version.body}/></div></details>)}</div></section>
    </div><aside>
      <section className="workspace-panel"><h2>Submission details</h2><dl className="editorial-record"><div><dt>Author</dt><dd>{s.author?<>{user.permissions.includes("users.view")?<Link href={"/admin/users/"+s.author.id}>{s.author.name}</Link>:<span>{s.author.name}</span>}<small>{s.author.email}</small></>:"Identity restricted"}</dd></div><div><dt>Handling editor</dt><dd>{s.editor?.name||"Unassigned"}</dd></div><div><dt>Submitted</dt><dd>{workspaceDate(s.submittedAt)}</dd></div><div><dt>Topic / subtopic</dt><dd>{[s.areaTopic,s.areaSub].filter(Boolean).join(" / ")||"Unclassified"}</dd></div><div><dt>Keywords</dt><dd>{s.keywords.join(", ")||"None"}</dd></div><div><dt>Word count</dt><dd>{v?.body.trim().split(/\s+/).filter(Boolean).length.toLocaleString()||0}</dd></div></dl></section>
      {v?.coverNote&&<section className="workspace-panel"><h2>Note to editors</h2><p className="preserve-lines">{v.coverNote}</p></section>}
      {!!s.details.coauthors?.length&&<section className="workspace-panel"><h2>Co-authors</h2><ul className="workspace-activity" role="list">{s.details.coauthors.map((a,i)=><li key={i}><strong>{a.name}{a.corresponding?" · Corresponding author":""}</strong><small>{a.institution}</small><small>{a.email}</small>{a.orcid&&<small>ORCID {a.orcid}</small>}</li>)}</ul></section>}
      {metadata.length>0&&<section className="workspace-panel"><h2>Metadata and statements</h2><dl className="editorial-record">{metadata.map(([key,label])=><div key={key}><dt>{label}</dt><dd>{typeof s.details[key as keyof SubmissionDetails]==='boolean'?s.details[key as keyof SubmissionDetails]?'Yes':'No':String(s.details[key as keyof SubmissionDetails])}</dd></div>)}</dl></section>}
      {s.published&&<section className="workspace-panel"><h2>Publication</h2><p>{Number(s.published?.reads||0).toLocaleString("en-GB")} measured reads</p>{s.published.status==="scheduled"&&<p>Scheduled for {workspaceDate(s.published.scheduledAt)}. The manuscript remains private until publication.</p>}<Link className="btn btn-outline" href={`/admin/${family}/published/${s.published.id}`}>Manage publication</Link></section>}
      <EditorialInspection initial={inspection} id={id} family={family} canPreview={!["deleted","removed_ban"].includes(s.status)}/>
      <ContentRecovery id={id} state={s.deletion} initialAction={query.action}/>
      {family==="research"&&<ResearchPublication id={id} kind="submission"/>}
      {(family!=="research"||isCurrentAuthoring(s.details)&&!!s.author)&&!["deleted","removed_ban"].includes(s.status)&&<CoauthorEditor id={id} readOnly/>}
    <EditorialDecisions reviewModel={s.reviewModel} id={id} revision={s.editRevision} actions={s.actions} initialAction={query.action}/>
      <section className="workspace-panel"><h2>History</h2><ol className="workspace-activity" role="list">{s.events.map((e,i)=><li key={i}><strong>{STATUS_LABEL[e.kind]||e.kind.replaceAll("_"," ")}</strong><small>{workspaceDate(e.at)}{e.actor?" · "+e.actor:""}</small>{e.note&&<p className="preserve-lines">{e.note}</p>}{e.visibleToAuthor===false&&<small>Internal note</small>}</li>)}</ol></section>
    </aside></div>
  </>;
}
