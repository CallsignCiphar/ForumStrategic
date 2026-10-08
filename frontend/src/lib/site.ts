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
