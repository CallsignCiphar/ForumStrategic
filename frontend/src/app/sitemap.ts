import type { MetadataRoute } from "next";
import { allSummaries } from "@/lib/llms";
import { api } from "@/lib/api";
import { articleHref, authorHref, siteUrl, topicHref } from "@/lib/site";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [items, topics] = await Promise.all([allSummaries().catch(() => []), api.topics().catch(() => [])]);
  const newest = items[0]?.modifiedAt;
  const entries: MetadataRoute.Sitemap = [
    { url: siteUrl("/"), lastModified: newest, changeFrequency: "daily", priority: 1 },
    { url: siteUrl("/latest"), lastModified: newest, changeFrequency: "daily", priority: 0.8 },
    { url: siteUrl("/topics"), changeFrequency: "weekly", priority: 0.7 },
    { url: siteUrl("/atlas"), changeFrequency: "weekly", priority: 0.7 },
    { url: siteUrl("/about"), changeFrequency: "monthly", priority: 0.5 },
  ];
  for (const t of topics) {
    entries.push({ url: siteUrl(topicHref(t.slug)), changeFrequency: "weekly", priority: 0.8 });
    for (const s of t.subtopics) entries.push({ url: siteUrl(topicHref(t.slug, s.slug)), changeFrequency: "weekly", priority: 0.6 });
  }
  for (const slug of new Set(items.map((a) => a.author.slug))) entries.push({ url: siteUrl(authorHref(slug)), changeFrequency: "monthly", priority: 0.4 });
  // Only articles whose full text has been restored are indexable pages.
  for (const a of items.filter((x) => x.status === "full")) {
    entries.push({
      url: siteUrl(articleHref(a.slug)),
      lastModified: a.modifiedAt,
      changeFrequency: "yearly",
      priority: 0.7,
      ...(a.image ? { images: [a.image.url] } : {}),
    });
  }
  return entries;
}
