import {ArticleCard as PublicationCard} from "./cards";
import clsx from "clsx";
import {Cover} from "./ui";
import {House,ChevronLeft,ChevronRight} from "lucide-react";
import type { ArticleSummary, Image as PublicationImage } from "@psf/contracts";
import {StaticImage as Image} from "./StaticImage";
import Link from "next/link";

export type Crumb = { name: string; href: string };

export function Breadcrumbs({items,dark=false,ancestors=false}:{items:Crumb[];dark?:boolean;ancestors?:boolean}){
 return <nav aria-label="Breadcrumb" className={clsx('text-[13px]',dark?'text-white/75':'text-ink-500')}><ol role="list" className="flex items-center gap-1.5 flex-wrap">{items.map((item,i)=><li key={item.href} className="inline-flex items-center gap-1.5">{i>0&&<ChevronRight className="size-3.5 opacity-60 shrink-0" aria-hidden/>}{ancestors||i<items.length-1?<Link href={item.href} aria-label={item.name==='Home'?'Home':undefined} className={clsx('inline-flex min-h-7 items-center rounded-full font-medium',item.name==='Home'&&'size-7 justify-center',dark?'hover:bg-white/10 hover:text-white':'hover:bg-brand-50 hover:text-brand-800')}>{item.name==='Home'?<House className="size-3.5" aria-hidden/>:item.name}</Link>:<span className={clsx('font-medium min-h-7 inline-flex items-center',dark?'text-white':'text-ink-900')} aria-current="page">{item.name}</span>}</li>)}</ol></nav>;
}

/** Supplied inner-page composition; all data/actions remain real and server-authorised. */
export function PageHero({crumbs,collection=false,compact=false,narrow=false,plain=false,tone='dark',art=3,backgroundImage,illustration,eyebrow,title,accent,lede,metadata,actions,children}:{crumbs:Crumb[];collection?:boolean;compact?:boolean;narrow?:boolean;plain?:boolean;tone?:'dark'|'mint'|'paper';art?:number;backgroundImage?:PublicationImage;illustration?:React.ReactNode;eyebrow?:React.ReactNode;title:string;accent?:string;lede?:string;metadata?:React.ReactNode;actions?:React.ReactNode;children?:React.ReactNode}){
 const dark=!!backgroundImage||tone==='dark'&&!plain;
 return <section className="sm:container-site sm:pt-5"><div className={clsx('relative overflow-hidden sm:rounded-[32px]',dark?'bg-brand-900 text-white':tone==='mint'?'bg-mint-100 text-ink-900':'bg-white text-ink-900 shadow-soft')}>
  {dark&&<>{backgroundImage?<Image src={backgroundImage.url} alt="" width={backgroundImage.width} height={backgroundImage.height} className="absolute inset-0 w-full h-full object-cover" sizes="(max-width:1279px) 100vw, 1280px" priority/>:<Cover seed={art} dark kind="contour" className="absolute inset-0"/>}<div className="absolute inset-0 bg-linear-to-r from-brand-950/85 via-brand-950/50 to-brand-950/10"/></>}
  {tone==='mint'&&!plain&&!backgroundImage&&<Cover seed={art} kind="contour" className="absolute inset-0 opacity-[0.12]"/>}
  <div className={clsx('relative px-5 sm:px-10',collection||compact?'py-8 sm:py-10':'py-10 sm:py-14',narrow&&'max-w-4xl mx-auto')}>
   {crumbs.length>0&&<Breadcrumbs items={crumbs} dark={dark}/>}
   <div className={clsx('grid gap-8 lg:grid-cols-12 items-end',crumbs.length>0&&'mt-6 sm:mt-8')}><div className={illustration?'lg:col-span-7':'lg:col-span-10'}>
    {eyebrow&&<div className={clsx('eyebrow mb-3',dark?'text-mint-300':'text-brand-600')}>{eyebrow}</div>}
    <h1 className={clsx('font-serif font-semibold tracking-[-0.02em] leading-[1.08] text-balance [overflow-wrap:anywhere]',compact?'text-[32px] sm:text-[44px]':'text-[36px] sm:text-[52px]',dark?'text-white':'text-ink-900')}>{title}{accent&&<> <em className="not-italic">{accent}</em></>}</h1>
    {lede&&<p className={clsx('mt-4 text-[17px] sm:text-lg leading-relaxed max-w-2xl',dark?'text-white/80':'text-ink-600')}>{lede}</p>}
    {metadata&&<div className={clsx('mt-5 text-sm',dark?'text-white/75':'text-ink-600')}>{metadata}</div>}
    {actions&&<div className="mt-6 flex flex-wrap gap-3">{actions}</div>}
   </div>{illustration&&<div className="lg:col-span-5">{illustration}</div>}</div>
   {children&&<div className="mt-7 sm:mt-8">{children}</div>}
  </div></div></section>;
}

