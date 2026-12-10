import {isCurrentAuthoring} from "../../../../../../shared/authoring-rules";
import {ExecutiveSummary} from "@/components/ExecutiveSummary";
import {EditorialInspection,SubmissionPreviewButton,type Inspection} from '@/components/workspace/EditorialInspection';
import {CoauthorEditor} from "@/components/workspace/Coauthors";
import Link from "next/link";
import { ArrowUpRight, UserRoundCheck } from "lucide-react";
import { Card, Initials, PageHead, Tag } from "@/components/workspace/WorkspaceKit";
import { SocialPostButton } from "@/components/workspace/SocialPostButton";
import { btn } from "@/components/ui";
import {ResearchPublication} from "@/components/workspace/ResearchPublication";
import { ContentRecovery } from "@/components/workspace/ContentRecovery";
import { notFound } from "next/navigation";
import { privateApi,requireWorkspaceUser } from "@/lib/account-server";
import { contentFamily,workspaceDate,STATUS_LABEL } from "@/lib/workspace";
import { families,type Family,submissionFileIds,type SubmissionDetails } from "@/lib/submissions";
import { detailLabels,type EditorialSubmission } from "@/lib/editorial";
import { StatusBadge } from "@/components/workspace/StatusBadge";
import { Manuscript } from "@/components/workspace/Manuscript";
import { PrivateFileList } from "@/components/workspace/PrivateFileField";
import { EditorialDecisions } from "@/components/workspace/EditorialDecisions";
import { ReviewerAssignments } from "@/components/workspace/ReviewerAssignments";

