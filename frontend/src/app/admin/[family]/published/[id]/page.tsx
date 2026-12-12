import {SocialPostButton} from "@/components/workspace/SocialPostButton";
import {isCurrentAuthoring} from "../../../../../../../shared/authoring-rules";
import {ContentAvailability} from '@/components/workspace/ContentAvailability';
import {ExecutiveSummary} from "@/components/ExecutiveSummary";
import {ShareImagePanel} from '@/components/workspace/ShareImagePanel';
import {UpdateRequests,type PublicationUpdates} from "@/components/workspace/UpdateRequests";
import {ContentRecovery} from "@/components/workspace/ContentRecovery";
import Link from "next/link";
import {ResearchPublication} from "@/components/workspace/ResearchPublication";
import { notFound } from "next/navigation";
import { privateApi,requireWorkspaceUser } from "@/lib/account-server";
import { api } from "@/lib/api";
import { families,type Family } from "@/lib/submissions";
import type { ManagedPublication } from "@/lib/editorial";
import { workspaceDate } from "@/lib/workspace";
import { ArticleBlocks } from "@/components/ArticleBlocks";
import { PrivateFileList } from "@/components/workspace/PrivateFileField";
import { PublicationActions } from "@/components/workspace/PublicationActions";
import { StatusBadge } from "@/components/workspace/StatusBadge";

