import {publicArchiveSlug} from '../../../shared/archive-permalinks';

export const site = {
  name: "Pakistan Strategic Forum",
  shortName: "PSF",
  legacyName: "PakStrategic",
  // Proposed descriptor from the brief; owner confirmation pending.
  descriptor: "Defence, geopolitics and national security",
  description:
    "Pakistan Strategic Forum is a Pakistan-focused publication of reporting, explainers and analysis on defence, national security, geopolitics, economics and military history.",
  locale: "en_GB",
  logo: "/brand/psf-emblem-512.png",
};

export function siteUrl(path = "/"): string {
  const origin = (process.env.SITE_URL || "http://localhost:3001").replace(/\/+$/, "");
  return origin + (path.startsWith("/") ? path : `/${path}`);
}

/** Indexing stays off until the owner confirms the production domain. */
export function indexingAllowed(): boolean {
  return process.env.ALLOW_INDEXING === "true";
}

export const articleHref = (slug: string) => `/articles/${publicArchiveSlug(slug)}`;
export const topicHref = (topic: string, sub?: string) => (sub ? `/topics/${topic}/${sub}` : `/topics/${topic}`);
export const authorHref = (slug: string) => `/authors/${slug}`;

/** Legacy host retained only for permanent redirects; public research now lives under /research. */
export const RESEARCH_ORIGIN = (process.env.NEXT_PUBLIC_RESEARCH_URL || "").replace(/\/+$/, "");
const rTail = (p: string) => p === "/" ? "" : p;
export const researchHref = (p = "/") => "/research" + rTail(p);
export const rPath = researchHref;
export const researchAbs = (base: string, p = "/") => base.replace(/\/+$/, "") + researchHref(p);
export const researchUrl = (p = "/") => siteUrl(researchHref(p));

/**
 * A main-site link that also works from research.forumstrategic.com: absolute when a separate research host
 * exists (so the browser never prefetches main-site pages from the research host), relative otherwise.
 * Same-origin absolute links still navigate client-side on www.
 */
export const siteHref = (path: string) => (RESEARCH_ORIGIN && path.startsWith("/") ? siteUrl(path) : path);

export const contentHref=(a:{slug:string;publicationKind?:string;href?:string})=>a.href||(a.publicationKind==="research"?'/research/'+a.slug:a.publicationKind==="report"?'/reports/'+a.slug:articleHref(a.slug));
