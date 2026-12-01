import type {Topic} from "@psf/contracts";
import {headers} from "next/headers";
import Link from "next/link";
import {Globe} from "lucide-react";
import {Suspense} from "react";
import {api} from "@/lib/api";
import {loadBrowse, browseHref, hasBrowseFilters, type BrowseParams} from "@/lib/public-browse";
import {browseValues} from "@/lib/browse-params";
import {publicPlatformConfig} from "@/lib/platform-config";
import {topicHref} from "@/lib/site";
import {listingCanonicalPath} from "@/lib/listing-metadata";
import {breadcrumbSchema, browseCollectionSchema, graph} from "@/lib/schema";
import {PublicAd} from "./PublicAd";
import {JsonLd} from "./JsonLd";
import {type Crumb} from "./PageParts";
import {TOPIC_ICONS} from "./ui";
import {StaticImage} from "./StaticImage";
import {CMSPageHero as PageHero} from "./CMSPageHero";
import {DiscoveryFilters} from "./discovery/DiscoveryFilters";
import {dateChoices, publicationChoices} from "./discovery/choices";
import {LayoutSwitch, TopicChips, TopicFeature, TopicRanked, TopicResults} from "./discovery/TopicCollection";

export async function TopicView({topic, subSlug, query}: {topic: Topic; subSlug?: string; query: BrowseParams}) {
  const sub = topic.subtopics.find(item => item.slug === subSlug);
  const name = sub?.name || topic.name;
  const href = topicHref(topic.slug, sub?.slug);
  const locked = {topic: topic.slug, ...sub && {subtopic: sub.slug}};
  const scope = {topic: topic.slug, subtopic: sub?.slug};
  const view = query.view === "list" ? "list" : "grid";
  const values = browseValues(query, locked);
  const active = hasBrowseFilters(values, locked);
  const featuredKey = sub ? "subtopic_featured:" + topic.slug + "/" + sub.slug : "topic_featured:" + topic.slug;
  const loadFeatured = () => api.featured([featuredKey]).catch(() => null);
  const latestQuery = query.sort === "most-read" ? {...query, sort: undefined} : query;
  const [latest, config, firstPageFeature] = await Promise.all([
    loadBrowse(latestQuery, locked),
    headers().then(publicPlatformConfig),
    !active && (!values.page || values.page === "1") ? loadFeatured() : undefined,
  ]);
  const catalogue = {...latest, values};
  if (query.sort === "most-read" && !latest.error) {
    const ranked = await api.searchFull({...catalogue.values, pageSize: 12}).catch(() => null);
    if (ranked) catalogue.data = ranked;
    else catalogue.error = "Readership ranking is temporarily unavailable.";
  }
  const research = config.modules?.research.enabled === true;
  const {data, error, errorField} = catalogue;
  const canFeature = !error && !active && data.page === 1;
  const firstPublication = data.items.find(item => item.kind !== "newsroom");
  const featured = canFeature ? (firstPageFeature === undefined ? await loadFeatured() : firstPageFeature)?.slots[featuredKey]?.[0] ||
    firstPublication?.article : null;
  const crumbs: Crumb[] = [
    {name: "Home", href: "/"}, {name: "Topics", href: "/topics"},
    {name: topic.name, href: topicHref(topic.slug)}, ...sub ? [{name, href}] : [],
  ];
  const subtopics = topic.subtopics.filter(item => item.active !== false);
  const choices = [
    ...sub ? [] : [{name: "subtopic", label: "Subtopic", options: subtopics.map(item => ({value: item.slug, label: item.name}))}],
    {...publicationChoices, options: publicationChoices.options.filter(item => research || item.value !== "research")},
    {name: "type", label: "Label", options: data.facets.types.map(label => ({value: label, label}))},
    dateChoices,
    {name: "country", label: "Country", options: data.facets.countries.map(country => ({value: country.code, label: country.name}))},
  ];
  const kinds: Record<string, keyof typeof TOPIC_ICONS> = {defence: "shield", geopolitics: "globe", "national-affairs": "landmark", history: "book-open"};
  const Icon = TOPIC_ICONS[kinds[topic.slug]] || Globe;
  const viewValues = {...values, ...view === "list" && {view}};
  return <>
    <PageHero art={90 + Math.max(1, topic.subtopics.length)} backgroundImage={sub?.hero || topic.hero || undefined} crumbs={crumbs}
      eyebrow={<span className="inline-flex items-center gap-2">{topic.icon ?
        <StaticImage src={topic.icon.url} alt="" width={16} height={16} className="size-4 object-contain" /> :
        <Icon className="size-4" aria-hidden />}{sub ? topic.name : "Topic"}</span>}
      title={name} lede={sub?.description || topic.description}>
      <TopicChips label={topic.name + " sections"} items={[
        ...sub ? [{name: "All " + topic.name, href: topicHref(topic.slug), selected: false}] : [],
        ...subtopics.map(item => ({name: item.name, href: topicHref(topic.slug, item.slug), selected: item.slug === sub?.slug})),
      ]} />
    </PageHero>
    {featured && <TopicFeature article={featured} />}
    <div className="container-site mt-12 sm:mt-16">
      <PublicAd key={href} slotKey="topic_banner" topic={topic.slug} subtopic={sub?.slug} />
      <div className="grid lg:grid-cols-12 gap-8">
        <section id="browse-results" tabIndex={-1} aria-labelledby="browse-heading" className="public-browse min-w-0 lg:col-span-8 xl:col-span-9">
          <h2 id="browse-heading" className="discovery-heading mb-5">Latest in {name}</h2>
          {error && <p role="alert" className="browse-error mb-4">{error} Change the filters below, or <Link href={href + "#browse-results"}>clear them</Link>.</p>}
          <div className="flex flex-wrap md:flex-nowrap items-start gap-3">
            <div className="w-full md:flex-1 min-w-0">
              <DiscoveryFilters path={href} values={values} error={error} errorField={errorField} locked={locked} topics={[topic]} facets={data.facets}
                researchVisible={research} choices={choices} searchLabel={`Search ${name}`}
                sort={{name: "sort", label: "Sort", options: [{value: "latest", label: "Latest"}, {value: "most-read", label: "Most read, all time"}]}}
                preserveView={view === "list" ? view : undefined}
                count={<><strong>{data.total}</strong> {data.total === 1 ? "publication" : "publications"}</>} />
            </div>
            <LayoutSwitch view={view} listHref={browseHref(href, {...values, view: "list"}, data.page)} gridHref={browseHref(href, values, data.page)} />
          </div>
          {!error && (data.items.length > 0 ? <TopicResults items={data.items} page={data.page} pageCount={data.pageCount} total={data.total}
            view={view} featuredImage={featured?.image?.url} hrefFor={page => browseHref(href, viewValues, page)} /> : <div className="mt-6 card p-10 text-center">
              <h3 className="font-semibold text-lg">{active ? "Nothing matches these filters" : "Publications will appear here"}</h3>
              <p className="mt-1 text-ink-500">{active ? "Clear a filter to see more." : "Explore reporting and analysis across PSF’s topics."}</p>
              <Link className="btn btn-outline mt-4" href={active ? browseHref(href, {}, 1) : "/topics"}>{active ? "Clear filters" : "Browse topics"}</Link>
            </div>)}
        </section>
        <aside className="min-w-0 lg:col-span-4 xl:col-span-3 space-y-6" aria-label={name + " sidebar"}>
          <Suspense fallback={null}><TopicRanked scope={scope} title={"Most read in " + name} /></Suspense>
        </aside>
      </div>
    </div>
    <JsonLd data={graph(browseCollectionSchema(sub ? sub.name + " — " + topic.name : topic.name,
      sub?.description ?? topic.description, listingCanonicalPath(href, query, locked), data.items), breadcrumbSchema(crumbs))} />
  </>;
}
