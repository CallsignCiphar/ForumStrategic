import { api } from "@/lib/api";
import { blockText } from "@/lib/blocks";
import { allSummaries, llmsHeader } from "@/lib/llms";
import { articleHref, siteUrl } from "@/lib/site";

export const revalidate = 3600;

export async function GET() {
  const summaries = await allSummaries().catch(() => []);
  const full = await Promise.all(summaries.filter((a) => a.status === "full").map((a) => api.article(a.slug).catch(() => null)));
  const parts = [...llmsHeader()];
  for (const a of full) {
    if (!a) continue;
    const body = a.blocks
      .map((b) => (b.type === "image" ? `[Image: ${b.image.caption || b.image.alt || "untitled"}]` : blockText(b)))
      .filter(Boolean)
      .join("\n\n");
    parts.push(
      "---",
      "",
      `# ${a.title}`,
      "",
      `URL: ${siteUrl(articleHref(a.slug))}`,
      `Author: ${a.author.name}`,
      `Published: ${a.publishedAt}`,
      `Section: ${a.topic.subtopic ? `${a.topic.name} / ${a.topic.subtopic.name}` : a.topic.name} (${a.format})`,
      "",
      body,
      "",
    );
  }
  return new Response(parts.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
