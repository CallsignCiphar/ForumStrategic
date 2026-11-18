import {PublicationDate} from '@/components/PublicationSettings';
import type { ArticleSummary, ResearchSummary } from "@psf/contracts";
import Link from "next/link";
import {BadgeCheck} from 'lucide-react';
import {Pill} from '@/components/ui';
export function ResearchCard({ paper, editorial=false,featured=false }: { paper: ArticleSummary & Partial<ResearchSummary>; editorial?:boolean;featured?:boolean }) {
  const authors=paper.publicationAuthors?.length?paper.publicationAuthors:[{name:paper.author.name,profileSlug:paper.author.slug,institution:undefined}];
  if(editorial){
    const reviewed=(paper.reviewerCount??paper.publicationReview?.reviewerCount??0)>0;
    const institutions=[...new Set(authors.map(author=>author.institution).filter(Boolean))];
    return <article className={'group card card-hover flex min-w-0 flex-col '+(featured?'p-6 sm:p-8':'p-5 sm:p-6')}>
      <div className="flex flex-wrap items-center justify-between gap-2">{reviewed&&<Pill className="shrink-0"><BadgeCheck className="size-3.5" aria-hidden/>Peer-reviewed</Pill>}<span className="text-xs text-ink-500">{paper.researchType||paper.publicationLabel||'Research paper'}</span></div>
      <p className="mt-4 eyebrow text-ink-500">{paper.sectionCategory?.name||paper.topic.name}</p>
      <h3 className={'mt-1.5 font-serif leading-snug font-semibold text-ink-900 group-hover:text-brand-700 '+(featured?'text-[26px] sm:text-[30px]':'text-xl')}><Link href={'/research/'+paper.slug}>{paper.title}</Link></h3>
      <p className="mt-2 text-[15px] text-ink-600 leading-relaxed line-clamp-3">{paper.abstract||paper.publicationAbstract||paper.summary}</p>
      {institutions.length>0&&<p className="mt-2 text-sm text-ink-600">{institutions.join(' · ')}</p>}
      <div className="mt-auto pt-5"><div className="pt-4 flex flex-wrap items-center justify-between gap-2 text-[13px] text-ink-500 border-t border-line"><ul className="flex flex-wrap gap-x-2" role="list">{authors.map((author,i)=><li key={i}>
        {author.profileSlug?<Link href={'/authors/'+author.profileSlug}>{author.name}</Link>:author.name}
      </li>)}</ul><span><time dateTime={paper.publishedAt}><PublicationDate value={paper.publishedAt} compact/></time>{paper.publicationDownload?.pageCount?` · ${paper.publicationDownload.pageCount} pp`:''}</span></div></div>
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
