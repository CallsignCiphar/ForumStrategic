import {PublicationDate} from '@/components/PublicationSettings';
import type { ArticleSummary, ResearchSummary } from "@psf/contracts";
import Link from "next/link";
import { formatDate } from "@/lib/format";
export function ResearchCard({ paper }: { paper: ArticleSummary & Partial<ResearchSummary> }) {
  const authors=paper.publicationAuthors?.length?paper.publicationAuthors:[{name:paper.author.name,profileSlug:paper.author.slug,institution:undefined}];
  return <article className="research-card"><p className="label">{paper.researchType || paper.publicationLabel || "Research paper"}</p>
    {paper.sectionCategory&&<p className="research-card-category">{paper.sectionCategory.name}</p>}
    <h3><Link href={"/research/" + paper.slug}>{paper.title}</Link></h3>
    <ul className="research-card-authors" role="list">{authors.map((a,i)=><li key={i}>{a.profileSlug?<Link href={"/authors/"+a.profileSlug}>{a.name}</Link>:a.name}{a.institution&&<span>{a.institution}</span>}</li>)}</ul>
    <p className="research-card-abstract">{paper.abstract || paper.publicationAbstract || paper.summary}</p>
    <p className="research-card-meta">{(paper.reviewerCount ?? paper.publicationReview?.reviewerCount ?? 0) > 0 && <span>Peer reviewed</span>}<time dateTime={paper.publishedAt}><PublicationDate value={paper.publishedAt}/></time></p>
  </article>;
}
