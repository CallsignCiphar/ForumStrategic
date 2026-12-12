/* Supplied frontend card composition, adapted to current published API contracts. No sample records. */
import Link from "next/link";
import clsx from "clsx";
import { Clock, FileText } from "lucide-react";
import type {ArticleSummary as Article} from "@psf/contracts";
import {StaticImage} from "./StaticImage";
import {contentHref} from "@/lib/site";
import {formatShortDate} from "@/lib/format";
const authorName=(a:Article)=>a.publicationAuthors?.map(p=>p.name).join(", ")||a.author.name;
const initials=(name:string)=>name.trim().split(/\s+/).map(part=>part[0]).slice(0,2).join("");
const artSeed=(slug:string)=>[...slug].reduce((sum,char)=>(sum*31+char.charCodeAt(0))>>>0,1)%10000;
export function CardCover({a,className,sizes="(max-width:639px) 100vw, (max-width:1023px) 50vw, 640px",priority=false,fill=false,quality,ImageComponent=StaticImage}:{a:Article;className?:string;sizes?:string;priority?:boolean;fill?:boolean;quality?:number;ImageComponent?:typeof StaticImage}){
 const image=a.image||a.publicationCover;
 return <div className={clsx("overflow-hidden",fill?"absolute inset-0":"relative",className)}>{image?<ImageComponent src={image.url} alt={image.alt||""} fill sizes={sizes} priority={priority} quality={quality} className="object-cover"/>:<Cover seed={artSeed(a.slug)} className="absolute inset-0"/>}</div>;
}
import { Avatar, Cover, Label, Pill } from "./ui";

export function Byline({ a, onDark, avatar = false }: { a: Article; onDark?: boolean; avatar?: boolean }) {
  const au = {name:authorName(a),initials:initials(authorName(a))};
  return (
    <div className={clsx("flex items-center gap-2 text-[13px] flex-wrap", onDark ? "text-white/75" : "text-ink-500")}>
      {avatar && <Avatar initials={au.initials} size={26} className={onDark ? "bg-white/15 text-white" : undefined} />}
      <span className={clsx("font-medium", onDark ? "text-white" : "text-ink-700")}>{au.name}</span>
      <span aria-hidden>·</span><span>{formatShortDate(a.publishedAt)}</span>
      {a.readingMinutes>0&&<><span aria-hidden>·</span><span className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden />{a.readingMinutes} min</span></>}
    </div>
  );
}

export function TopicCrumb({ a, onDark }: { a: Article; onDark?: boolean }) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <Label label={(a.publicationLabel||a.format)} onDark={onDark} />
      <span className={clsx("text-xs", onDark ? "text-white/40" : "text-ink-300")} aria-hidden>/</span>
      <span className={clsx("eyebrow", onDark ? "text-white/70" : "text-ink-500")}>{[a.topic.name,a.topic.subtopic?.name].filter(Boolean).join(", ")}</span>
    </div>
  );
}

/* Large card with text over cover art */
export function FeatureCard({ a, className, size = "lg" }: { a: Article; className?: string; size?: "lg" | "md" }) {
  return (
    <Link href={contentHref(a)} className={clsx("group relative flex overflow-hidden rounded-3xl card-hover shadow-soft", size === "lg" ? "min-h-[380px] sm:min-h-[460px]" : "min-h-[260px]", className)}>
      <CardCover a={a} fill className="transition-transform duration-500 group-hover:scale-[1.03]" />
      <span className="absolute inset-0 bg-gradient-to-t from-brand-950 via-brand-950/55 to-brand-950/0" />
      <div className={clsx("relative mt-auto w-full", size === "lg" ? "p-6 sm:p-8" : "p-5")}>
        <TopicCrumb a={a} onDark />
        <h3 className={clsx("mt-3 font-serif font-semibold text-white leading-[1.15] tracking-[-0.01em] group-hover:underline decoration-mint-300 decoration-2 underline-offset-4",
          size === "lg" ? "text-[26px] sm:text-[34px]" : "text-xl sm:text-2xl")}>{a.title}</h3>
        {size === "lg" && <p className="mt-3 text-white/80 text-[15px] sm:text-base leading-relaxed line-clamp-2 max-w-2xl">{a.summary}</p>}
        <div className="mt-4"><Byline a={a} onDark avatar={size === "lg"} /></div>
      </div>
    </Link>
  );
}