export default async function PublicationDetail({params,searchParams}:{params:Promise<{family:string;id:string}>;searchParams:Promise<{action?:string}>}) {
  const {family,id}=await params,query=await searchParams;
  if(!families.includes(family as Family)||! /^[a-f0-9-]{36}$/.test(id))notFound();
  const user=await requireWorkspaceUser(family+".view_all");
  const [{publication:p},topics]=await Promise.all([privateApi<{publication:ManagedPublication}>("/admin/publications/"+id),api.topics()]);
  if(p.family!==family)notFound();
  const updates=p.identitiesRestricted?null:await privateApi<PublicationUpdates>("/admin/publications/"+id+"/updates");
  const topic=topics.find(t=>t.slug===p.topic),section=family==="research"?"Research papers":family==="reports"?"Reports":"Articles";
  return <>
    <Link className="workspace-backlink" href={"/admin/"+family+"?status="+(["published","scheduled","deleted"].includes(p.status)?p.status:"")}>← {section}</Link>
    <div className="workspace-heading"><div><p className="eyebrow">{p.type}</p><h1>{p.title}</h1><div className="workspace-badges"><StatusBadge status={p.status}/><span>Version {p.version}</span></div></div>{["published","retracted"].includes(p.status)&&<div className="flex flex-wrap gap-2">{p.status==="published"&&family!=="research"&&<SocialPostButton kind={family==="reports"?"report":"article"} slug={p.slug} title={p.title}/>}<Link className="btn btn-outline" href={"/"+family+"/"+p.slug} target="_blank">View on site ↗</Link></div>}</div>
    <div className="editorial-detail-grid publication-detail-grid" data-actions={p.actions.length>0}><div>
      {p.retraction&&<section className="workspace-panel retraction-notice"><h2>Retracted</h2><p><time dateTime={p.retraction.at}>{workspaceDate(p.retraction.at)}</time></p><p className="preserve-lines">{p.retraction.text}</p><p>The notice and PDF watermark are permanent.</p></section>}
      {p.unpublishedChanges&&<section className="workspace-panel"><h2>Unpublished working changes</h2><p>This preview shows the approved publication. Working edits remain private until they complete editorial review.</p></section>}
      <section className="workspace-panel"><h2>{family==="research"?"Abstract":family==="reports"?(isCurrentAuthoring(p.publication)?"Summary":"Executive summary"):"Standfirst"}</h2><ExecutiveSummary doc={family==="reports"?p.publication?.summaryDoc:null} text={p.publication?.abstract||p.summary||"No summary provided."}/></section>
      <section className="workspace-panel publication-preview"><h2>Publication preview</h2>{p.blocks.length?<div className="prose"><ArticleBlocks blocks={p.blocks}/></div>:family==="reports"&&isCurrentAuthoring(p.publication)?<p>The full report is provided in its retained PDF. No separate web manuscript was supplied.</p>:<p>The publication text is unavailable. Check its source before making editorial changes.</p>}</section>
      {!!p.publication?.takeaways.length&&<section className="workspace-panel"><h2>{family==="reports"&&!isCurrentAuthoring(p.publication)?"Key findings":"Key takeaways"}</h2><ul className="editorial-bullets">{p.publication.takeaways.map((text,i)=><li key={i}>{text}</li>)}</ul></section>}
      {!!p.publication?.references.length&&<section className="workspace-panel"><h2>References</h2><ol className="editorial-bullets">{p.publication.references.map((reference,i)=><li key={i}>{reference.text}{reference.url&&<> <a href={reference.url} target="_blank" rel="noopener noreferrer">Source ↗</a></>}</li>)}</ol></section>}
      {!!p.publication?.files.length&&<section className="workspace-panel"><h2>Publication files</h2><PrivateFileList ids={p.publication.files.map(f=>f.id)}/></section>}
      {updates&&<UpdateRequests initial={updates} mode="admin"/>}
      {!!p.corrections.length&&<section className="workspace-panel"><h2>Corrections and updates</h2><ol className="workspace-activity" role="list">{p.corrections.map((note,i)=><li key={i}><strong>{note.kind[0].toUpperCase()+note.kind.slice(1)}</strong><small>{workspaceDate(note.at)}</small><p className="preserve-lines">{note.text}</p></li>)}</ol></section>}
    </div><aside>
      {user.permissions.includes(family+".publish")&&!p.identitiesRestricted&&!p.retraction&&<ShareImagePanel kind="publication" id={id}/>}
      <section className="workspace-panel"><h2>Publication details</h2><dl className="editorial-record">
        <div><dt>Author{(p.publication?.authors.length||0)>1?"s":""}</dt><dd>{p.identitiesRestricted?"Identity restricted":p.publication?.authors.map(a=>a.name).join(", ")||p.byline||"PSF Desk"}</dd></div>
        <div><dt>Measured reads</dt><dd>{p.reads.toLocaleString("en-GB")}</dd></div><div><dt>Original publication</dt><dd>{p.publishedAt?workspaceDate(p.publishedAt):"Not yet published"}</dd></div>
        {p.scheduledAt&&<div><dt>Scheduled for</dt><dd>{workspaceDate(p.scheduledAt)}</dd></div>}
        <div><dt>Submitted</dt><dd>{workspaceDate(p.submittedAt)}</dd></div><div><dt>Last updated</dt><dd>{workspaceDate(p.updatedAt)}</dd></div>
        <div><dt>Topic / subtopic</dt><dd>{topic?.name||p.topic}{p.subtopic&&" / "+(topic?.subtopics.find(s=>s.slug===p.subtopic)?.name||p.subtopic)}</dd></div>
        <div><dt>Keywords</dt><dd>{p.tags.join(", ")||"None"}</dd></div><div><dt>Web address</dt><dd className="publication-address">/{family}/{p.slug}</dd></div>
      </dl></section>
      {user.permissions.includes("featured.manage")&&["published","scheduled"].includes(p.status)&&<section className="workspace-panel"><h2>Feature this publication</h2><p>Choose a section, position and schedule for this item.</p><Link className="btn btn-outline" href={"/admin/featured?post="+p.id}>Choose featured position</Link></section>}
      {family==="research"&&p.submission&&<ResearchPublication id={id} kind="publication"/>}
      {(p.canEdit||family==="research")&&<section className="workspace-panel"><h2>Working copy</h2><p>Review, edit and compare saved publication versions.</p>{p.canEdit&&<Link className="btn btn-outline" href={`/admin/${family}/published/${id}/edit`}>Edit publication</Link>}{family==="research"&&<p>Reviewed research text is preserved. Identifiers and publication details are managed separately.</p>}</section>}<ContentAvailability id={id} initial={p.availability}/><PublicationActions item={p} initialAction={query.action}/><ContentRecovery id={id} state={p.deletion} initialAction={query.action}/>
      {p.submission&&<section className="workspace-panel"><h2>Editorial history</h2><p>Review the submission, manuscript versions, decisions and correspondence.</p><Link className="btn btn-outline" href={"/admin/"+family+"/"+p.submission.id}>Open {p.submission.code}</Link></section>}
      {p.revisions.length>0&&<section className="workspace-panel" id="content-history"><h2>Publication history</h2><ol className="workspace-activity" role="list">{p.revisions.map(revision=><li key={revision.id}><strong>Version {revision.version}</strong><small>{workspaceDate(revision.createdAt)} · {({publish:"Published",manual:"Snapshot saved",autosave:"Draft saved",restore:"Version restored"} as Record<string,string>)[revision.reason]||"Snapshot saved"}</small><p>{revision.title}</p></li>)}</ol></section>}
    </aside></div>
  </>;
}
