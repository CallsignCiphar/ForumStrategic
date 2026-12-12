import Link from "next/link";
import {getImageProps,type ImageProps} from "next/image";
import {preload} from "react-dom";
import {ArrowRight, Clock, LayoutGrid, List, TrendingUp} from "lucide-react";
import type {ArticleSummary, PublicBrowseItem} from "@psf/contracts";
import {Cover, Label, Pill} from "@/components/ui";
import {StaticImage} from "@/components/StaticImage";
import {publicImageSource} from "../../../../shared/image-sources";
import {topicCoverWidth} from "../../../../shared/topic-cover";
import {Pagination} from "@/components/PageParts";
import {contentHref} from "@/lib/site";
import {searchResult} from "@/lib/search-result";
import {formatShortDate} from "@/lib/format";

const topicGridImageSizes = "(min-width: 1280px) 288px, (min-width: 1024px) calc((100vw - 110px) / 3), (min-width: 640px) calc((100vw - 68px) / 2), calc(100vw - 32px)";
const topicImageQuality = 60;
const artSeed = (key: string) => [...key].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 1) % 10000;

function TopicCoverImage(input: ImageProps) {
  const {props} = getImageProps(input);
  const src = typeof input.src === "string" ? input.src : "";
  const path = publicImageSource(src)?.path;
  // The archive can resize these candidates at the source, without a second HTTP image
  // fetch through the website optimizer. Other images and sizes keep Next's normal URLs.
  const srcSet = path?.startsWith("/media/posts/") && /\.jpe?g$/i.test(path)
    ? props.srcSet?.replace(/\S+ (\d+)w(?=,|$)/g, (candidate, width: string) =>
        topicCoverWidth(width) ? src + "?topic-width=" + width + " " + width + "w" : candidate)
    : props.srcSet;
  const priority = input.preload || input.priority;
  if (priority) preload(props.src, {as:"image", imageSrcSet:srcSet, imageSizes:props.sizes, fetchPriority:"high"});
  return <img {...props} srcSet={srcSet} fetchPriority={priority ? "high" : props.fetchPriority} />;
}

export function TopicFeature({article}: {article: ArticleSummary}) {
  return <section className="container-site mt-8 sm:mt-10" aria-label="Featured publication">
    <Link href={contentHref(article)} prefetch={false} className="group relative flex overflow-hidden rounded-3xl card-hover shadow-soft min-h-[380px] sm:min-h-[460px]">
      {article.image ? <TopicCoverImage src={article.image.url} alt="" fill quality={topicImageQuality}
        sizes="(min-width: 1280px) 1216px, (min-width: 1024px) calc(100vw - 64px), (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)" preload
        className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" /> :
        <Cover seed={72} dark className="absolute inset-0 transition-transform duration-500 group-hover:scale-[1.03]" />}
      <span className="absolute inset-0 bg-linear-to-t from-brand-950 via-brand-950/70 to-brand-950/5" />
      <div className="relative mt-auto w-full p-6 sm:p-8">
        <div className="flex items-center gap-2 flex-wrap">
          <Label label={article.publicationLabel || article.format} onDark />
          <span className="text-xs text-white/50" aria-hidden>/</span>
          <span className="eyebrow text-white/75">{[article.topic.name, article.topic.subtopic?.name].filter(Boolean).join(", ")}</span>
          {article.retraction && <Pill tone="danger">Retracted</Pill>}
        </div>
        <h2 className="mt-3 font-serif font-semibold text-white leading-[1.15] tracking-[-0.01em] text-[26px] sm:text-[34px] group-hover:underline decoration-mint-300 decoration-2 underline-offset-4">{article.title}</h2>
        <p className="mt-3 text-white/80 text-[15px] sm:text-base leading-relaxed line-clamp-2 max-w-2xl">{article.summary}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px] text-white/75">
          <span className="font-medium text-white">{(article.publicationAuthors?.length ? article.publicationAuthors.map(author => author.name) : [article.author.name]).join(", ")}</span>
          <span aria-hidden>·</span><time dateTime={article.publishedAt}>{formatShortDate(article.publishedAt)}</time>
          <span aria-hidden>·</span><span className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden />{article.readingMinutes} min</span>
        </div>
      </div>
    </Link>
  </section>;
}