export function StatTiles({items,onDark=false}:{items:[string,string][];onDark?:boolean}) {
 return <dl className="grid grid-cols-2 gap-3">
  {items.map(([value,label])=><div key={label} className={clsx('rounded-2xl p-4',onDark?'bg-white/10 ring-1 ring-white/15 backdrop-blur-sm':'bg-white shadow-soft')}>
   <dt className={clsx('text-[13px]',onDark?'text-white/75':'text-ink-500')}>{label}</dt>
   <dd className="mt-1 font-serif text-3xl font-semibold tabular-nums">{value}</dd>
  </div>)}
 </dl>;
}

/** Vertical card: image, kicker, headline, summary, byline. */
export function ArticleCard({ article, as = "h3", sizes = "(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 400px" }: { article: ArticleSummary; as?: "h2" | "h3"; sizes?: string }) {
  return <PublicationCard a={article} headingLevel={as} sizes={sizes}/>;
}

export function Pagination({ page, pageCount, hrefFor,label }: { page: number; pageCount: number; hrefFor: (p: number) => string;label?:React.ReactNode }) {
  if (pageCount <= 1) return null;
  const pages = Array.from(new Set([1, page - 1, page, page + 1, pageCount])).filter((p) => p > 0 && p <= pageCount).sort((a, b) => a - b);
  const control='size-10 grid place-items-center rounded-full ring-1 ring-line';
  const active='text-ink-700 hover:ring-brand-300 hover:bg-brand-50';
  return <nav aria-label="Pagination" className={clsx('mt-10 flex flex-col sm:flex-row items-center gap-4',label?'justify-between':'justify-center')}>
   {label&&<p className="text-sm text-ink-500">{label}</p>}
   <div className="flex flex-wrap items-center justify-center gap-1.5">
    {page>1?<Link href={hrefFor(page-1)} rel="prev" aria-label="Previous page" className={clsx(control,active)}><ChevronLeft className="size-4" aria-hidden/></Link>:<button disabled aria-label="Previous page" className={clsx(control,'text-ink-400')}><ChevronLeft className="size-4" aria-hidden/></button>}
    {pages.map((value,i)=><span key={value} className="inline-flex items-center gap-1.5">{i>0&&value-pages[i-1]>1&&<span className="text-ink-400 px-1" aria-hidden>…</span>}<Link href={hrefFor(value)} aria-label={`Page ${value}`} aria-current={value===page?'page':undefined} className={clsx('size-10 grid place-items-center rounded-full text-sm font-semibold tabular-nums',value===page?'bg-brand-800 text-white':`ring-1 ring-line ${active}`)}>{value}</Link></span>)}
    {page<pageCount?<Link href={hrefFor(page+1)} rel="next" aria-label="Next page" className={clsx(control,active)}><ChevronRight className="size-4" aria-hidden/></Link>:<button disabled aria-label="Next page" className={clsx(control,'text-ink-400')}><ChevronRight className="size-4" aria-hidden/></button>}
   </div>
  </nav>;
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
