import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {ArrowLeft, CalendarDays, Clock, MapPin} from "lucide-react";
import {taggedShareUrl} from "../../../../../../shared/share-links";
import {api, ApiRequestError} from "@/lib/api";
import {shareMetadata} from "@/lib/share-metadata";
import {graph, breadcrumbSchema} from "@/lib/schema";
import {siteUrl, topicHref} from "@/lib/site";
import {Breadcrumbs} from "@/components/PageParts";
import {ArticleBlocks} from "@/components/ArticleBlocks";
import {JsonLd} from "@/components/JsonLd";
import {ShareMenu} from "@/components/ShareMenu";
import {CopyLink} from "@/components/CopyLink";
import {StaticImage} from "@/components/StaticImage";
import {Cover, Pill, SectionHeader} from "@/components/ui";
import {NewsroomTypeLabel} from "@/components/newsroom/NewsroomTypeLabel";
import {NewsroomRegions} from "@/components/newsroom/NewsroomRegions";
import "@/styles/newsroom.css";

type Props = {params: Promise<{slug: string}>};
const date = new Intl.DateTimeFormat("en-GB", {day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi"});
const time = new Intl.DateTimeFormat("en-GB", {hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi"});
export const revalidate = 30;

async function load(slug: string) {
  try { return await api.newsroomPost(slug); }
  catch (error) { if (error instanceof ApiRequestError && error.status === 404) notFound(); throw error; }
}

export async function generateMetadata({params}: Props): Promise<Metadata> {
  return shareMetadata("newsroom", (await params).slug);
}

export default async function NewsroomPostPage({params}: Props) {
  const post = await load((await params).slug);
  const detailHref = "/newsroom/" + post.slug;
  const url = siteUrl(detailHref);
  const country = post.locationDetails?.countryCode;
  const countryName = post.locationDetails?.countryName;
  const [moreFeed, related] = await Promise.all([
    api.newsroom({pageSize: 4, sort: "latest", exclude: post.slug, includeSummary: "true"}).catch(() => null),
    country ? api.coverageItems({range: "all", types: "article,report,research", country, pageSize: "3"}).catch(() => null) : null,
  ]);
  const crumbs = [{name: "Home", href: "/"}, {name: "Newsroom", href: "/newsroom"}, {name: post.type || "Update", href: detailHref}];
  return <>
    <JsonLd data={graph({
      "@type": "NewsArticle", "@id": url + "#article", url, headline: post.headline,
      datePublished: post.publishedAt, dateModified: post.updatedAt, inLanguage: "en-GB", isAccessibleForFree: true,
      author: {"@type": "Organization", name: "PSF Newsroom"}, publisher: {"@id": siteUrl("/#organization")},
      ...(post.image && {image: post.image.url}), ...(post.topic && {articleSection: post.topic.name}), ...(post.sourceUrl && {citation: post.sourceUrl}),
    }, breadcrumbSchema([...crumbs.slice(0, -1), {name: post.headline, href: detailHref}]))} />
    <article className="container-site pt-6 sm:pt-10">
      <div className="max-w-3xl mx-auto">
        <Breadcrumbs items={crumbs} />
        <div className="mt-6 flex items-center gap-2 flex-wrap">
          {post.breaking && <Pill tone="danger" className="uppercase tracking-wider text-[10px]">Breaking</Pill>}
          <NewsroomTypeLabel type={post.type} />
          {post.topic && <Link href={topicHref(post.topic.slug)}><Pill tone="neutral">{post.topic.name}</Pill></Link>}
        </div>
        <h1 className="mt-4 font-serif text-[32px] sm:text-[44px] leading-[1.1] font-semibold tracking-[-0.015em] text-balance">{post.headline}</h1>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-600">
          <time className="inline-flex items-center gap-1.5" dateTime={post.publishedAt}><CalendarDays className="size-4 text-brand-600" aria-hidden />{date.format(new Date(post.publishedAt))}</time>
          <span className="inline-flex items-center gap-1.5"><Clock className="size-4 text-brand-600" aria-hidden />{time.format(new Date(post.publishedAt))} PKT</span>
          {post.location && <span className="inline-flex items-center gap-1.5"><MapPin className="size-4 text-brand-600" aria-hidden />{post.location}</span>}
        </div>
        <div className="mt-6 pb-6 border-b border-line flex flex-wrap items-center gap-2">
          <CopyLink url={taggedShareUrl(url, "copy")} />
          <ShareMenu url={url} title={post.headline} />
        </div>
        {post.image && <figure className="mt-8">
          <StaticImage src={post.image.url} width={post.image.width} height={post.image.height} alt={post.image.alt}
            sizes="(max-width: 767px) 100vw, 768px" preload className="w-full aspect-video object-cover rounded-3xl" />
          {post.image.credit && <figcaption className="mt-2 text-[13px] text-ink-500">{post.image.credit}</figcaption>}
        </figure>}
        <div className="prose newsroom-post-body mt-8">
          <div dangerouslySetInnerHTML={{__html: post.summary}} />
          {post.bodyBlocks?.length ? <ArticleBlocks blocks={post.bodyBlocks} /> : post.body && <p className="whitespace-pre-wrap break-words">{post.body}</p>}
        </div>
        {post.sourceUrl && <p className="mt-6 text-sm text-ink-600">Source: <a className="text-brand-700 underline underline-offset-4" href={post.sourceUrl} target="_blank" rel="noopener noreferrer">{post.sourceLabel || "Original statement"}</a></p>}
        <div className="mt-8 card p-5 flex flex-wrap items-center gap-4">
          <span className="size-14 rounded-2xl overflow-hidden shrink-0"><Cover seed={12} kind="grid" dark className="size-full" /></span>
          <div className="min-w-0 flex-1"><p className="font-semibold">On Global Watch</p>
            {countryName && <p className="text-sm text-ink-600">Explore coverage in {countryName}.</p>}</div>
          <Link href={country ? "/global-watch?" + new URLSearchParams({country}) : "/global-watch"}
            className="ml-auto shrink-0 min-h-10 px-4 rounded-full bg-brand-800 text-white text-sm font-semibold inline-flex items-center">Open<span className="sr-only"> Global Watch</span></Link>
        </div>
      </div>
    </article>
    {(moreFeed || (related?.items.length || 0) > 0) && <div className="container-site mt-14 sm:mt-20 grid lg:grid-cols-12 gap-8">
      <div className="lg:col-span-4 min-w-0 space-y-6">
      {!!moreFeed?.items.length && <section aria-labelledby="more-newsroom">
        <SectionHeader headingId="more-newsroom" title="More from the Newsroom" href="/newsroom" />
        <ol role="list" className="card divide-y divide-line">{moreFeed.items.map(item => <li key={item.id}>
          <Link href={"/newsroom/" + item.slug} className="group block p-4 sm:p-5">
            <span className="text-xs text-ink-500"><time dateTime={item.publishedAt} className="font-semibold text-ink-700 tabular-nums">{time.format(new Date(item.publishedAt))} PKT</time>{item.location && <> · {item.location}</>}</span>
            <span className="mt-1 block font-semibold leading-snug group-hover:text-brand-700">{item.headline}</span>
          </Link>
        </li>)}</ol>
      </section>}
      {moreFeed && <NewsroomRegions regions={moreFeed.regions} />}
      </div>
      {!!related?.items.length && <section className="lg:col-span-8 min-w-0" aria-labelledby="related-newsroom">
        <SectionHeader headingId="related-newsroom" title={countryName ? "Related coverage in " + countryName : "Related coverage"} href={"/search?" + new URLSearchParams({country: country || ""})} />
        <ul role="list" className="grid sm:grid-cols-3 gap-5">{related.items.map(item => <li key={item.id} className="min-w-0">
          <Link href={item.href} className="card card-hover group h-full block overflow-hidden">
            {item.image && <StaticImage src={item.image.url} alt="" width={item.image.width} height={item.image.height}
              sizes="(max-width: 639px) 100vw, 300px" className="aspect-[16/10] w-full object-cover" />}
            <div className="p-5">
              <Pill tone="mint" className="newsroom-related-kind">{item.kind === "research" ? "Research" : item.kind === "report" ? "Report" : item.format}</Pill>
              <h3 className="mt-2 font-serif text-xl leading-snug font-semibold group-hover:text-brand-700">{item.title}</h3>
            </div>
          </Link>
        </li>)}</ul>
      </section>}
    </div>}
    <div className="container-site mt-10"><Link href="/newsroom" className="min-h-11 inline-flex items-center gap-2 text-sm font-semibold text-brand-700"><ArrowLeft className="size-4" aria-hidden />Back to the newsroom</Link></div>
  </>;
}
