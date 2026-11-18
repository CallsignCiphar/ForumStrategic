import {notFound} from "next/navigation";
import {api} from "@/lib/api";
import {listingCanonicalPath, listingMetadata} from "@/lib/listing-metadata";
import {loadBrowse, hasBrowseFilters, type BrowseParams} from "@/lib/public-browse";
import {breadcrumbSchema, browseCollectionSchema, graph} from "@/lib/schema";
import {CMSPageHero as PageHero} from "@/components/CMSPageHero";
import {JsonLd} from "@/components/JsonLd";
import {ReportDiscovery, SourceReportCard} from "@/components/discovery/ReportDiscovery";
import {TopicChips} from "@/components/discovery/TopicCollection";

type Props = {params: Promise<{category: string[]}>; searchParams: Promise<BrowseParams>};
const hub = "/reports";
export const revalidate = 600;

async function resolve(params: Props["params"]) {
  const parts = (await params).category;
  if (parts.length > 2) notFound();
  return api.taxonomyResolve(hub + "/category/" + parts.join("/"));
}

export async function generateMetadata({params, searchParams}: Props) {
  const {category} = await resolve(params);
  if (!category) return {};
  return listingMetadata(category.path, await searchParams, {
    title: category.seoTitle || category.name, description: category.seoDescription || category.description,
    alternates: {canonical: category.path},
  }, {kind: "report", category: category.path.split("/category/")[1]});
}

export default async function ReportCategory({params, searchParams}: Props) {
  const {state, category} = await resolve(params);
  if (state !== "available" || !category) notFound();
  const query = await searchParams;
  const slug = category.path.split("/category/")[1];
  const locked = {kind: "report", category: slug};
  const [taxonomy, topics, catalogue] = await Promise.all([api.taxonomy(), api.topics(), loadBrowse(query, locked)]);
  const categories = taxonomy.reportCategories;
  const parent = categories.find(item => item.id === category.parentId);
  const key = "report_category_featured:" + slug;
  const featured = !catalogue.error && !hasBrowseFilters(catalogue.values, locked) && catalogue.data.page === 1
    ? (await api.featured([key]).catch(() => null))?.slots[key]?.[0] : null;
  const crumbs = [
    {name: "Home", href: "/"}, {name: "Reports", href: hub},
    ...parent ? [{name: parent.name, href: parent.path}] : [], {name: category.name, href: category.path},
  ];
  const relatedCategories = categories.filter(item => item.parentId === category.parentId || item.parentId === category.id);
  return <>
    <PageHero compact art={30 + category.name.length} crumbs={crumbs} eyebrow="Report category" title={category.name}
      lede={category.description} backgroundImage={category.hero || undefined}>
      <TopicChips label="Report categories" items={relatedCategories.map(item => ({
        name: item.name, href: item.path, selected: item.id === category.id,
      }))} />
    </PageHero>
    {featured && <section className="container-site mt-8" aria-label="Featured report">
      <SourceReportCard article={featured} variant="feature" category={category.name} />
    </section>}
    <section className="container-site mt-12" aria-labelledby="category-reports">
      <h2 id="category-reports" className="discovery-heading mb-5">All {category.name}</h2>
      <ReportDiscovery path={category.path} catalogue={catalogue} topics={topics} categories={categories} locked={locked} />
    </section>
    <JsonLd data={graph(browseCollectionSchema(category.name, category.description,
      listingCanonicalPath(category.path, query, locked), catalogue.data.items), breadcrumbSchema(crumbs))} />
  </>;
}
