import {sectionImage} from '@/lib/cms-public';
import {BadgeCheck,PenLine,Radar,UsersRound,ArrowRight} from "lucide-react";
import type {HomeFeed,CoverageData} from "@psf/contracts";
import {sitePage,publicationBrand,pageImage} from "@/lib/page-content";
import {pageValues,type CopySection} from "@/lib/page-values";
import {PageCopy} from "@/components/PageCopy";
import {StaticImage} from "@/components/StaticImage";
import {ButtonLink,Cover} from "@/components/ui";
import {StatTiles} from "@/components/PageParts";

/** Supplied home/About composition with real CMS copy, public media and publication statistics. */
export async function AboutPreview({statistics,coverage,followers}:{statistics:HomeFeed["stats"];coverage:CoverageData|null;followers?:number|null}){
 const [page,brand]=await Promise.all([sitePage("about"),publicationBrand()]),v=pageValues(page),icons=[PenLine,Radar,UsersRound,BadgeCheck];
 const image=pageImage(page,"homeImage")??await sectionImage("home.about");
 const number=new Intl.NumberFormat('en-GB'),facts:[string,string][]=[[v.text('founded'),'Founded'],[number.format(statistics.articles),'Articles published'],followers==null?[number.format(statistics.topics),'Topic desks']:[number.format(followers),'YouTube followers']];
 if(coverage)facts.push([number.format(coverage.totals.locations),'Locations in this period']);
 return <section className="container-site mt-14 sm:mt-20" aria-labelledby="home-about-heading">
  <div className="card overflow-hidden grid lg:grid-cols-12"><div className="lg:col-span-7 p-6 sm:p-10 lg:p-12">
   <p className="eyebrow text-brand-600">About us · Since {v.text("founded")}</p>
   <h2 id="home-about-heading" className="mt-3 font-serif text-[28px] sm:text-[38px] leading-[1.12] font-semibold tracking-[-0.01em] text-balance">{v.text("homeHeadline")}</h2>
   <div className="mt-4 text-[17px] text-ink-600 leading-relaxed max-w-2xl"><PageCopy text={v.text("homeIntro")}/></div>
   <div className="mt-8 grid sm:grid-cols-2 gap-3">{v.rows<CopySection>("homePillars").slice(0,4).map((p,i)=>{const Icon=icons[i];return <div key={p.title} className="flex gap-3.5 rounded-2xl bg-canvas p-4"><span className="size-10 shrink-0 rounded-xl bg-white text-brand-800 grid place-items-center shadow-soft"><Icon className="size-5" aria-hidden/></span><div><h3 className="font-semibold text-base text-ink-900">{p.title}</h3><div className="text-sm text-ink-600 mt-0.5 leading-relaxed"><PageCopy text={p.body}/></div></div></div>;})}</div>
   <div className="mt-8 flex flex-wrap gap-3"><ButtonLink href="/about" className="rounded-full">Our story<ArrowRight className="size-4" aria-hidden/></ButtonLink><ButtonLink href="/policies/editorial" variant="secondary" className="rounded-full">Our editorial standards</ButtonLink></div>
  </div><div className="lg:col-span-5 bg-brand-800 text-white relative overflow-hidden p-6 sm:p-10 flex flex-col justify-between gap-8 min-h-[320px]">
   {image?<StaticImage src={image.url} alt="" fill sizes="(max-width:1023px) 100vw, 520px" className="object-cover"/>:<Cover seed={41} kind="contour" dark className="absolute inset-0 opacity-70"/>}
   <span className="absolute inset-0 bg-linear-to-t from-brand-950/90 via-brand-950/55 to-brand-950/30" aria-hidden/>
   <div className="relative flex items-center gap-4"><span className="size-20 shrink-0 rounded-3xl bg-white p-2 shadow-lift"><StaticImage src={brand.logo} alt={brand.name+' crest'} width={72} height={72} className="size-full object-contain"/></span><p className="font-serif text-lg leading-snug text-white/95 max-w-[16rem]">{v.text('motto')}</p></div>
   <div className="relative"><ul className="mb-4 flex flex-wrap gap-2" role="list">{v.rows<{label:string}>('focus').slice(0,4).map(item=><li key={item.label} className="min-h-8 px-3 inline-flex items-center rounded-full bg-white/12 ring-1 ring-white/20 text-[12.5px] font-semibold backdrop-blur-sm">{item.label}</li>)}</ul><StatTiles items={facts} onDark/></div>
  </div></div>
 </section>;
}
