import type {Metadata} from "next";
import {headers} from "next/headers";
import Link from "next/link";
import {FileText, GraduationCap, Newspaper, ScrollText} from "lucide-react";
import type {PublicSearchFeed} from "@psf/contracts";
import {SearchMeasurement} from "@/components/SearchMeasurement";
import {DiscoveryFilters} from "@/components/discovery/DiscoveryFilters";
import {dateChoices} from "@/components/discovery/choices";
import {SearchField} from "@/components/discovery/SearchField";
import {Pagination} from "@/components/PageParts";
import {publicPageMetadata} from "@/lib/public-metadata";
import {publicPlatformConfig} from "@/lib/platform-config";
import {api, ApiRequestError} from "@/lib/api";
import {browseValues, browseHref, hasBrowseFilters, type BrowseParams} from "@/lib/browse-params";
import {searchResult} from "@/lib/search-result";
import {formatShortDate} from "@/lib/format";

export const metadata: Metadata = publicPageMetadata("/search", {
  title: "Search", description: "Search PSF articles, reports, research and newsroom updates.", robots: {index: false, follow: false},
});

const types = {
  article: {label: "Articles", icon: FileText},
  report: {label: "Reports", icon: ScrollText},
  research: {label: "Research", icon: GraduationCap},
  newsroom: {label: "Newsroom", icon: Newspaper},
};

