import { api } from "@/lib/api";
import { blockText } from "@/lib/blocks";
import { allSummaries, llmsHeader } from "@/lib/llms";
import { contentHref, siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function GET() {
  const summaries = await allSummaries();
  const full = await Promise.all(summaries.filter((a) => a.status === "full").map((a) => api.article(a.slug, true).catch(() => null)));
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
      `URL: ${siteUrl(contentHref(a))}`,
      `Authors: ${a.publication?.authors.map(author => author.name).join(", ") || a.author.name}`,
      ...a.provenance.source === "pakstrategic-archive" ? [] : [`Published: ${a.publishedAt}`],
      `Section: ${a.topic.subtopic ? `${a.topic.name} / ${a.topic.subtopic.name}` : a.topic.name} (${a.format})`,
      "",
      body,
      "",
    );
  }
  return new Response(parts.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
