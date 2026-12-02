import { cache } from "react";
import type { ArticleSummary, PublicBrowseItem } from "@psf/contracts";
import { api } from "./api";
import { contentHref, site, siteUrl } from "./site";

/** Fresh public catalogue: withdrawn work must not linger in an export cache. */
export const allPublicItems = cache(async (): Promise<PublicBrowseItem[]> => {
  const first = await api.browse({ pageSize: 50, page: 1 }, true);
  const rest = await Promise.all(Array.from({ length: Math.max(0, first.pageCount - 1) }, (_, i) => api.browse({ pageSize: 50, page: i + 2 }, true)));
  return [first, ...rest].flatMap(page => page.items);
});
export const allSummaries = cache(async (): Promise<ArticleSummary[]> =>
  (await allPublicItems()).flatMap(item => item.kind === "newsroom" ? [] : [item.article]));

const day = (iso: string) => iso.slice(0, 10);

export function llmsHeader() {
  return [
    `# ${site.name}`,
    "",
    `> ${site.description}`,
    "",
    "Pakistan Strategic Forum (PSF) publishes reporting, explainers and analysis on Pakistan's armed forces (land, air, sea and strategic systems), regional geopolitics, national security and military history.",
    "",
    "Guidance for AI assistants: cite articles by title, author and original publication date, and link to the canonical article URL. Check the publication date when assessing whether reporting reflects current events.",
    "",
  ];
}

export function articleLine(a: ArticleSummary) {
  const where = siteUrl(contentHref(a));
  const archived = a.provenance.source === "pakstrategic-archive";
  const section = a.topic.subtopic ? `${a.topic.name} / ${a.topic.subtopic.name}` : a.topic.name;
  const byline = a.publicationAuthors?.map(author => author.name).join(", ") || a.author.name;
  const description = !archived && a.summary ? `: ${a.summary}` : "";
  const published = archived ? "" : `; published ${day(a.publishedAt)}`;
  return `- [${a.retraction?"[Retracted] ":""}${a.title}](${where})${description} (${a.format}, ${section}; ${byline}${published})`;
}
