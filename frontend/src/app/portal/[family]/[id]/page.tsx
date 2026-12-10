import {isCurrentAuthoring} from "../../../../../../shared/authoring-rules";
import {ContentAvailability} from '@/components/workspace/ContentAvailability';
import {ResearchSubmissionStatus} from "@/components/workspace/ResearchSubmissionStatus";
import type {EditorialPreview} from "@psf/contracts";
import {ArticleReader} from "@/components/ArticleReader";
import {ExecutiveSummary} from "@/components/ExecutiveSummary";
import {CoauthorEditor} from "@/components/workspace/Coauthors";
import Link from "next/link";
import {ExternalLink,MessageSquareQuote,Pencil,TrendingUp,XCircle} from "lucide-react";
import {Card,KV,Note,PageHead} from "@/components/workspace/WorkspaceKit";
import {SocialPostButton} from "@/components/workspace/SocialPostButton";
import {btn,Cover} from "@/components/ui";
import { VersionHistory } from "@/components/workspace/VersionHistory";
import { notFound, redirect, unstable_rethrow } from "next/navigation";
import { privateApi,requireWorkspaceUser } from "@/lib/account-server";
import { contentFamily,workspaceDate,STATUS_LABEL } from "@/lib/workspace";
import { type Submission,type Family,families,submissionReceiptAvailable } from "@/lib/submissions";
import { StatusBadge } from "@/components/workspace/StatusBadge";
import { Manuscript } from "@/components/workspace/Manuscript";
import { PrivateFileList } from "@/components/workspace/PrivateFileField";
import { SubmissionActions } from "@/components/workspace/SubmissionActions";
const REVISIONS = ["revisions_requested","returned_formatting","minor_edits"];
const EDITABLE = ["draft",...REVISIONS];
export default async function Detail({params,searchParams}:{params:Promise<{id:string;family:string}>;searchParams:Promise<{submitted?:string;action?:string}>}) {
 const user = await requireWorkspaceUser();
 const {id,family} = await params;
 if (!families.includes(family as Family) || !/^[a-f0-9-]{36}$/.test(id)) notFound();
 const {submission:s} = await privateApi<{submission:Submission}>("/submissions/"+id);
 if (s.access!=="author" || contentFamily(s.type)!==family) notFound();
 const version = s.versions[0],query = await searchParams;
 const list = "/portal/"+family;
 if (query.submitted==="1" && submissionReceiptAvailable(s)) redirect(list+"/"+id+"/submitted");
 const canWrite = user.permissions.includes(family+".submit");
 if (family==="research") return <ResearchSubmissionStatus item={s} initialAction={query.action} canSubmit={canWrite}/>;
 let preview:EditorialPreview|null = null;
 if (canWrite && !["deleted","removed_ban"].includes(s.status)) {
  try { preview = await privateApi<EditorialPreview>("/submissions/"+id+"/preview?revision="+s.editRevision); }
  catch (error) { unstable_rethrow(error); /* Invalid draft media may still be inspected through its protected manuscript/history. */ }
 }
 const published = s.published;
 const isReport = family==="reports";
 const publicPath = ["published","retracted"].includes(s.status) && published?.status==="published" ? "/"+family+"/"+published.slug : null;
 const canEdit = canWrite && EDITABLE.includes(s.status);
 const withdrawInHeader = ["submitted","desk_review","in_review","editor_decision"].includes(s.status);
 const article = preview?.article,cover=article?.heroImage||article?.coverImage||article?.image;
 const paragraphs = article?.blocks.flatMap(block=>block.type==='paragraph'&&block.text.trim()?[block.text]:[]).slice(0,3)||[];
 const byline = article?.publication?.authors?.length ? article.publication.authors.map(author=>author.name).join(', ') : article?.author.name;
 const affiliation = article?.publication?.authors?.length===1&&article.publication.authors[0].institution;
 const previewLabel = isReport ? [article?.publication?.category?.name||s.type,s.details.eventDate,s.details.eventCity].filter(Boolean).join(' · ') : [article?.topic.name,s.type].filter(Boolean).join(' · ');
 const changes = REVISIONS.includes(s.status) ? s.events.filter(event=>event.note&&REVISIONS.includes(event.kind)).at(-1) : undefined;
 const rejection = s.status==="rejected" ? s.events.filter(event=>event.note&&event.kind==="rejected").at(-1) : undefined;
 const status = STATUS_LABEL[s.status]||s.status.replaceAll("_"," ");
 const description = !canWrite ? "Your current role allows reading your retained history." : ["submitted","desk_review","in_review","editor_decision","approved","scheduled"].includes(s.status) ? "This submission is with the editorial team. Editing is locked." : REVISIONS.includes(s.status) ? "The editorial team has requested changes. Continue editing to respond." : s.status==="draft" ? "Only you and authorised editorial staff can read this draft." : undefined;
 return <>
  <PageHead crumbs={[{label:isReport?"My Reports":"My Articles",href:list},{label:s.title}]} title={s.title} badge={<StatusBadge status={s.status}/>}
   desc={canEdit?undefined:"Read only"}
   actions={<>{withdrawInHeader&&<SubmissionActions item={s} family={family as Family} initialAction={query.action} canDuplicate={canWrite} withdrawPlacement="header"/>}{canEdit&&<Link prefetch={false} className={btn("primary","md","rounded-full")} href={list+"/"+id+"/edit"}><Pencil className="size-4" aria-hidden />{REVISIONS.includes(s.status)?"Edit and resubmit":"Continue editing"}</Link>}
    {publicPath&&published&&s.status==="published"&&<SocialPostButton kind={isReport?"report":"article"} slug={published.slug} title={s.title}/>}
    {publicPath&&<Link prefetch={false} className={btn("primary","md","rounded-full")} href={publicPath}><ExternalLink className="size-4" aria-hidden />{s.status==="retracted"?"View retained publication":"View live"}</Link>}
    {canWrite&&publicPath&&s.status!=="retracted"&&published&&<Link prefetch={false} className={btn("secondary","md","rounded-full")} href={"/portal/publications/"+published.id+"/updates"}>Request an update</Link>}</>}/>
  <div className="grid xl:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
   <div className="space-y-5 min-w-0">
    {changes&&<Note icon={MessageSquareQuote} tone="violet" title="Editor feedback"><p className="preserve-lines">{changes.note}</p><time className="block mt-1 text-[13px] text-ink-600" dateTime={changes.at}>{workspaceDate(changes.at)}</time></Note>}
    {rejection&&<Note icon={XCircle} tone="red" title="Reason for rejection"><p className="preserve-lines">{rejection.note}</p><time className="block mt-1 text-[13px] text-ink-600" dateTime={rejection.at}>{workspaceDate(rejection.at)}</time></Note>}
    {published?.retraction&&<Note icon={XCircle} tone="red" title="This work has been retracted"><p className="preserve-lines">{published.retraction.text}</p></Note>}
    {preview&&article ? <article className="bg-white rounded-[28px] shadow-soft overflow-hidden">
     <header className="p-5 sm:p-9">
      <p className="eyebrow text-brand-600">{previewLabel}</p>
      <h2 className="mt-2 font-serif text-[28px] sm:text-[38px] leading-tight font-semibold tracking-[-0.02em] wrap-anywhere">{article.title}</h2>
      {article.summary&&<p className="mt-3 font-serif text-[18px] sm:text-[20px] text-ink-600 leading-relaxed">{article.summary}</p>}
      {byline&&<p className="mt-5 text-[14px]"><span className="font-semibold">{byline}</span>{affiliation&&<span className="text-ink-500"> · {affiliation}</span>}</p>}
     </header>
     {cover?<figure><img src={cover.url} alt={cover.alt||''} width={cover.width} height={cover.height} className="w-full aspect-[16/8] object-cover"/>{(cover.caption||cover.credit)&&<figcaption className="px-5 sm:px-9 pt-2 text-[13px] text-ink-500">{[cover.caption,cover.credit].filter(Boolean).join(' · ')}</figcaption>}</figure>:<Cover seed={isReport?22:7} kind="contour" className="aspect-[16/8]"/>}
     <div className="p-5 sm:p-9 font-serif text-[18px] leading-[1.75] text-ink-800 space-y-5">
      {paragraphs.map((paragraph,index)=><p key={index}>{paragraph}</p>)}
      <details className="font-sans rounded-xl bg-canvas text-[13px] text-ink-600"><summary className="cursor-pointer px-4 py-3 font-semibold">Read full publication preview</summary>
       <div className="workspace-publication-detail"><ArticleReader article={preview.article} headingLevel={2} preview previewPublished={preview.published} publicationKind={preview.article.publication?.kind} label={preview.article.publication?.type} bodyIntro={isReport&&<section className="report-executive-summary"><h2>{isCurrentAuthoring(preview.article.publication)?"Summary":"Executive summary"}</h2><ExecutiveSummary doc={preview.article.publication?.summaryDoc} text={s.abstract}/></section>}/></div>
      </details>
     </div>
    </article> : <Card title="Saved manuscript"><h3 className="text-lg font-semibold">Summary</h3><p className="my-3 preserve-lines">{s.abstract||"No summary yet."}</p>{version&&<Manuscript doc={version.doc} body={version.body}/>}</Card>}
    {isReport&&s.details.reportFileId&&<Card title="Report PDF"><PrivateFileList ids={[s.details.reportFileId]}/></Card>}
   </div>
   <aside className="space-y-4 min-w-0" aria-label="Submission details and history">
    <Card title="Status">
     <p role="status" className="text-sm text-ink-600 mb-4"><strong className="text-ink-900">{status}</strong>{description&&<> · {description}</>}</p>
     {s.status==="scheduled"&&published?.scheduledAt&&<p className="mb-4 text-sm">Scheduled for {workspaceDate(published.scheduledAt)}. It remains private until then.</p>}
     <ol className="relative space-y-4" aria-label="Timeline">{s.events.map((event,i)=><li key={i} className="relative flex gap-3.5">
      {i<s.events.length-1&&<span className="absolute left-[15px] top-8 -bottom-4 w-0.5 bg-line" aria-hidden />}
      <span className="relative z-10 size-8 shrink-0 rounded-full grid place-items-center bg-mint-100 text-brand-800" aria-hidden><span className="size-1.5 rounded-full bg-current" /></span>
      <div className="min-w-0"><p className="font-semibold text-[14.5px]">{STATUS_LABEL[event.kind]||event.kind.replaceAll("_"," ")}</p><time className="text-[13px] text-ink-600" dateTime={event.at}>{workspaceDate(event.at)}</time>{event.note&&<p className="mt-1 text-sm preserve-lines">{event.note}</p>}</div>
     </li>)}</ol>
    </Card>
    {publicPath&&<Card title="Performance" action={<TrendingUp className="size-5 text-brand-600" aria-hidden />}>
     <div className="grid grid-cols-2 gap-3"><div className="rounded-2xl bg-mint-100 p-4"><p className="text-[13px] text-ink-600">Reads</p><p className="font-serif text-[28px] font-semibold tabular-nums">{Number(published?.reads||0).toLocaleString("en-GB")}</p></div>
      <div className="rounded-2xl bg-canvas p-4"><p className="text-[13px] text-ink-600">Published</p><p className="font-semibold mt-2">{workspaceDate(published?.publishedAt||null)}</p></div></div>
    </Card>}
    <Card title="Details"><KV items={[
     ["Reference",s.code],["Type",s.type],["Version",s.currentVersion],["Submitted",workspaceDate(s.submittedAt)],
     ...s.details.eventDate?[["Event date",s.details.eventDate]] as [string,string][]:[],
     ...s.details.eventCity?[["Event city",s.details.eventCity]] as [string,string][]:[],
     ...s.details.venue?[["Venue",s.details.venue]] as [string,string][]:[],
     ...s.keywords.length?[["Tags",s.keywords.join(", ")]] as [string,string][]:[],
    ]}/></Card>
    <VersionHistory id={id} revision={s.editRevision} currentVersion={s.currentVersion} versions={s.versions} canRestore={canEdit&&!published}/>
   </aside>
  </div>
  {!["deleted","removed_ban"].includes(s.status)&&<CoauthorEditor id={id} readOnly/>}
  {canWrite&&published&&<ContentAvailability id={published.id} owner/>}
  <SubmissionActions item={s} family={family as Family} initialAction={query.action} canDuplicate={canWrite} withdrawPlacement={withdrawInHeader?"separate":"default"}/>
 </>;
}
