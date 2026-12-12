import Link from "next/link";
import type {ArticleSummary, TaxonomyCategory, Topic} from "@psf/contracts";
import {Download, FileText} from "lucide-react";
import {PublicationDownload} from "@/components/PublicationDownload";
import {ReportCover} from "@/components/ReportCover";
import {Pagination} from "@/components/PageParts";
import {Cover, Pill} from "@/components/ui";
import {contentHref} from "@/lib/site";
import {formatShortDate} from "@/lib/format";
import {browseHref, hasBrowseFilters, type loadBrowse} from "@/lib/public-browse";
import {DiscoveryFilters} from "./DiscoveryFilters";
import {multiSelect, tagSelect} from "./choices";

export function SourceReportCard({article, variant = "list", category}: {
  article: ArticleSummary; variant?: "hero" | "feature" | "list"; category?: string;
}) {
  const file = article.publicationDownload;
  const href = contentHref(article);
  const coverImage = article.publicationCover || article.image;
  const label = category || article.sectionCategory?.name || article.publicationLabel || article.format;
  const cover = (
    <Link href={href} tabIndex={-1} aria-hidden className={`relative overflow-hidden shrink-0 bg-brand-900 text-white ${variant === "hero" ? "w-28 aspect-[3/4] rounded-2xl" :
      variant === "feature" ? "block min-h-[220px] md:col-span-5" : "block w-full sm:w-40 aspect-video sm:aspect-[3/4] rounded-2xl"}`}>
      {coverImage ? <ReportCover cover={coverImage} title={article.title} number={article.reportNumber}
        year={new Date(article.publishedAt).getUTCFullYear()} decorative priority={variant !== "list"} /> :
        <Cover seed={article.title.length} kind={variant === "feature" ? "radar" : "grid"} dark className="absolute inset-0" />}
    </Link>
  );
  const date = <time dateTime={article.publishedAt}>{formatShortDate(article.publishedAt)}</time>;
  const pages = file?.pageCount && <span className="inline-flex items-center gap-1.5"><FileText className="size-3.5" aria-hidden />{file.pageCount} {file.pageCount === 1 ? "page" : "pages"}</span>;
  const actions = <div className={variant === "hero" ? "mt-4 grid grid-cols-2 gap-2 discovery-report-hero-actions" :
    variant === "feature" ? "mt-6 flex flex-wrap items-center gap-2" : "mt-auto pt-4 flex flex-wrap items-center gap-2"}>
    <Link href={href} aria-label={`Read ${variant === "list" ? "" : "featured report: "}${article.title}`}
      className={`min-h-10 px-4 rounded-full bg-brand-800 text-white text-sm font-semibold inline-flex items-center justify-center hover:bg-brand-700 ${variant === "hero" && file?.mime !== "application/pdf" ? "col-span-2" : ""}`}>Read</Link>
    {file?.mime === "application/pdf" && <PublicationDownload path={href} url={file.url}
      className="min-h-10 px-4 rounded-full ring-1 ring-line-strong text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-brand-50">
      <Download className="size-4 shrink-0" aria-hidden />{variant === "list" ? "PDF" : "Download PDF"}
    </PublicationDownload>}
    {variant === "list" && pages && <span className="text-[13px] text-ink-500 ml-1">{pages}</span>}
  </div>;
  const labelBlock = <><Pill tone="mint">{variant === "hero" ? "Featured · " : variant === "feature" ? "Featured " : ""}{label}</Pill>
    {article.retraction && <Pill tone="danger" className="ml-1">Retracted</Pill>}</>;
  if (variant === "hero") return <article className="rounded-3xl bg-white text-ink-900 p-4 shadow-pop">
    <div className="flex gap-4">{cover}<div className="min-w-0">
      {labelBlock}
      <h2 className="mt-2 font-serif text-xl leading-snug font-semibold"><Link href={href} className="hover:text-brand-700">{article.title}</Link></h2>
      <div className="mt-1 text-[13px] text-ink-500 flex items-center gap-1.5 flex-wrap">{pages}{pages && <span aria-hidden> · </span>}{date}</div>
    </div></div>
    {actions}
  </article>;
  if (variant === "feature") return <article className="card overflow-hidden grid md:grid-cols-12">
    {cover}
    <div className="min-w-0 md:col-span-7 p-6 sm:p-8 flex flex-col">
      <div>{labelBlock}</div>
      <h2 className="mt-3 font-serif text-[26px] sm:text-[30px] leading-tight font-semibold"><Link href={href} className="hover:text-brand-700">{article.title}</Link></h2>
      <p className="mt-2 text-ink-600">{article.summary}</p>
      <div className="mt-3 text-[13px] text-ink-500 flex items-center gap-1.5 flex-wrap">{pages}{pages && <span aria-hidden> · </span>}{date}</div>
      {actions}
    </div>
  </article>;
  return <article className="card card-hover p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:gap-6">
    {cover}
    <div className="min-w-0 flex-1 flex flex-col">
      <div className="flex items-center gap-2 flex-wrap">{labelBlock}<span className="text-[13px] text-ink-500">{date}</span></div>
      <h3 className="mt-2 font-serif text-xl sm:text-2xl leading-snug font-semibold"><Link href={href} className="hover:text-brand-700">{article.title}</Link></h3>
      <p className="mt-1.5 text-ink-600 leading-relaxed">{article.summary}</p>
      {actions}
    </div>
  </article>;
}