function highlight(text: string, terms: string[]) {
  if (!terms.length) return text;
  const escaped = terms.map(term => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return text.split(new RegExp("(" + escaped.join("|") + ")", "giu")).map((part, index) =>
    index % 2 ? <mark className="bg-mint-200 text-ink-900 rounded px-0.5" key={index}>{part}</mark> : part);
}

export default async function SearchPage({searchParams}: {searchParams: Promise<BrowseParams>}) {
  const values = browseValues(await searchParams);
  if (values.sort === "latest") values.sort = "newest";
  const q = values.q || "";
  let error = "", field = "";
  const empty: PublicSearchFeed = {
    items: [], total: 0, page: 1, pageCount: 1, pageSize: 12, query: q, terms: [], sort: "relevance",
    facets: {types: [], years: [], countries: [], institutions: []},
  };
  const [topics, configuration, data, counts] = await Promise.all([
    api.topics(),
    publicPlatformConfig(await headers()),
    api.searchFull({...values, pageSize: 12}).catch(async failure => {
      if (!(failure instanceof ApiRequestError)) throw failure;
      if (failure.status === 400) {
        error = failure.message;
        field = failure.field || "";
        const fallback = await api.searchFull({pageSize: 1}).catch(() => empty);
        return {...empty, facets: fallback.facets};
      }
      if (failure.status === 429 || failure.status >= 500) {
        error = failure.message;
        return empty;
      }
      throw failure;
    }),
    q.length <= 120 ? api.searchCounts(q).catch(() => null) : null,
  ]);
  const research = configuration.modules?.research.enabled === true;
  const filteredTopics = data.facets.topics || topics;
  const selected = topics.find(topic => topic.slug === values.topic);
  const facetTopics = selected ? [...filteredTopics.filter(topic => topic.slug !== selected.slug), selected] : filteredTopics;
  const active = hasBrowseFilters(values, {q, sort: ""});
  const clear = browseHref("/search", q ? {q} : {}, 1);
  const tabs = [
    {value: "", label: "All", count: counts?.publicationTotal},
    ...Object.entries(types).filter(([key]) => research || key !== "research").map(([key, type]) => ({
      value: key, label: type.label, count: counts ? counts.groups.find(group => group.kind === key)?.total || 0 : undefined,
    })),
  ];
  return (
    <section className="container-site pt-8 sm:pt-12">
      <p className="eyebrow text-brand-600">Search</p>
      <h1 className="mt-2 font-serif text-[34px] sm:text-[48px] font-semibold tracking-[-0.02em]">
        {research ? "Find analysis, reports and research" : "Find analysis, reports and news"}
      </h1>
      <div className="mt-6 sm:mt-8"><SearchField key={q} values={values} research={research} invalid={field === "q"} /></div>
      {(!q||!data.items.length)&&topics.length>0&&<nav aria-label="Suggested searches" className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-sm text-ink-600">Try searching for</span>
        {topics.slice(0,5).map(topic=><Link key={topic.slug} href={browseHref("/search",{q:topic.name},1)} prefetch={false} className="chip">{topic.name}</Link>)}
      </nav>}
      {!error && <SearchMeasurement term={q} total={data.total} />}
      <nav aria-label="Content type" className="mt-5 flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 discovery-chip-row">
        {tabs.map(tab => {
          const current = tab.value === (values.kind || "");
          const {kind: _kind, type: _type, category: _category, institution, ...rest} = values;
          const target = {...rest, ...tab.value ? {kind: tab.value} : {}, ...tab.value === "research" && institution ? {institution} : {}};
          return <Link key={tab.label} href={browseHref("/search", target, 1)} prefetch={false} aria-current={current ? "page" : undefined}
            className={`shrink-0 h-10 px-4 rounded-full text-sm font-semibold inline-flex items-center gap-2 ${current ? "bg-brand-800 text-white" : "bg-white shadow-soft text-ink-700"}`}>
            {tab.label}{tab.count !== undefined && <span className={`text-xs tabular-nums ${current ? "text-white/75" : "text-ink-500"}`}>{tab.count}</span>}
          </Link>;
        })}
      </nav>
      <section id="browse-results" className="mt-4 public-browse" tabIndex={-1} aria-labelledby="search-results-heading">
        <h2 className="sr-only" id="search-results-heading">Search results</h2>
        {error && <p className="browse-error mb-4" id="search-error" role="alert">{error} Update your search or filters below.</p>}
        <DiscoveryFilters key={JSON.stringify(values)} path="/search" search values={values} locked={{q}}
          resetHref={clear} facets={data.facets} topics={facetTopics} researchVisible={research} error={error} errorField={field}
          choices={[
            {name: "topic", label: "Topic", options: facetTopics.map(topic => ({value: topic.slug, label: topic.name}))},
            dateChoices,
            {name: "author", label: "Author", options: (data.facets.authors || []).map(author => ({value: author, label: author}))},
          ]}
          sort={{name: "sort", label: "Sort", options: [{value: "relevance", label: "Relevance"}, {value: "newest", label: "Newest"}, {value: "oldest", label: "Oldest"}, {value: "most-read", label: "Most read"}]}}
          count={<><strong>{data.total}</strong> {data.total === 1 ? "result" : "results"}{q && <> for “{q}”</>}{values.tag && <> tagged “{values.tag}”</>}</>} />
        {!error && <>
          {!!data.expandedTerms?.length && <p className="mt-4 text-sm text-ink-600">Includes close spellings: {data.expandedTerms.join(", ")}.</p>}
          {data.items.length > 0 ? (
            <ul className="mt-6 space-y-3" role="list">
              {data.items.map(item => {
                const result = searchResult(item);
                const {label, icon: Icon} = types[item.kind];
                return <li key={result.key}>
                  <Link href={result.href} className="group card card-hover p-5 sm:p-6 flex gap-4">
                    <span className="size-11 shrink-0 rounded-2xl bg-mint-100 text-brand-800 grid place-items-center"><Icon className="size-5" aria-hidden /></span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-brand-700 uppercase tracking-wider">{label}</p>
                      <h3 className="mt-1 font-serif text-lg sm:text-xl leading-snug font-semibold group-hover:text-brand-700">{highlight(result.title, data.terms)}</h3>
                      <p className="mt-1 text-[15px] text-ink-600 sm:line-clamp-2">{highlight(result.summary, data.terms)}</p>
                      <p className="mt-2 text-[13px] text-ink-500">{item.kind !== "newsroom" && <>{result.label} · </>}{result.authors} · <time dateTime={result.publishedAt}>{formatShortDate(result.publishedAt)}</time></p>
                    </div>
                  </Link>
                </li>;
              })}
            </ul>
          ) : (
            <div className="mt-6 card p-10 text-center">
              <h3 className="font-serif text-2xl font-semibold">{q ? `No results for “${q}”` : "No results found"}</h3>
              <p className="mt-2 text-ink-600">Try fewer words, a wider date range or another topic.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {active && <Link className="btn btn-outline" href={clear}>Clear filters</Link>}
                <Link className="btn btn-outline" href="/topics">Browse topics</Link>
                <Link className="btn btn-outline" href="/latest">Latest coverage</Link>
              </div>
            </div>
          )}
          <Pagination page={data.page} pageCount={data.pageCount} label={`${data.total} results`} hrefFor={page => browseHref("/search", values, page)} />
        </>}
      </section>
    </section>
  );
}
