import type { ArticleSummary, HomeFeed } from "@psf/contracts";
import { articleHref, site, siteUrl } from "./site";

const ORG_ID = siteUrl("/#organization");
const SITE_ID = siteUrl("/#website");

export function organizationSchema() {
  return {
    "@type": "NewsMediaOrganization",
    "@id": ORG_ID,
    name: site.name,
    alternateName: [site.shortName, site.legacyName],
    url: siteUrl("/"),
    description: site.description,
    logo: { "@type": "ImageObject", url: siteUrl(site.logo), width: 512, height: 512 },
    knowsAbout: ["Defence", "National security", "Geopolitics", "Pakistan", "Pakistan Navy", "Pakistan Air Force", "Pakistan Army", "Military history", "Strategic deterrence", "South Asia"],
    areaServed: "PK",
    publishingPrinciples: siteUrl("/editorial-policy"),
    correctionsPolicy: siteUrl("/corrections"),
    // sameAs is intentionally omitted until social accounts are verified.
  };
}

export function websiteSchema() {
  return {
    "@type": "WebSite",
    "@id": SITE_ID,
    name: site.name,
    alternateName: site.shortName,
    url: siteUrl("/"),
    inLanguage: "en-GB",
    publisher: { "@id": ORG_ID },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: siteUrl("/search?q={search_term_string}") },
      "query-input": "required name=search_term_string",
    },
  };
}

function articleRef(a: ArticleSummary) {
  return {
    "@type": a.format === "News" ? "NewsArticle" : "Article",
    headline: a.title.slice(0, 110),
    url: siteUrl(articleHref(a.slug)),
    datePublished: a.publishedAt,
    dateModified: a.modifiedAt,
    author: { "@type": a.author.kind === "desk" ? "Organization" : "Person", name: a.author.name },
    ...(a.image ? { image: a.image.url } : {}),
    articleSection: a.topic.name,
    publisher: { "@id": ORG_ID },
  };
}

/** Homepage: a CollectionPage whose main entity is the curated list of stories. */
export function homeSchema(feed: HomeFeed) {
  const stories = [feed.lead, ...feed.secondary, ...feed.latest, feed.inDepth];
  return {
    "@type": "CollectionPage",
    "@id": siteUrl("/#home"),
    url: siteUrl("/"),
    name: `${site.name} — ${site.descriptor}`,
    description: site.description,
    isPartOf: { "@id": SITE_ID },
    about: { "@id": ORG_ID },
    inLanguage: "en-GB",
    mainEntity: {
      "@type": "ItemList",
      itemListOrder: "https://schema.org/ItemListUnordered",
      numberOfItems: stories.length,
      itemListElement: stories.map((a, i) => ({ "@type": "ListItem", position: i + 1, item: articleRef(a) })),
    },
  };
}

export function graph(...nodes: object[]) {
  return { "@context": "https://schema.org", "@graph": nodes };
}

export function breadcrumbSchema(items: { name: string; href: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: siteUrl(it.href) })),
  };
}

export function articleSchema(a: ArticleSummary & { wordCount: number }) {
  const url = siteUrl(articleHref(a.slug));
  const type = a.format === "News" ? "NewsArticle" : a.format === "Analysis" || a.format === "Opinion" ? "AnalysisNewsArticle" : a.format === "Report" ? "ReportageNewsArticle" : "Article";
  return {
    "@type": type,
    "@id": `${url}#article`,
    headline: a.title.slice(0, 110),
    description: a.summary,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    datePublished: a.publishedAt,
    dateModified: a.modifiedAt,
    inLanguage: "en-GB",
    isAccessibleForFree: true,
    articleSection: a.topic.subtopic ? [a.topic.name, a.topic.subtopic.name] : a.topic.name,
    keywords: [a.topic.name, a.topic.subtopic?.name, ...a.tags].filter(Boolean).join(", "),
    wordCount: a.wordCount,
    ...(a.image ? { image: [{ "@type": "ImageObject", url: a.image.url, width: a.image.width, height: a.image.height }] } : {}),
    author: [{ "@type": a.author.kind === "desk" ? "Organization" : "Person", name: a.author.name, url: siteUrl(`/authors/${a.author.slug}`) }],
    publisher: { "@id": ORG_ID },
    isPartOf: { "@id": SITE_ID },
    archivedAt: a.provenance.archiveUrl,
  };
}

export function collectionSchema(name: string, description: string, href: string, items: ArticleSummary[]) {
  return {
    "@type": "CollectionPage",
    "@id": siteUrl(href) + "#collection",
    url: siteUrl(href),
    name,
    description,
    isPartOf: { "@id": SITE_ID },
    inLanguage: "en-GB",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.map((a, i) => ({ "@type": "ListItem", position: i + 1, url: siteUrl(articleHref(a.slug)), name: a.title })),
    },
  };
}

export function personSchema(name: string, href: string, kind: "person" | "desk") {
  return {
    "@type": kind === "desk" ? "Organization" : "Person",
    "@id": siteUrl(href) + "#author",
    name,
    url: siteUrl(href),
    ...(kind === "person" ? { worksFor: { "@id": ORG_ID } } : { parentOrganization: { "@id": ORG_ID } }),
  };
}
