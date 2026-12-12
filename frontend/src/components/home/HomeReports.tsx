import type {ArticleSummary} from '@psf/contracts';
import type {LinkValue} from '@psf/site-content';
import Link from 'next/link';
import {FileText} from 'lucide-react';
import {CardCover} from '@/components/cards';
import {Pill,SectionHeader} from '@/components/ui';
import {formatShortDate} from '@/lib/format';
import {contentHref} from '@/lib/site';

const category=(report:ArticleSummary)=>report.sectionCategory?.name||report.publicationLabel||'Report';

/** The supplied Reports band, populated from the publication feed. */
export function HomeReports({reports,title,lede,link}:{reports:ArticleSummary[];title:string;lede:string;link:LinkValue}){
 const [featured,...rest]=reports;
 if(!featured)return null;
 const pages=featured.publicationDownload?.pageCount;
 return <section className="container-site mt-14 sm:mt-20">
  <SectionHeader eyebrow="In depth" className="[overflow-wrap:anywhere]" title={title} href={link.href} linkLabel={link.label} showLinkLabelOnMobile>
   {lede&&<p className="mt-2 text-ink-600">{lede}</p>}
  </SectionHeader>
  <div className="grid lg:grid-cols-12 gap-6">
   <Link href={contentHref(featured)} className="group lg:col-span-6 relative overflow-hidden rounded-3xl bg-brand-800 text-white min-h-[340px] flex card-hover shadow-soft">
    <CardCover a={{...featured,image:featured.publicationCover||featured.image}} className="absolute inset-0 opacity-55 transition-opacity duration-300 group-hover:opacity-70" sizes="(min-width:1024px) 640px, 100vw"/>
    <span className="absolute inset-0 bg-linear-to-t from-brand-950/90 via-brand-950/45 to-brand-950/10" aria-hidden/>
    <div className="relative mt-auto p-6 sm:p-8 [text-shadow:0_1px_2px_rgb(0_0_0/0.55),0_2px_14px_rgb(0_0_0/0.45)]">
     <Pill tone="dark">{category(featured)}{pages?` · ${pages} pages`:''}</Pill>
     <h3 className="mt-3 font-serif text-[26px] sm:text-3xl font-semibold leading-tight group-hover:underline decoration-mint-300 underline-offset-4">{featured.title}</h3>
     <p className="mt-2 text-white/90 max-w-lg">{featured.summary}</p>
    </div>
   </Link>
   {rest.length>0&&<ul className="lg:col-span-6 flex flex-col gap-4" role="list">
    {rest.map(report=><li key={report.slug}>
     <Link href={contentHref(report)} className="group card card-hover p-4 flex gap-4 items-center">
      <CardCover a={report} className="w-24 sm:w-32 aspect-[3/4] rounded-xl shrink-0" sizes="(max-width:639px) 96px, 128px"/>
      <div className="min-w-0">
       <Pill tone="mint">{category(report)}</Pill>
       <h3 className="mt-2 font-serif text-lg sm:text-xl leading-snug font-semibold text-ink-900 group-hover:text-brand-700">{report.title}</h3>
       <p className="mt-1 text-sm text-ink-600 line-clamp-2">{report.summary}</p>
       <p className="mt-2 text-[13px] text-ink-500 flex flex-wrap items-center gap-1.5">
        {report.publicationDownload&&<><FileText className="size-3.5" aria-hidden/>PDF{report.publicationDownload.pageCount?` · ${report.publicationDownload.pageCount} pages`:''} · </>}
        <time dateTime={report.publishedAt}>{formatShortDate(report.publishedAt)}</time>
       </p>
      </div>
     </Link>
    </li>)}
   </ul>}
  </div>
 </section>;
}
