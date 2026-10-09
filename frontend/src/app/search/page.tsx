import type { Metadata } from "next";
import Link from "next/link";
import { SearchIcon } from "@/components/Icons";
import { EmptyState, PageHero, Pagination, RiverItem } from "@/components/PageParts";
import { api } from "@/lib/api";
import { pageParam, str } from "@/lib/params";

export const metadata: Metadata = {
  title: "Search",
  description: "Search Pakistan Strategic Forum reporting, explainers and analysis.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/search" },
};

const FORMATS = ["News", "Analysis", "Explainer", "Report", "Profile"];
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function highlighter(terms: string[]) {
  if (!terms.length) return undefined;
  const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return (s: string) => s.split(re).map((part, i) => (i % 2 === 1 ? <mark key={i}>{part}</mark> : part));
}

export default async function SearchPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = str(sp.q) ?? "";
  const topic = str(sp.topic);
  const format = str(sp.format);
  const sort = str(sp.sort) === "newest" ? "newest" : "relevance";
  const page = pageParam(sp.page);
  const [topics, data] = await Promise.all([
    api.topics(),
    api.searchFull({ q, ...(topic ? { topic } : {}), ...(format ? { format } : {}), sort, page }),
  ]);
  const hrefFor = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (topic) params.set("topic", topic);
    if (format) params.set("format", format);
    if (sort !== "relevance") params.set("sort", sort);
    if (p > 1) params.set("page", String(p));
    return `/search?${params}`;
  };
  const hl = highlighter(data.terms);

  return (
    <>
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "Search", href: "/search" }]} eyebrow="Search" title="Search our" accent="coverage">
        <form className="search-page-form" action="/search" method="get" role="search">
          <label htmlFor="q" className="sr-only">Search articles</label>
          <div className="search-page-field">
            <SearchIcon size={22} />
            <input id="q" name="q" type="search" defaultValue={q} placeholder="Try “Pakistan Navy”, “JF-17” or “Afghanistan”" autoComplete="off" />
            <button className="btn btn-gold" type="submit">Search</button>
          </div>
          <div className="search-filters">
            <label>
              <span>Section</span>
              <select name="topic" defaultValue={topic ?? ""}>
                <option value="">All sections</option>
                {topics.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
              </select>
            </label>
            <label>
              <span>Format</span>
              <select name="format" defaultValue={format ?? ""}>
                <option value="">All formats</option>
                {FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </label>
            <label>
              <span>Sort by</span>
              <select name="sort" defaultValue={sort}>
                <option value="relevance">Relevance</option>
                <option value="newest">Newest</option>
              </select>
            </label>
            {(topic || format || sort !== "relevance") && <Link className="search-reset" href={q ? `/search?q=${encodeURIComponent(q)}` : "/search"}>Clear filters</Link>}
          </div>
        </form>
      </PageHero>
      <div className="container page-body">
        <p className="result-count" aria-live="polite">
          {q ? <>{data.total} {data.total === 1 ? "result" : "results"} for <strong>“{q}”</strong></> : <>Showing all {data.total} articles</>}
        </p>
        {data.total === 0 ? (
          <EmptyState title="No articles found">
            <p>Try a broader term, such as a service (Navy, Air Force), a region (Afghanistan, South Asia) or a platform (JF-17, Babur).</p>
          </EmptyState>
        ) : (
          <>
            <ol className="river" role="list">{data.items.map((a, i) => <RiverItem key={a.slug} article={a} highlight={hl} priority={i === 0} />)}</ol>
            <Pagination page={data.page} pageCount={data.pageCount} hrefFor={hrefFor} />
          </>
        )}
      </div>
    </>
  );
}