export default async function EditorialDetail({params,searchParams}:{params:Promise<{family:string;id:string}>;searchParams:Promise<{action?:string;tab?:string}>}) {
  const {family,id}=await params,query=await searchParams;
  if(!families.includes(family as Family)||! /^[a-f0-9-]{36}$/.test(id))notFound();
  const user=await requireWorkspaceUser(family+".view_all");
  const {submission:s}=await privateApi<{submission:EditorialSubmission}>("/submissions/"+id+"?view=staff");
  if(contentFamily(s.type)!==family)notFound();
  if(s.access!=="staff")notFound();
  const inspection=await privateApi<Inspection>('/admin/submissions/'+id+'/inspection');
  const v=s.versions.find(v=>v.version===s.currentVersion)||s.versions[0],files=submissionFileIds(s.details);
  const metadata=Object.entries(detailLabels).filter(([key])=>{const value=s.details[key as keyof SubmissionDetails];return value!==undefined&&value!==null&&value!=="";});
  const completedReviews=s.reviews.filter(review=>review.version===s.currentVersion&&review.status==="submitted");
  const round=completedReviews[0]?.round??s.reviews.find(review=>review.version===s.currentVersion)?.round;
  const scores=[
    ["originality","Originality"],["methodology","Methodological rigour"],["evidence","Evidence and sourcing"],
    ["clarity","Clarity of writing"],["relevance","Relevance to PSF readers"],
  ].flatMap(([key,label])=>{
    const values=completedReviews.flatMap(review=>typeof review.scores?.[key]==="number"?[review.scores[key]]:[]);
    return values.length?[[label,new Intl.NumberFormat("en-GB",{maximumFractionDigits:1}).format(values.reduce((total,value)=>total+value,0)/values.length)]]:[];
  });
  const canClaim=s.actions.some(action=>action.action==="claim"&&!action.disabledReason);
  const familyTitle=family==="research"?"Research papers":family[0].toUpperCase()+family.slice(1);
  const article=family==="articles";
  const research=family==="research";
  const canPreview=!["deleted","removed_ban"].includes(s.status);
  const tab=research&&["reviewers","files","history"].includes(query.tab||"")?query.tab:"overview";
  const showManuscript=!research||tab==="files";
  const decisions=<EditorialDecisions article={article} heading={article?"Decision":research?"Editor decision":undefined} reviewModel={s.reviewModel} id={id} revision={s.editRevision} actions={s.actions} initialAction={query.action}/>;
  const editLink=!research&&s.canEdit&&<Link className={btn("secondary","md","rounded-full")} href={`/admin/${family}/${id}/edit`}>Edit manuscript</Link>;
  const manuscript=v?.body.trim()?<Manuscript doc={v.doc} body={v.body}/>:<p>No manuscript saved.</p>;
  const coverId=s.details.coverImageId;
  return <>
    <PageHead title={article?"Review article":s.title} crumbs={[{label:familyTitle,href:"/admin/"+family},...(article?[{label:STATUS_LABEL[s.status]||s.status,href:"/admin/articles?status="+encodeURIComponent(s.status)}]:[]),{label:article?s.title:s.code}]}
     badge={<StatusBadge status={s.status}/>} desc={!article&&<><Tag>{s.type}</Tag> <span>Version {s.currentVersion}{round!==undefined&&" · Round "+round} · Submitted {workspaceDate(s.submittedAt)}</span></>}
     actions={<>{article&&editLink}{canClaim&&<Link href={(research&&tab!=="overview"?"/admin/research/"+id:"")+`#decision-${id}-claim`} className={btn("primary","md","rounded-full")}><UserRoundCheck className="size-4" aria-hidden/>Claim as editor</Link>}{s.published?.status==="published"&&family!=="research"&&<SocialPostButton kind={family==="reports"?"report":"article"} slug={s.published.slug} title={s.title}/>}{s.published?.status==="published"&&<Link className={btn("secondary","md","rounded-full")} href={(family==="research"?"/research/":family==="reports"?"/reports/":"/articles/")+s.published.slug} target="_blank" prefetch={false}>View on site<ArrowUpRight className="size-4" aria-hidden/></Link>}{article&&canPreview&&<SubmissionPreviewButton header id={id} revision={inspection.revision}/>}</>}/>
    {research&&<nav aria-label="Research submission sections" className="mb-5 flex flex-wrap gap-2">
      {["overview","reviewers","files","history"].map(key=><Link key={key} href={key==="overview"?"/admin/research/"+id:"/admin/research/"+id+"?tab="+key} scroll={false} aria-current={tab===key?"page":undefined} className={btn(tab===key?"primary":"secondary","sm","rounded-full")}>{key[0].toUpperCase()+key.slice(1)}{key==="reviewers"&&s.reviews.length>0&&<span className="tabular-nums">{s.reviews.length}</span>}</Link>)}
    </nav>}

    {s.isAuthor&&<p role="note" className="mb-5 rounded-2xl bg-canvas p-4 text-sm text-ink-600">{research?"You wrote this item, so another editor has to handle it. You can preview it here, and edit it from your contributor workspace.":"You wrote this item. As an administrator you can review and decide it here. To change its text, open it in your contributor workspace."}</p>}
    <div id="submission-overview" className={"editorial-detail-grid scroll-mt-24"+(article||research?" admin-article-review":"")} data-actions={s.actions.length>0}><div>
      {research&&(tab==="overview"||tab==="reviewers")&&<div id="submission-reviewers" className="scroll-mt-24"><ReviewerAssignments reviewModel={s.reviewModel} id={id} version={s.currentVersion} reviews={s.reviews} canAssign={s.canAssign} openForAssignment={["submitted","desk_review","in_review","editor_decision"].includes(s.status)}/></div>}
      {research&&tab==="overview"&&<div className="mb-5">
        <Card title="Review summary" desc={completedReviews.length+" completed reviews for version "+s.currentVersion}>
          {scores.length?<dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{scores.map(([label,value])=><div key={label} className="rounded-2xl bg-canvas p-4">
            <dt className="text-[12.5px] text-ink-500">{label}</dt><dd className="font-serif text-[24px] font-semibold tabular-nums">{value}<span className="ml-1 text-[13px] font-normal text-ink-600">/ 5</span></dd>
          </div>)}</dl>:<p className="text-sm text-ink-500">Scores appear here when a reviewer submits a scored review for this version.</p>}
        </Card>
      </div>}
      {research&&tab==="overview"&&decisions}
      {article?<article className="min-w-0 overflow-hidden rounded-[28px] bg-white shadow-soft">
        <header className="p-5 sm:p-9">
          <p className="eyebrow text-brand-600">{[s.areaTopic,s.areaSub,s.type].filter(Boolean).join(" · ")}</p>
          <h2 className="mt-2 font-serif text-[28px] leading-tight font-semibold sm:text-[38px]">{s.title}</h2>
          {s.abstract&&<p className="mt-3 font-serif text-[19px] text-ink-600">{s.abstract}</p>}
          <p className="mt-5 flex flex-wrap items-center gap-2 text-[14px]">
            {s.author&&<><Initials i={s.author.name.trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join("").toUpperCase()} size={30}/><span className="font-semibold">{s.author.name}</span></>}
            <span className="text-ink-500">{inspection.checks.wordCount.toLocaleString("en-GB")} words</span>
          </p>
        </header>
        {coverId&&<figure><img className="aspect-[16/8] w-full object-cover" alt={s.details.coverAlt||""} src={"/api/v1/me/media/"+encodeURIComponent(coverId)+"/file"+(s.details.coverImageVersion?"?version="+s.details.coverImageVersion:"")}/>{(s.details.coverCaption||s.details.coverCredit)&&<figcaption className="px-5 pt-2 text-[12.5px] text-ink-500 sm:px-9">{[s.details.coverCaption,s.details.coverCredit].filter(Boolean).join(" · ")}</figcaption>}</figure>}
        <div className="space-y-5 p-5 font-serif text-[18px] leading-[1.75] text-ink-800 sm:p-9">{manuscript}</div>
      </article>:showManuscript?<>
        <section className="workspace-panel"><h2>{family==="research"?"Abstract":isCurrentAuthoring(s.details)?"Summary":"Executive summary"}</h2><ExecutiveSummary doc={family==="reports"?s.details.summaryDoc:null} text={s.abstract||"No summary provided."}/></section>
        <section className="workspace-panel"><div className="workspace-heading"><h2>Manuscript</h2>{editLink}</div>{!v?.body.trim()&&family==="reports"&&isCurrentAuthoring(s.details)?<p>This report uses the uploaded PDF. A separate web manuscript is optional.</p>:manuscript}</section>
      </>:null}
      {showManuscript&&!!s.details.takeaways?.length&&<section className="workspace-panel"><h2>{family==="reports"&&!isCurrentAuthoring(s.details)?"Key findings":"Key takeaways"}</h2><ul className="editorial-bullets">{s.details.takeaways.map((t,i)=><li key={i}>{t}</li>)}</ul></section>}
      {showManuscript&&!!s.details.references?.length&&<section className="workspace-panel"><h2>References</h2><ol className="editorial-bullets">{s.details.references.map((ref,i)=><li key={i}>{ref.text}{ref.url&&<> <a href={ref.url} target="_blank" rel="noopener noreferrer">Source ↗</a></>}</li>)}</ol></section>}
      {showManuscript&&files.length>0&&<section id="submission-files" className="workspace-panel scroll-mt-24"><h2>Files</h2><PrivateFileList ids={files}/></section>}
      {research&&tab==="reviewers"&&!!s.details.suggestedReviewers?.length&&<section className="workspace-panel"><h2>Author’s reviewer suggestions</h2><p>These are suggestions only. Check expertise and conflicts before making an independent assignment.</p><ul className="workspace-activity" role="list">{s.details.suggestedReviewers.map((person,index)=><li key={index}><strong>{person.name}</strong><small>{person.institution}</small><small>{person.email}</small></li>)}</ul></section>}
      {(!research||tab==="overview")&&s.details.responseToReviewers&&<section className="workspace-panel"><h2>Response to reviewers</h2><p className="preserve-lines">{s.details.responseToReviewers}</p></section>}
      {(!research||tab==="history")&&<section className="workspace-panel" id="content-history"><h2>Saved versions</h2><div className="editorial-versions">{s.versions.map(version=><details key={version.version}><summary>Version {version.version} · {workspaceDate(version.createdAt)}{version.editedBy?" · Edited by "+(version.editedByName||"PSF editorial staff"):version.frozenAt?" · Locked snapshot":""}</summary><div className="editorial-version-body"><Manuscript doc={version.doc} body={version.body}/></div></details>)}</div></section>}
    </div><aside>
      {article&&decisions}
      <section className="workspace-panel"><h2>{article?"Submission":research?"Details":"Submission details"}</h2><dl className="editorial-record"><div><dt>Author</dt><dd>{s.author?<>{user.permissions.includes("users.view")?<Link href={"/admin/users/"+s.author.id}>{s.author.name}</Link>:<span>{s.author.name}</span>}<small>{s.author.email}</small></>:"Identity restricted"}</dd></div><div><dt>Handling editor</dt><dd>{s.editor?.name||"Unassigned"}</dd></div><div><dt>Submitted</dt><dd>{workspaceDate(s.submittedAt)}</dd></div><div><dt>Topic / subtopic</dt><dd>{[s.areaTopic,s.areaSub].filter(Boolean).join(" / ")||"Unclassified"}</dd></div>{article&&<div><dt>Manuscript version</dt><dd>{s.currentVersion}{round!==undefined&&" · Round "+round}</dd></div>}<div><dt>Keywords</dt><dd>{s.keywords.join(", ")||"None"}</dd></div><div><dt>Word count</dt><dd>{v?.body.trim().split(/\s+/).filter(Boolean).length.toLocaleString()||0}</dd></div></dl></section>
      {v?.coverNote&&<section className="workspace-panel"><h2>Note to editors</h2><p className="preserve-lines">{v.coverNote}</p></section>}
      {!!s.details.coauthors?.length&&<section className="workspace-panel"><h2>Co-authors</h2><ul className="workspace-activity" role="list">{s.details.coauthors.map((a,i)=><li key={i}><strong>{a.name}{a.corresponding?" · Corresponding author":""}</strong><small>{a.institution}</small><small>{a.email}</small>{a.orcid&&<small>ORCID {a.orcid}</small>}</li>)}</ul></section>}
      {metadata.length>0&&<section className="workspace-panel"><h2>Metadata and statements</h2><dl className="editorial-record">{metadata.map(([key,label])=><div key={key}><dt>{label}</dt><dd>{typeof s.details[key as keyof SubmissionDetails]==='boolean'?s.details[key as keyof SubmissionDetails]?'Yes':'No':String(s.details[key as keyof SubmissionDetails])}</dd></div>)}</dl></section>}
      {s.published&&<section className="workspace-panel"><h2>Publication</h2><p>{Number(s.published?.reads||0).toLocaleString("en-GB")} measured reads</p>{s.published.status==="scheduled"&&<p>Scheduled for {workspaceDate(s.published.scheduledAt)}. The manuscript remains private until publication.</p>}<Link className="btn btn-outline" href={`/admin/${family}/published/${s.published.id}`}>Manage publication</Link></section>}
      <EditorialInspection initial={inspection} id={id} family={family} canPreview={!article&&canPreview}/>
      <ContentRecovery id={id} state={s.deletion} initialAction={query.action}/>
      {family==="research"&&<ResearchPublication id={id} kind="submission"/>}
      {(family!=="research"||isCurrentAuthoring(s.details)&&!!s.author)&&!["deleted","removed_ban"].includes(s.status)&&<CoauthorEditor id={id} readOnly/>}
    {!article&&!research&&decisions}
      <section className="workspace-panel"><h2>History</h2><ol className="workspace-activity" role="list">{s.events.map((e,i)=><li key={i}><strong>{STATUS_LABEL[e.kind]||e.kind.replaceAll("_"," ")}</strong><small>{workspaceDate(e.at)}{e.actor?" · "+e.actor:""}</small>{e.note&&<p className="preserve-lines">{e.note}</p>}{e.visibleToAuthor===false&&<small>Internal note</small>}</li>)}</ol></section>
    </aside></div>
  </>;
}
