import {sectionImage} from '@/lib/cms-public';
import Link from "next/link";
import {BadgeCheck,PenLine,Radar,UsersRound,ArrowRight} from "lucide-react";
import type {HomeFeed,CoverageData} from "@psf/contracts";
import {sitePage,publicationBrand,pageImage} from "@/lib/page-content";
import {pageValues,type CopySection} from "@/lib/page-values";
import {PageCopy} from "@/components/PageCopy";
import {StaticImage} from "@/components/StaticImage";
import {ButtonLink} from "@/components/ui";

/** Supplied home/About composition with real CMS copy, public media and publication statistics. */
export async function AboutPreview({statistics,coverage}:{statistics:HomeFeed["stats"];coverage:CoverageData|null}){
 const [page,brand]=await Promise.all([sitePage("about"),publicationBrand()]),v=pageValues(page),icons=[PenLine,Radar,UsersRound,BadgeCheck],image=(await sectionImage("home.about"))||pageImage(page,"homeImage");
 return <section className="container-site mt-14 sm:mt-20" aria-labelledby="home-about-heading">
  <div className="card overflow-hidden grid lg:grid-cols-12"><div className="lg:col-span-7 p-6 sm:p-10 lg:p-12">
   <p className="eyebrow text-brand-600">About us · Since {v.text("founded")}</p>
   <h2 id="home-about-heading" className="mt-3 font-serif text-[28px] sm:text-[38px] leading-[1.12] font-semibold tracking-[-0.01em] text-balance">{v.text("homeHeadline")}</h2>
   <div className="mt-4 text-[17px] text-ink-600 leading-relaxed max-w-2xl"><PageCopy text={v.text("homeIntro")}/></div>
   <div className="mt-8 grid sm:grid-cols-2 gap-3">{v.rows<CopySection>("homePillars").slice(0,4).map((p,i)=>{const Icon=icons[i];return <div key={p.title} className="flex gap-3.5 rounded-2xl bg-canvas p-4"><span className="size-10 shrink-0 rounded-xl bg-white text-brand-800 grid place-items-center shadow-soft"><Icon className="size-5" aria-hidden/></span><div><h3 className="font-semibold text-base text-ink-900">{p.title}</h3><div className="text-sm text-ink-600 mt-0.5 leading-relaxed"><PageCopy text={p.body}/></div></div></div>;})}</div>
   <div className="mt-8 flex flex-wrap items-center gap-4"><ButtonLink href="/about" className="rounded-full">Our story<ArrowRight className="size-4" aria-hidden/></ButtonLink><Link href="/policies/editorial" className="font-semibold text-sm text-brand-800 underline underline-offset-4">Our editorial standards</Link></div>
  </div><div className="lg:col-span-5 bg-brand-900 text-white relative overflow-hidden p-6 sm:p-10 flex flex-col justify-between gap-8">
   {image&&<StaticImage src={image.url} alt="" fill sizes="(max-width:1023px) 100vw, 520px" className="object-cover opacity-20"/>}
   <div className="relative"><StaticImage src={brand.logo} alt="Pakistan Strategic Forum crest" width={96} height={96} className="size-24 object-contain"/><p className="mt-6 font-serif text-[28px] leading-tight text-white">{v.text("motto")}</p><ul className="mt-5 flex flex-wrap gap-2" role="list">{v.rows<{label:string}>("focus").slice(0,6).map(item=><li key={item.label} className="rounded-full bg-white/10 ring-1 ring-white/20 px-3 py-1.5 text-sm text-white/90">{item.label}</li>)}</ul></div>
   <dl className="relative grid grid-cols-2 gap-5 border-t border-white/15 pt-7"><div><dt className="text-sm text-white/60">Founded</dt><dd className="mt-1 font-serif text-3xl font-semibold">{v.text("founded")}</dd></div><div><dt className="text-sm text-white/60">Articles published</dt><dd className="mt-1 font-serif text-3xl font-semibold">{statistics.articles.toLocaleString("en-GB")}</dd></div><div><dt className="text-sm text-white/60">Topic desks</dt><dd className="mt-1 font-serif text-3xl font-semibold">{statistics.topics}</dd></div>{coverage&&<div><dt className="text-sm text-white/60">Locations in this period</dt><dd className="mt-1 font-serif text-3xl font-semibold">{coverage.totals.locations.toLocaleString("en-GB")}</dd></div>}</dl>
  </div></div>
 </section>;
}