export function TopicRanked({items, title}: {items: ArticleSummary[]; title: string}) {
  if (!items.length) return null;
  const [first, ...rest] = items.slice(0, 5);
  return <section className="card overflow-hidden" aria-labelledby="most-read-heading">
    <div className="flex items-center gap-2.5 px-5 pt-5 sm:px-6 sm:pt-6">
      <span className="size-9 grid place-items-center rounded-xl bg-brand-800 text-white"><TrendingUp className="size-[18px]" aria-hidden /></span>
      <div><h2 id="most-read-heading" className="font-semibold text-[17px] leading-tight">{title}</h2><p className="text-[12.5px] text-ink-500">Ranked by readers</p></div>
    </div>
    <Link href={contentHref(first)} className="group relative mx-5 mt-4 sm:mx-6 flex min-h-[180px] overflow-hidden rounded-2xl bg-brand-900 text-white">
      {first.image ? <StaticImage src={first.image.url} alt="" fill sizes="(min-width:1024px) 320px, 100vw" className="object-cover opacity-70 transition-transform duration-500 group-hover:scale-[1.03]" /> : <Cover seed={41} dark className="absolute inset-0" />}
      <span className="absolute inset-0 bg-linear-to-t from-brand-950/95 via-brand-950/55 to-brand-950/10" />
      <span className="relative mt-auto w-full p-4 [text-shadow:0_1px_8px_rgb(0_0_0/0.5)]">
        <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.08em] text-mint-300"><span className="font-serif text-2xl leading-none text-white">1</span>{first.publicationLabel || first.format}</span>
        <span className="mt-1.5 block font-serif text-lg font-semibold leading-snug line-clamp-3 group-hover:underline decoration-mint-300 underline-offset-4">{first.title}</span>
      </span>
    </Link>
    <ol role="list" className="px-5 pb-5 pt-2 sm:px-6 sm:pb-6 divide-y divide-line">
      {rest.map((article, index) => <li key={article.slug}>
        <Link href={contentHref(article)} className="group flex items-start gap-3.5 py-3.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-50 font-serif text-lg font-semibold text-brand-800 tabular-nums" aria-hidden>{index + 2}</span>
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-brand-700">{article.publicationLabel || article.format}</span>
            <h3 className="mt-0.5 font-semibold text-[15px] leading-snug text-ink-900 group-hover:text-brand-700 line-clamp-3">{article.title}</h3>
            <p className="mt-1 text-[12.5px] text-ink-500">{formatShortDate(article.publishedAt)} · {article.readingMinutes} min read</p>
          </div>
        </Link>
      </li>)}
    </ol>
  </section>;
}

function UniformCard({item, imageComponent}: {item: PublicBrowseItem; imageComponent?: typeof StaticImage}) {
  const result = searchResult(item);
  const Image = imageComponent || StaticImage;
  const cover = result.image || (item.kind !== "newsroom" ? item.article.publicationCover : null);
  const read = result.label.toLowerCase().replace(/^newsroom$/, "update");
  return <Link href={result.href} prefetch={false} className="group card card-hover overflow-hidden flex flex-col">
    <div className="relative aspect-[16/10] overflow-hidden">
      {cover ? <Image src={cover.url} alt="" fill sizes={topicGridImageSizes} quality={topicImageQuality} className="object-cover transition-transform duration-500 group-hover:scale-[1.02]" /> : <Cover seed={artSeed(result.key)} className="absolute inset-0" />}
    </div>
    <div className="p-5 flex flex-col gap-2.5 flex-1">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1"><Label label={result.label} />{result.topic && <><span className="text-xs text-ink-300" aria-hidden>/</span><span className="eyebrow text-ink-500">{result.topic}</span></>}</div>
      <h3 className="font-serif text-[19px] sm:text-xl leading-snug font-semibold text-ink-900 group-hover:text-brand-700">{result.title}</h3>
      {result.summary && <p className="text-[15px] text-ink-600 leading-relaxed line-clamp-2">{result.summary}</p>}
      <div className="mt-auto pt-2 flex items-center justify-between gap-3 text-[13px] text-ink-500">
        <span className="min-w-0 truncate"><span className="font-medium text-ink-700">{result.authors}</span> · <time dateTime={result.publishedAt}>{formatShortDate(result.publishedAt)}</time></span>
        <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand-700">Read {read}<ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
      </div>
    </div>
  </Link>;
}

