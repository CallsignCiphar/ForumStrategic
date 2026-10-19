import {shareMetadata} from '@/lib/share-metadata';
import {PublicationDate} from '@/components/PublicationSettings';
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { api } from "@/lib/api";
import { ArticleReader } from "@/components/ArticleReader";
import { CitationMenu } from "@/components/CitationMenu";
import { formatDate } from "@/lib/format";
import { siteUrl } from "@/lib/site";
type Props = { params: Promise<{ slug: string }> };
export const revalidate = 120;
async function paper(slug: string) { const result = await api.research({ slug }); const p = result.items.find((a)=>a.slug===slug); if(!p) notFound(); return p; }
export async function generateMetadata({params}: Props): Promise<Metadata> {
  const p = await paper((await params).slug), a = await api.article(p.slug);
  const names=a.publication?.authors.map(author=>author.name)||[p.author.name];
  const pdf=a.publication?.files.find(file=>["research_manuscript","research_publisher_pdf"].includes(file.purpose)&&file.url);
  return { ...(await shareMetadata('research',p.slug)),
    other:{citation_title:(a.retraction?"[Retracted] ":"")+p.title,citation_author:names,...a.publication?.authors.some(author=>author.institution)?{citation_author_institution:a.publication.authors.flatMap(author=>author.institution?[author.institution]:[])}:{},citation_publication_date:p.publishedAt.slice(0,10).replaceAll("-","/"),citation_journal_title:"PSF Research",...(pdf?.url?{citation_pdf_url:pdf.url}:{}),...(a.publication?.doi?{citation_doi:a.publication.doi}:{}),...(a.publication?.publisher?{citation_publisher:a.publication.publisher}:{}),...(a.publication?.issn?{citation_issn:a.publication.issn}:{}),...(a.publication?.volume?{citation_volume:a.publication.volume}:{}),...(a.publication?.issue?{citation_issue:a.publication.issue}:{}),...(a.publication?.pages?{citation_firstpage:a.publication.pages.split("-")[0],...(a.publication.pages.includes("-")?{citation_lastpage:a.publication.pages.split("-")[1]}:{})}:{})} };
}
export default async function ResearchPaperPage({params}: Props) {
  const p = await paper((await params).slug), a = await api.article(p.slug);
  const canonicalPath = "/research/"+p.slug;
  return <ArticleReader article={a} canonicalPath={canonicalPath} publicationKind="research" label={p.researchType}
    extraTools={<CitationMenu retracted={!!a.retraction} record={a.publication} title={p.title} author={p.author.name} authors={a.publication?.authors.map(a=>a.name)} date={p.publishedAt} url={siteUrl(canonicalPath)}/>}
    bodyIntro={<section className="research-record" aria-label="Publication record"><h2>Abstract</h2><p>{p.abstract || p.summary}</p><dl>
      {p.receivedAt && <div><dt>Received</dt><dd><PublicationDate value={p.receivedAt}/></dd></div>}{p.acceptedAt && <div><dt>Accepted</dt><dd><PublicationDate value={p.acceptedAt}/></dd></div>}<div><dt>Published</dt><dd><PublicationDate value={p.publishedAt}/></dd></div>
      </dl>{p.reviewerCount>0 && <p>This publication completed double-blind review by {p.reviewerCount} {p.reviewerCount===1?"reviewer":"reviewers"} before editorial approval.</p>}</section>}
  />;
}
