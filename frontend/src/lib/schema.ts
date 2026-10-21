import type { PublicAuthorProfile, PublicBrowseItem, ArticleDetail, ArticleSummary, HomeFeed } from "@psf/contracts";
import { contentHref, site, siteUrl } from "./site";
import {publicationDescription} from '../../../shared/publication-seo';

const ORG_ID = siteUrl("/#organization");
const SITE_ID = siteUrl("/#website");

export function organizationSchema(general?:{siteName:string;tagline:string},officialUrls:string[]=[],logo?:{url:string;width:number|null;height:number|null}|null) {
  return {
    "@type": "NewsMediaOrganization",
    "@id": ORG_ID,
    name: general?.siteName||site.name,
    alternateName: [site.shortName, site.legacyName],
    url: siteUrl("/"),
    description: general?.tagline??site.description,
    logo: { "@type": "ImageObject", url: logo?.url||siteUrl(site.logo), width: logo?.width||512, height: logo?.height||512 },
    knowsAbout: ["Defence", "National security", "Geopolitics", "Pakistan", "Pakistan Navy", "Pakistan Air Force", "Pakistan Army", "Military history", "Strategic deterrence", "South Asia"],
    areaServed: "PK",
    publishingPrinciples: siteUrl("/editorial-policy"),
    correctionsPolicy: siteUrl("/corrections"),
    ...(officialUrls.length?{sameAs:[...new Set(officialUrls)]}:{}),
  };
}

export function websiteSchema(general?:{siteName:string;tagline:string}) {
  return {
    "@type": "WebSite",
    "@id": SITE_ID,
    name: general?.siteName||site.name,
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
    headline: a.title,
    ...(a.retraction?{creativeWorkStatus:"Retracted"}:{}),
    url: siteUrl(contentHref(a)),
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
  const stories = [...new Map([feed.lead,...feed.secondary,...feed.latest,feed.inDepth].filter((a):a is ArticleSummary=>!!a).map(a=>[a.slug,a])).values()];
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

export function articleSchema(a: ArticleDetail, canonicalPath = contentHref(a)) {
  const url = siteUrl(canonicalPath);
  const type = a.publicationKind === "research" ? "ScholarlyArticle" : a.publicationKind === "report" ? "Report" : a.format === "News" ? "NewsArticle" : a.format === "Analysis" || a.format === "Opinion" ? "AnalysisNewsArticle" : a.format === "Report" ? "ReportageNewsArticle" : "Article";
  return {
    "@type": type,
    "@id": `${url}#article`,
    headline: a.title,
    ...(a.retraction?{creativeWorkStatus:"Retracted"}:{}),
    description: publicationDescription(a),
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
    author: a.publication?.authors.length ? a.publication.authors.map(author=>({"@type":"Person",name:author.name,...(author.profileSlug?{url:siteUrl('/authors/'+author.profileSlug)}:{}),...(author.institution?{affiliation:{'@type':'Organization',name:author.institution}}:{}),...(author.orcid?{sameAs:"https://orcid.org/"+author.orcid}:{})})) : [{ "@type": a.author.kind === "desk" ? "Organization" : "Person", name: a.author.name, url: siteUrl(`/authors/${a.author.slug}`) }],
    publisher: { "@id": ORG_ID },
    isPartOf: a.publicationKind==='research'?{'@type':'Periodical',name:'PSF Research',url:siteUrl('/research'),...(a.publication?.issn?{issn:a.publication.issn}:{})}:{"@id":SITE_ID},
    ...(a.publication?.doi?{identifier:{'@type':'PropertyValue',propertyID:'DOI',value:a.publication.doi,url:'https://doi.org/'+a.publication.doi}}:{}),
    ...(a.publication?.reportNumber?{reportNumber:a.publication.reportNumber}:{}),
    ...(a.publication?.licence?{license:a.publication.licence.url}:{}),
    ...(a.publication?.pages?{pagination:a.publication.pages}:{}),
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
      itemListElement: items.map((a, i) => ({ "@type": "ListItem", position: i + 1, url: siteUrl(contentHref(a)), name: a.title })),
    },
  };
}

export function personSchema(name: string, href: string, kind: "person" | "desk", profile?:PublicAuthorProfile) {
  return {
    "@type": kind === "desk" ? "Organization" : "Person",
    "@id": siteUrl(href) + "#author",
    name,
    url: siteUrl(href),
    ...(kind==='desk'?{parentOrganization:{'@id':ORG_ID}}:profile?.publicDetails?{...(profile.affiliation?{affiliation:{'@type':'Organization',name:profile.affiliation}}:{}),...(profile.bio?{description:profile.bio}:{}),...(profile.links.length?{sameAs:profile.links.map(l=>l.url)}:{}),...(profile.photo?{image:new URL(profile.photo.url,siteUrl('/')).href}:{})}:{}),
  };
}

export function browseCollectionSchema(name:string,description:string,href:string,items:PublicBrowseItem[]){
 return {...collectionSchema(name,description,href,[]),mainEntity:{"@type":"ItemList",numberOfItems:items.length,itemListElement:items.map((item,i)=>({"@type":"ListItem",position:i+1,url:siteUrl(item.kind==='newsroom'?'/newsroom/'+item.newsroom.slug:contentHref(item.article)),name:item.kind==='newsroom'?item.newsroom.headline:item.article.title}))}};
}
