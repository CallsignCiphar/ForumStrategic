import type {Metadata} from "next";
import Link from "next/link";
import {ArrowRight} from "lucide-react";
import {api} from "@/lib/api";
import {listingMetadata, listingCanonicalPath} from "@/lib/listing-metadata";
import {loadBrowse, hasBrowseFilters, type BrowseParams} from "@/lib/public-browse";
import {graph, browseCollectionSchema, breadcrumbSchema} from "@/lib/schema";
import {sitePage, pageMetadata} from "@/lib/page-content";
import {pageValues} from "@/lib/page-values";
import {JsonLd} from "@/components/JsonLd";
import {PublicAd} from "@/components/PublicAd";
import {CMSPageHero as PageHero} from "@/components/CMSPageHero";
import {ButtonLink, SectionHeader} from "@/components/ui";
import {ReportDiscovery, SourceReportCard} from "@/components/discovery/ReportDiscovery";

const locked = {kind: "report"};
const crumbs = [{name: "Home", href: "/"}, {name: "Reports", href: "/reports"}];
export const revalidate = 120;

export async function generateMetadata({searchParams}: {searchParams: Promise<BrowseParams>}): Promise<Metadata> {
  return listingMetadata("/reports", await searchParams, await pageMetadata("reports"), locked);
}

export default async function ReportsPage({searchParams}: {searchParams: Promise<BrowseParams>}) {
  const query = await searchParams;
  const [snapshot, catalogue, taxonomy, topics] = await Promise.all([
    sitePage("reports"), loadBrowse(query, locked), api.taxonomy(), api.topics(),
  ]);
  const v = pageValues(snapshot);
  const canFeature = !catalogue.error && !hasBrowseFilters(catalogue.values, locked) && catalogue.data.page === 1;
  const [featuredFeed, categories] = await Promise.all([
    canFeature ? api.featured(["reports_hub_featured"]).catch(() => null) : null,
    Promise.all(taxonomy.reportCategories.map(async category => ({
      ...category, count: await api.taxonomyResolve(category.path).then(result => result.publishedCount).catch(() => undefined),
    }))),
  ]);
  const featured = featuredFeed?.slots.reports_hub_featured?.[0];
  return <>
    <PageHero art={21} crumbs={crumbs} title={v.text("title")} accent={v.text("accent")}
      eyebrow={v.text("eyebrow") || "In depth"} lede={v.text("lede")}
      illustration={featured && <SourceReportCard article={featured} variant="hero" />} />
    <PublicAd slotKey="reports_banner" />
    {categories.length > 0 && <section className="container-site mt-12 sm:mt-16" aria-labelledby="report-categories">
      <SectionHeader headingId="report-categories" eyebrow="Browse" title="Categories" />
      <nav className="flex sm:grid sm:grid-cols-3 lg:grid-cols-6 gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 snap-x py-1" aria-label="Report categories">
        {categories.map(category => <Link key={category.id} href={category.path} className="group snap-start shrink-0 w-[62%] sm:w-auto card card-hover p-5 flex flex-col">
          {category.count !== undefined && <span className="font-serif text-3xl font-semibold text-brand-500 tabular-nums">{String(category.count).padStart(2, "0")}</span>}
          <span className="mt-3 font-semibold text-ink-900 group-hover:text-brand-700">{category.name}</span>
          {category.description && <span className="mt-1 text-[13px] text-ink-500 leading-snug">{category.description}</span>}
          <ArrowRight className="mt-4 size-4 text-brand-700 transition group-hover:translate-x-0.5" aria-hidden />
        </Link>)}
      </nav>
    </section>}
    <section className="container-site mt-12 sm:mt-16" aria-labelledby="latest-reports">
      <SectionHeader headingId="latest-reports" eyebrow="Library" title="Latest reports" />
      <ReportDiscovery path="/reports" catalogue={catalogue} locked={locked} topics={topics} categories={taxonomy.reportCategories} />
    </section>
    <section className="container-site mt-14">
      <div className="rounded-3xl bg-mint-100 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div><h2 className="font-serif text-2xl font-semibold">Ran an event or briefing worth recording?</h2>
          <p className="mt-1 text-ink-600">Approved writers can submit reports from their portal.</p></div>
        <ButtonLink href="/write-for-psf" className="rounded-full shrink-0">Publish with us<ArrowRight className="size-4" aria-hidden /></ButtonLink>
      </div>
    </section>
    {!catalogue.error && <JsonLd data={graph(
      browseCollectionSchema("Reports", "In-depth reports published by Pakistan Strategic Forum.",
        listingCanonicalPath("/reports", query, locked), catalogue.data.items), breadcrumbSchema(crumbs),
    )} />}
  </>;
}
