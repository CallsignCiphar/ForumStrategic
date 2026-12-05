import Link from "next/link";
import {ArrowRight, Radio} from "lucide-react";
import type {NewsroomFeed} from "@psf/contracts";
import {hasNewsroomFilters} from "../../../../../shared/newsroom-filters";
import {listingMetadata} from "@/lib/listing-metadata";
import type {BrowseParams} from "@/lib/browse-params";
import {sitePage, pageMetadata} from "@/lib/page-content";
import {pageValues} from "@/lib/page-values";
import {api, ApiRequestError} from "@/lib/api";
import {siteUrl} from "@/lib/site";
import {CMSPageHero as PageHero} from "@/components/CMSPageHero";
import {NewsroomFilters, type NewsroomQuery} from "@/components/newsroom/NewsroomFilters";
import {NewsroomStream} from "@/components/newsroom/NewsroomStream";
import {NewsroomRegions} from "@/components/newsroom/NewsroomRegions";
import "@/styles/newsroom.css";

const time = new Intl.DateTimeFormat("en-GB", {hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi"});
const updateTime = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi",
});
const fields = ["q", "topic", "type", "region", "country", "range", "from", "to", "breaking", "page"];
export const revalidate = 30;

export async function generateMetadata({searchParams}: {searchParams: Promise<BrowseParams>}) {
  return listingMetadata("/newsroom", await searchParams, await pageMetadata("newsroom"), {});
}

export default async function NewsroomPage({searchParams}: {searchParams: Promise<BrowseParams>}) {
  const query = Object.fromEntries(Object.entries(await searchParams).flatMap(([name, value]) =>
    fields.includes(name) && value !== undefined ? [[name, Array.isArray(value) ? value.join(",") : value]] : [],
  )) as NewsroomQuery;
  // The calendar may hold only one end of a range; the other end is left open.
  if (query.from || query.to) {
    query.range = "custom";
    query.from ||= "2000-01-01";
    query.to ||= new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);
  } else if (query.range === "custom") delete query.range;
  const params = new URLSearchParams(query as Record<string, string>);
  const filtered = hasNewsroomFilters(query);
  let invalid = false;
  const [snapshot, topics, countries, data, breaking] = await Promise.all([
    sitePage("newsroom"), api.topics().catch(() => []), api.locationCountries().catch(() => []),
    api.newsroom({...query, pageSize: 20, includeSummary: "true"}).catch(error => {
      invalid = error instanceof ApiRequestError && error.status === 400;
      return null;
    }),
    !filtered && (!query.page || query.page === "1") ? api.newsroom({breaking: "true", active: "true", pageSize: 4}).catch(() => null) : null,
  ]);
  const v = pageValues(snapshot);
  return <>
    <PageHero compact art={3} crumbs={[{name: "Home", href: "/"}, {name: "Newsroom", href: "/newsroom"}]}
      eyebrow={v.text("eyebrow")} title={v.text("title")} accent={v.text("accent")} lede={v.text("lede")} />
    <div className="container-site mt-8 grid lg:grid-cols-12 gap-8">
      <div className="min-w-0 lg:col-span-8">
        {!!breaking?.items.length && <LiveUpdates items={breaking.items} />}
        <NewsroomFilters query={query} countries={countries} topics={topics} count={data?.total} />
        {data?.items.length ? (
          <NewsroomStream key={params.toString()} initial={data} query={params.toString()} newsroomUrl={siteUrl("/newsroom/")} />
        ) : (
          <div className="mt-6 card p-10 text-center">
            <h2 className="font-semibold text-lg">{!data ? invalid ? "Check the selected dates and filters" : "Updates are temporarily unavailable"
              : filtered ? "No newsroom posts match these filters" : "The PSF newsroom"}</h2>
            <p className="mt-1 text-ink-500">{!data ? invalid ? "Choose a valid date range or reset the filters to see all updates." : "Please try again in a moment."
              : filtered ? "Try another keyword or adjust the selected dates and locations." : "New statements, developments and short updates will appear here."}</p>
            <Link className="btn btn-outline mt-4" href={!data && !invalid ? "/newsroom?" + params : invalid || filtered ? "/newsroom" : "/latest"}>
              {!data && !invalid ? "Try again" : invalid || filtered ? "Reset filters" : "Read our latest articles"}
            </Link>
          </div>
        )}
      </div>
      {data && <div className="min-w-0 lg:col-span-4">
        <NewsroomRegions regions={data.regions} title={v.text("regionsTitle")} empty={v.text("regionsEmpty")} link={v.link("coverageLink")} />
      </div>}
    </div>
  </>;
}

function LiveUpdates({items}: {items: NewsroomFeed["items"]}) {
  const [lead, ...others] = items;
  return <section className="rounded-3xl bg-brand-900 text-white p-5 sm:p-6 mb-6 shadow-soft" aria-labelledby="newsroom-live">
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-danger-700 font-semibold text-xs uppercase tracking-wider"><Radio className="size-3.5" aria-hidden />Live</span>
      <span className="text-white/75">Updated <time title={updateTime.format(new Date(lead.updatedAt)) + " PKT"} dateTime={lead.updatedAt}>{time.format(new Date(lead.updatedAt))} PKT</time></span>
    </div>
    <h2 id="newsroom-live" className="mt-3 font-serif text-2xl sm:text-[28px] leading-tight font-semibold">
      <Link href={"/newsroom/" + lead.slug} className="hover:underline decoration-mint-300 underline-offset-4">{lead.headline}</Link>
    </h2>
    <ol role="list" className="mt-4 space-y-2.5">{others.map(item => <li className="flex gap-3 text-[15px] text-white/85" key={item.id}>
      <time className="font-semibold text-mint-300 tabular-nums shrink-0" dateTime={item.publishedAt}>{time.format(new Date(item.publishedAt))}</time>
      <Link href={"/newsroom/" + item.slug} className="hover:underline">{item.headline}</Link>
    </li>)}</ol>
    <Link href={"/newsroom/" + lead.slug} className="mt-3 min-h-9 inline-flex items-center gap-1.5 text-sm font-semibold text-mint-300">Read the latest update<ArrowRight className="size-4" aria-hidden /></Link>
  </section>;
}
