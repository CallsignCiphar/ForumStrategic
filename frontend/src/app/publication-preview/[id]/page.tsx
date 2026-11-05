import {isCurrentAuthoring} from "../../../../../shared/authoring-rules";
import {ExecutiveSummary} from "@/components/ExecutiveSummary";
import type {EditorialPreview} from "@psf/contracts";
import {notFound} from "next/navigation";
import {privateApi} from "@/lib/account-server";
import {PublicationShell} from "@/components/PublicationShell";
import {ArticleReader} from "@/components/ArticleReader";
import {CitationMenu} from "@/components/CitationMenu";
import {PreviewDocument} from "@/components/workspace/PreviewDocument";
export const dynamic="force-dynamic";
export const metadata={title:"Private publication preview",robots:{index:false,follow:false,nocache:true},referrer:"no-referrer" as const,alternates:{canonical:null}};
export default async function PreviewPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{revision?:string|string[];kind?:string}>}){
 const {id}=await params,{revision,kind}=await searchParams;
 if(!/^[0-9a-f-]{36}$/.test(id)||typeof revision!=="string"||!/^\d{1,10}$/.test(revision))notFound();
 const p=await privateApi<EditorialPreview>((kind==="publication"?"/admin/publications/":"/submissions/")+id+"/preview?revision="+revision),a=p.article;
 return <PublicationShell editorialPreview><aside className="cms-preview-banner" role="status">Saved {kind==="publication"?"publication":"manuscript"} preview · Visible only to authorised accounts</aside><ArticleReader article={a} preview previewPublished={p.published} publicationKind={a.publication?.kind} label={a.publication?.type} canonicalPath={"/"+(p.family==="research"?"research":p.family)+"/"+a.slug} extraTools={p.family!=="articles"&&<CitationMenu disabled title={a.title} author={a.author.name} date={a.publishedAt} url="" kind={p.family==="reports"?"report":"research"}/>} bodyIntro={p.family!=="articles"&&<section className={p.family==='reports'?'report-executive-summary':'publication-detail'}><h2>{p.family==="research"?"Abstract":isCurrentAuthoring(a.publication)?"Summary":"Executive summary"}</h2><ExecutiveSummary doc={p.family==='reports'?a.publication?.summaryDoc:null} text={a.publication?.abstract||a.summary}/></section>}/><PreviewDocument id={id} revision={p.editRevision}/></PublicationShell>;
}
