import {ArticleCard as PublicationCard} from "./cards";
import clsx from "clsx";
import {Cover} from "./ui";
import {House,ChevronRight} from "lucide-react";
import { ReportCard } from "./ReportCard";
import type { ArticleSummary, Image as PublicationImage } from "@psf/contracts";
import {StaticImage as Image} from "./StaticImage";
import Link from "next/link";
import { formatDate } from "@/lib/format";
import { contentHref } from "@/lib/site";
import { ArrowRight } from "./Icons";
import { Byline, Headline, Kicker, StoryImage } from "./Story";

export type Crumb = { name: string; href: string };

export function Breadcrumbs({items,dark=false,ancestors=false}:{items:Crumb[];dark?:boolean;ancestors?:boolean}){
 return <nav aria-label="Breadcrumb" className={clsx('text-[13px]',dark?'text-white/75':'text-ink-500')}><ol role="list" className="flex items-center gap-1.5 flex-wrap">{items.map((item,i)=><li key={item.href} className="inline-flex items-center gap-1.5">{i>0&&<ChevronRight className="size-3.5 opacity-60 shrink-0" aria-hidden/>}{ancestors||i<items.length-1?<Link href={item.href} aria-label={item.name==='Home'?'Home':undefined} className={clsx('inline-flex min-h-9 items-center rounded-full font-medium',item.name==='Home'&&'size-9 justify-center',dark?'hover:bg-white/10 hover:text-white':'hover:bg-brand-50 hover:text-brand-800')}>{item.name==='Home'?<House className="size-3.5" aria-hidden/>:item.name}</Link>:<span className={clsx('font-medium min-h-9 inline-flex items-center',dark?'text-white':'text-ink-900')} aria-current="page">{item.name}</span>}</li>)}</ol></nav>;
}

/** Supplied inner-page composition; all data/actions remain real and server-authorised. */
export function PageHero({crumbs,collection=false,compact=false,narrow=false,plain=false,tone='dark',backgroundImage,illustration,eyebrow,title,accent,lede,metadata,actions,children}:{crumbs:Crumb[];collection?:boolean;compact?:boolean;narrow?:boolean;plain?:boolean;tone?:'dark'|'mint'|'paper';backgroundImage?:PublicationImage;illustration?:React.ReactNode;eyebrow?:string;title:string;accent?:string;lede?:string;metadata?:React.ReactNode;actions?:React.ReactNode;children?:React.ReactNode}){
 const dark=!!backgroundImage||tone==='dark'&&!plain;
 return <section className="sm:container-site sm:pt-5"><div className={clsx('relative overflow-hidden sm:rounded-[32px]',dark?'bg-brand-900 text-white':tone==='mint'?'bg-mint-100 text-ink-900':'bg-white text-ink-900 shadow-soft')}>
  {dark&&<>{backgroundImage?<Image src={backgroundImage.url} alt="" width={backgroundImage.width} height={backgroundImage.height} className="absolute inset-0 w-full h-full object-cover" sizes="(max-width:1279px) 100vw, 1280px" priority/>:<Cover seed={3} dark kind="contour" className="absolute inset-0"/>}<div className="absolute inset-0 bg-linear-to-r from-brand-950/85 via-brand-950/50 to-brand-950/10"/></>}
  {tone==='mint'&&!plain&&!backgroundImage&&<Cover seed={3} kind="contour" className="absolute inset-0 opacity-[0.12]"/>}
  <div className={clsx('relative px-5 sm:px-10',collection||compact?'py-8 sm:py-10':'py-10 sm:py-14',narrow&&'max-w-4xl mx-auto')}>
   {crumbs.length>0&&<Breadcrumbs items={crumbs} dark={dark}/>}
   <div className={clsx('grid gap-8 lg:grid-cols-12 items-end',crumbs.length>0&&'mt-6 sm:mt-8')}><div className={illustration?'lg:col-span-7':'lg:col-span-10'}>
    {eyebrow&&<p className={clsx('eyebrow mb-3',dark?'text-mint-300':'text-brand-600')}>{eyebrow}</p>}
    <h1 className={clsx('font-serif font-semibold tracking-[-0.02em] leading-[1.08] text-balance [overflow-wrap:anywhere]',compact?'text-[32px] sm:text-[44px]':'text-[36px] sm:text-[52px]',dark?'text-white':'text-ink-900')}>{title}{accent&&<> <em className="not-italic">{accent}</em></>}</h1>
    {lede&&<p className={clsx('mt-4 text-[17px] sm:text-lg leading-relaxed max-w-2xl',dark?'text-white/80':'text-ink-600')}>{lede}</p>}
    {metadata&&<div className={clsx('mt-5 text-sm',dark?'text-white/75':'text-ink-600')}>{metadata}</div>}
    {actions&&<div className="mt-6 flex flex-wrap gap-3">{actions}</div>}
   </div>{illustration&&<div className="lg:col-span-5">{illustration}</div>}</div>
   {children&&<div className="mt-7 sm:mt-8">{children}</div>}
  </div></div></section>;
}

