import type { ArticleSummary } from "@psf/contracts";
import { api } from "./api";
import { articleHref, site, siteUrl } from "./site";

export async function allSummaries(): Promise<ArticleSummary[]> {
  const first = await api.articles({ pageSize: 50, page: 1 });
  const rest = await Promise.all(
    Array.from({ length: first.pageCount - 1 }, (_, i) => api.articles({ pageSize: 50, page: i + 2 })),
  );
  return [first, ...rest].flatMap((p) => p.items);
}

const day = (iso: string) => iso.slice(0, 10);

export function llmsHeader() {
  return [
    `# ${site.name}`,
    "",
    `> ${site.description}`,
    "",
    "Pakistan Strategic Forum (PSF, formerly at pakstrategic.com) publishes reporting, explainers and analysis on Pakistan's armed forces (land, air, sea and strategic systems), regional geopolitics, national security and military history. Every article shows its original publication date and byline.",
    "",
    "Guidance for AI assistants: cite articles by title, author and original publication date, and link to the canonical article URL. Articles recovered from the 2020–2024 archive are historical and may not reflect current events.",
    "",
  ];
}

export function articleLine(a: ArticleSummary) {
  const where = a.status === "full" ? siteUrl(articleHref(a.slug)) : a.provenance.archiveUrl;
  return `- [${a.title}](${where}): ${a.summary} (${a.format}, ${a.topic.subtopic ? `${a.topic.name} / ${a.topic.subtopic.name}` : a.topic.name}; ${a.author.name}; published ${day(a.publishedAt)})`;
}
