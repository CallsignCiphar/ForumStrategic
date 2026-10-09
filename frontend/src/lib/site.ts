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

export const articleHref = (slug: string) => `/articles/${slug}`;
export const topicHref = (topic: string, sub?: string) => (sub ? `/topics/${topic}/${sub}` : `/topics/${topic}`);
export const authorHref = (slug: string) => `/authors/${slug}`;

/**
 * PSF Research lives on its own host in production (NEXT_PUBLIC_RESEARCH_URL, e.g. https://research.forumstrategic.com).
 * Unset (local development without the host): it stays under /research on the main site.
 */
export const RESEARCH_ORIGIN = (process.env.NEXT_PUBLIC_RESEARCH_URL || "").replace(/\/+$/, "");
const rTail = (p: string) => (p === "/" ? "" : p);
/** A research page, linked from the main site. */
export const researchHref = (p = "/") => (RESEARCH_ORIGIN ? RESEARCH_ORIGIN + (p === "/" ? "/" : p) : "/research" + rTail(p));
/** A link between research pages (root-relative on the research host). */
export const rPath = (p = "/") => (RESEARCH_ORIGIN ? p : "/research" + rTail(p) || "/research");
/** Absolute research URL (canonical links, citations, structured data). `base` is the main site origin. */
export const researchAbs = (base: string, p = "/") => (RESEARCH_ORIGIN ? RESEARCH_ORIGIN + p : base.replace(/\/+$/, "") + "/research" + rTail(p));
export const researchUrl = (p = "/") => researchAbs(siteUrl("/"), p);

/**
 * Sections still backed by fictional preview content (docs/STATUS.md B1–B13): research papers, trackers,
 * OSINT, knowledge base, editorial board, design concepts, app preview. OFF unless explicitly enabled, so a
 * production build never shows them. Local development sets NEXT_PUBLIC_SHOW_PREVIEW=true.
 */
export const SHOW_PREVIEW = process.env.NEXT_PUBLIC_SHOW_PREVIEW === "true";

/**
 * A main-site link that also works from research.forumstrategic.com: absolute when a separate research host
 * exists (so the browser never prefetches main-site pages from the research host), relative otherwise.
 * Same-origin absolute links still navigate client-side on www.
 */
export const siteHref = (path: string) => (RESEARCH_ORIGIN && path.startsWith("/") ? siteUrl(path) : path);