/** Vertical card: image, kicker, headline, summary, byline. */
export function ArticleCard({ article, as = "h3", sizes = "(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 400px" }: { article: ArticleSummary; as?: "h2" | "h3"; sizes?: string }) {
  return <PublicationCard a={article} headingLevel={as} sizes={sizes}/>;
}

/** Horizontal list row used in archives and search. */
export function RiverItem({ article, highlight, priority = false }: { article: ArticleSummary; highlight?: (s: string) => React.ReactNode; priority?: boolean }) {
  return (
    <li className="river-item story" data-reveal-item>
      <div className="river-date" aria-hidden="true">
        <span>{new Intl.DateTimeFormat("en-GB", { day: "numeric", timeZone: "Asia/Karachi" }).format(new Date(article.publishedAt))}</span>
        <span>{new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "Asia/Karachi" }).format(new Date(article.publishedAt))}</span>
      </div>
      <div className="river-body">
        <Kicker article={article} compact />
        <h2 className="headline headline-md">
          <Link href={contentHref(article)}>
            <span className="headline-text">{highlight ? highlight(article.title) : article.title}</span>
          </Link>
        </h2>
        <p className="dek clamp-2">{highlight ? highlight(article.summary) : article.summary}</p>
        <Byline article={article} short />
      </div>
      <StoryImage article={article} ratio="3x2" sizes="(max-width: 639px) 100vw, 240px" className="river-media" priority={priority} />
    </li>
  );
}

export function Pagination({ page, pageCount, hrefFor }: { page: number; pageCount: number; hrefFor: (p: number) => string }) {
  if (pageCount <= 1) return null;
  const pages = Array.from(new Set([1, page - 1, page, page + 1, pageCount])).filter((p) => p > 0 && p <= pageCount).sort((a, b) => a - b);
  return <nav aria-label="Pagination" className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-4">
   <div className="flex flex-wrap items-center justify-center gap-1.5">{page>1?<Link href={hrefFor(page-1)} rel="prev" className="min-h-11 px-3 inline-flex items-center rounded-full ring-1 ring-line text-sm font-semibold text-ink-700 hover:bg-brand-50">← Previous</Link>:<span className="sr-only">First page</span>}
   {pages.map((value,i)=><span key={value} className="inline-flex items-center gap-1.5">{i>0&&value-pages[i-1]>1&&<span className="text-ink-400 px-1" aria-hidden>…</span>}<Link href={hrefFor(value)} aria-label={`Page ${value}`} aria-current={value===page?'page':undefined} className={clsx('size-11 grid place-items-center rounded-full text-sm font-semibold tabular-nums',value===page?'bg-brand-800 text-white':'ring-1 ring-line text-ink-700 hover:bg-brand-50')}>{value}</Link></span>)}
   {page<pageCount?<Link href={hrefFor(page+1)} rel="next" className="min-h-11 px-3 inline-flex items-center rounded-full ring-1 ring-line text-sm font-semibold text-ink-700 hover:bg-brand-50">Next →</Link>:<span className="sr-only">Last page</span>}</div>
  </nav>;
}

export function FeaturedBand({ article,headingLevel="h2" }: { article: ArticleSummary;headingLevel?:"h2"|"h3" }) {
  if(article.publicationKind==="report"||!article.publicationKind&&article.format==="Report") return <ReportCard article={article} featured headingLevel={headingLevel}/>;
  const readLabel=article.publicationKind==="research"?"the paper":article.format==="News"?"the story":`the ${article.format.toLowerCase()}`;
  return (
    <article className="featured-band story" data-reveal-item>
      <StoryImage article={article} ratio="16x9" sizes="(max-width: 1023px) 100vw, 760px" priority />
      <div className="featured-band-body">
        <p className="featured-label">Featured</p>
        <Kicker article={article} compact />
        <Headline article={article} as={headingLevel} size="lg" />
        <p className="dek">{article.summary}</p>
        <Byline article={article} />
        <Link href={contentHref(article)} className="btn btn-primary arrow-link featured-cta">
          Read {readLabel} <ArrowRight />
        </Link>
      </div>
    </article>
  );
}

export function EmptyState({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="empty-state">
      <Image src="/brand/psf-emblem-300.png" alt="" width={72} height={72} className="empty-emblem" />
      <h2>{title}</h2>
      <div className="empty-copy">{children}</div>
    </div>
  );
}

export function dateLabel(iso: string) {
  return formatDate(iso);
}