export function TopicResults({items, page, pageCount, total, view, hrefFor, featuredImage}: {
  items: PublicBrowseItem[]; page: number; pageCount: number; total: number; view: "list" | "grid"; hrefFor: (page: number) => string; featuredImage?: string;
}) {
  if (!items.length) return null;
  return <>
    {view === "grid" ? <div className="mt-6 grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
      {items.map(item => <UniformCard key={searchResult(item).key} item={item}
        imageComponent={item.kind !== "newsroom" && featuredImage && item.article.image?.url === featuredImage ? TopicCoverImage : undefined} />)}
    </div> : <ul role="list" className="mt-6 card p-5 sm:p-6 space-y-6">
      {items.map(item => {
        const result = searchResult(item);
        return <li key={result.key}><Link href={result.href} className="group flex gap-4 p-2 -m-2 rounded-2xl hover:bg-brand-50">
          {result.image && <StaticImage src={result.image.url} alt="" width={result.image.width} height={result.image.height}
            sizes="112px" className="size-20 sm:w-28 rounded-xl object-cover shrink-0" />}
          <div className="min-w-0"><Label label={result.label} />
            <h3 className="mt-1 font-semibold leading-snug group-hover:text-brand-700">{result.title}</h3>
            <p className="mt-1 text-[13px] text-ink-500">{result.authors} · <time dateTime={result.publishedAt}>{formatShortDate(result.publishedAt)}</time></p>
          </div>
        </Link></li>;
      })}
    </ul>}
    <Pagination page={page} pageCount={pageCount} label={`Showing ${items.length} of ${total}`} hrefFor={hrefFor} />
  </>;
}

export function LayoutSwitch({view, gridHref, listHref}: {view: "grid" | "list"; gridHref: string; listHref: string}) {
  return <nav aria-label="Layout" className="card flex p-1 gap-1 shrink-0">
    {([{value: "grid", icon: LayoutGrid, href: gridHref}, {value: "list", icon: List, href: listHref}] as const).map(({value, icon: Icon, href}) =>
      <Link prefetch={false} href={href} key={value} aria-current={value === view ? "true" : undefined} aria-label={value === "grid" ? "Grid view" : "List view"}
        className={`size-10 grid place-items-center rounded-xl ${value === view ? "bg-brand-800 text-white" : "text-ink-600 hover:bg-brand-50"}`}><Icon className="size-4" aria-hidden /></Link>
    )}
  </nav>;
}

export function TopicChips({items, label}: {items: {name: string; href: string; selected: boolean}[]; label: string}) {
  return items.length > 0 && <ul role="list" aria-label={label} className="flex gap-2 overflow-x-auto no-scrollbar -mx-5 px-5 sm:mx-0 sm:px-0 py-1 discovery-chip-row">
    {items.map(({name, href, selected}) => <li key={href} className="shrink-0">
      <Link href={href} prefetch={false} aria-current={selected ? "page" : undefined} className={`shrink-0 min-h-10 px-4 inline-flex items-center rounded-full text-sm font-medium transition ${selected ? "bg-white text-brand-900" : "bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/15"}`}>{name}</Link>
    </li>)}
  </ul>;
}