export function ReportDiscovery({path, catalogue, topics, categories, locked}: {
  path: string; catalogue: Awaited<ReturnType<typeof loadBrowse>>;
  locked: Record<string, string>; topics: Topic[]; categories: TaxonomyCategory[];
}) {
  const {data, values, error} = catalogue;
  const active = hasBrowseFilters(values, locked);
  const reports = data.items.flatMap(item => item.kind === "report" ? [item.article] : []);
  const selects = [
    ...locked.category ? [] : [multiSelect("category", "Category", categories.map(category => ({
      value: category.path.split("/category/")[1], label: category.name,
    })), values)],
    multiSelect("topic", "Topic", topics.map(topic => ({value: topic.slug, label: topic.name})), values),
    multiSelect("year", "Year", data.facets.years.map(year => ({value: String(year), label: String(year)})), values),
    multiSelect("country", "Country", data.facets.countries.map(country => ({value: country.code, label: country.name})), values, {searchable: true}),
    ...tagSelect(values),
  ];
  return <div id="browse-results" className="public-browse" tabIndex={-1}>
    {error && <p className="browse-error mb-4" role="alert">{error} Change the filters below, or <Link href={path}>clear them</Link>.</p>}
    <DiscoveryFilters search={{placeholder: "Search reports", maxLength: 120}} selects={selects}
      sorts={[{label: "Latest", params: {}}, {label: "Oldest", params: {sort: "oldest"}}, {label: "Most downloaded", params: {sort: "most-downloaded"}}]}
      count={error ? undefined : data.total} noun="reports" />
    {!error && (reports.length > 0 ? <>
      <ul role="list" className="mt-6 card-grid report-discovery-results">{reports.map(article =>
        <li key={article.slug}><SourceReportCard article={article} /></li>)}</ul>
      <Pagination page={data.page} pageCount={data.pageCount} label={`Showing ${reports.length} reports`} hrefFor={page => browseHref(path, values, page)} />
    </> : <div className="mt-6 card p-10 text-center">
      <h3 className="font-semibold text-lg">{active ? "No reports match" : "Reports will appear here"}</h3>
      <p className="text-ink-500 mt-1">{active ? "Clear a filter to see more." : "Browse PSF’s topics for the latest published coverage."}</p>
      <Link className="btn btn-outline mt-4" href={active ? path + "#browse-results" : "/topics"}>{active ? "Clear filters" : "Browse topics"}</Link>
    </div>)}
  </div>;
}
