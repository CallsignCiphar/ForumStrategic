import {isCurrentAuthoring} from "../../../../../../shared/authoring-rules";
import {ExecutiveSummary} from "@/components/ExecutiveSummary";
import {shareMetadata} from '@/lib/share-metadata';
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { api,ApiRequestError } from "@/lib/api";
import { ArticleReader } from "@/components/ArticleReader";
import { CitationMenu } from "@/components/CitationMenu";
import { siteUrl } from "@/lib/site";
type Props={params:Promise<{slug:string}>};
export const revalidate=120;
async function report(slug:string){try{const a=await api.article(slug);if(a.publicationKind ? a.publicationKind!=="report" : a.format!=="Report")notFound();return a;}catch(e){if(e instanceof ApiRequestError&&e.status===404)notFound();throw e;}}
export async function generateMetadata({params}:Props):Promise<Metadata>{return shareMetadata('report',(await params).slug);}
export default async function ReportPage({params}:Props){const a=await report((await params).slug),url="/reports/"+a.slug;return <ArticleReader article={a} canonicalPath={url} publicationKind="report" label="Report" extraTools={<CitationMenu record={a.publication} title={a.title} author={a.author.name} authors={a.publication?.authors.map(a=>a.name)} date={a.publishedAt} url={siteUrl(url)} publication="PSF Reports" kind="report"/>} bodyIntro={a.publication&&<section className="report-executive-summary"><h2>{isCurrentAuthoring(a.publication)?"Summary":"Executive summary"}</h2><ExecutiveSummary doc={a.publication.summaryDoc} text={a.publication.abstract}/></section>}/>;}
