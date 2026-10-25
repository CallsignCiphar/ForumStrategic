import {PublicationDate} from '@/components/PublicationSettings';
import type { ArticleSummary, ResearchSummary } from "@psf/contracts";
import Link from "next/link";
export function ResearchCard({ paper, editorial=false }: { paper: ArticleSummary & Partial<ResearchSummary>; editorial?:boolean }) {
  const authors=paper.publicationAuthors?.length?paper.publicationAuthors:[{name:paper.author.name,profileSlug:paper.author.slug,institution:undefined}];
  if(editorial){
    const reviewed=(paper.reviewerCount??paper.publicationReview?.reviewerCount??0)>0;
    const institutions=[...new Set(authors.map(author=>author.institution).filter(Boolean))];
    return <article className="research-card research-card-editorial">
      <p className="label">{reviewed&&<>Peer-reviewed · </>}{paper.researchType||paper.publicationLabel||'Research paper'} / {paper.sectionCategory?.name||paper.topic.name}</p>
      <h3><Link href={'/research/'+paper.slug}>{paper.title}</Link></h3>
      <p className="research-card-abstract">{paper.abstract||paper.publicationAbstract||paper.summary}</p>
      {institutions.length>0&&<p className="research-card-institutions">{institutions.join(' · ')}</p>}
      <div className="research-card-meta"><ul className="research-card-authors" role="list">{authors.map((author,i)=><li key={i}>
        {author.profileSlug?<Link href={'/authors/'+author.profileSlug}>{author.name}</Link>:author.name}
      </li>)}</ul><span aria-hidden="true">·</span><time dateTime={paper.publishedAt}><PublicationDate value={paper.publishedAt} compact/></time></div>
    </article>;
  }
  return <article className="research-card"><p className="label">{paper.researchType || paper.publicationLabel || "Research paper"}</p>
    {paper.sectionCategory&&<p className="research-card-category">{paper.sectionCategory.name}</p>}
    <h3><Link href={"/research/" + paper.slug}>{paper.title}</Link></h3>
    <ul className="research-card-authors" role="list">{authors.map((a,i)=><li key={i}>{a.profileSlug?<Link href={"/authors/"+a.profileSlug}>{a.name}</Link>:a.name}{a.institution&&<span>{a.institution}</span>}</li>)}</ul>
    <p className="research-card-abstract">{paper.abstract || paper.publicationAbstract || paper.summary}</p>
    <p className="research-card-meta">{(paper.reviewerCount ?? paper.publicationReview?.reviewerCount ?? 0) > 0 && <span>Peer reviewed</span>}<time dateTime={paper.publishedAt}><PublicationDate value={paper.publishedAt}/></time></p>
  </article>;
}