/* Standard vertical card */
export function ArticleCard({ a, className, showStandfirst = true,headingLevel:Heading="h3",sizes,quality,ImageComponent }: { a: Article; className?: string; showStandfirst?: boolean;headingLevel?:"h2"|"h3";sizes?:string;quality?:number;ImageComponent?:typeof StaticImage }) {
  return (
    <Link href={contentHref(a)} className={clsx("group card card-hover overflow-hidden flex flex-col", className)}>
      <CardCover a={a} sizes={sizes} quality={quality} ImageComponent={ImageComponent} className="aspect-[16/10] transition-transform duration-500 group-hover:scale-[1.02]" />
      <div className="p-5 flex flex-col gap-2.5 flex-1">
        <TopicCrumb a={a} />
        <Heading className="font-serif text-[19px] sm:text-xl leading-snug font-semibold text-ink-900 group-hover:text-brand-700">{a.title}</Heading>
        {showStandfirst && <p className="text-[15px] text-ink-600 leading-relaxed line-clamp-2">{a.summary}</p>}
        <div className="mt-auto pt-2"><Byline a={a} /></div>
      </div>
    </Link>
  );
}

/* Compact horizontal row */
export function ArticleRow({ a, index, className, headingLevel:Heading="h4", withDate=false }: { a: Article; index?: number; className?: string; headingLevel?:"h3"|"h4";withDate?:boolean }) {
  return (
    <Link href={contentHref(a)} className={clsx("group flex gap-4 rounded-2xl p-2 -m-2 hover:bg-white/70", className)}>
      {index !== undefined ? (
        <span className="font-serif text-3xl font-semibold text-brand-300 w-8 shrink-0 tabular-nums leading-none pt-1">{index}</span>
      ) : (
        <CardCover a={a} className="size-20 sm:w-28 sm:h-20 rounded-xl shrink-0" />
      )}
      <div className="min-w-0">
        <Label label={(a.publicationLabel||a.format)} />
        <Heading className="mt-1 font-semibold text-[15px] sm:text-base leading-snug text-ink-900 group-hover:text-brand-700 line-clamp-3">{a.title}</Heading>
        <p className="mt-1 text-[13px] text-ink-500">{authorName(a)}{withDate&&<> · <time dateTime={a.publishedAt}>{formatShortDate(a.publishedAt)}</time></>}{a.readingMinutes>0?` · ${a.readingMinutes} min`:""}</p>
      </div>
    </Link>
  );
}

export function ReportCard({ r, className }: { r: Article; className?: string }) {
  return (
    <Link href={contentHref(r)} className={clsx("group card card-hover overflow-hidden flex flex-col", className)}>
      <div className="relative aspect-[4/3]">
        <CardCover a={r} fill />
        <span className="absolute left-4 top-4"><Pill tone="dark">{r.sectionCategory?.name||r.publicationLabel||"Report"}</Pill></span>
        {r.publicationDownload&&<span className="absolute right-4 bottom-4 inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white/95 text-brand-800 text-xs font-semibold"><FileText className="size-3.5" />PDF{r.publicationDownload.pageCount?` · ${r.publicationDownload.pageCount} pages`:""}</span>}
      </div>
      <div className="p-5">
        <p className="text-[13px] text-ink-500">{formatShortDate(r.publishedAt)}</p>
        <h3 className="mt-1 font-serif text-lg leading-snug font-semibold text-ink-900 group-hover:text-brand-700">{r.title}</h3>
      </div>
    </Link>
  );
}

