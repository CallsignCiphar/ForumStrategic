import { api } from "@/lib/api";
import { blockText } from "@/lib/blocks";
import { articleHref, siteUrl } from "@/lib/site";

export const revalidate = 300;

/** Clean Markdown twin of an article (served at /articles/{slug}.md) for AI assistants and other readers. */
export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  let a;
  try {
    a = await api.article(slug);
  } catch {
    return new Response("Not found", { status: 404 });
  }
  const url = siteUrl(articleHref(a.slug));
  const archived = a.provenance.source === "pakstrategic-archive";
  const body =
    a.status === "full"
      ? a.blocks
          .map((b) => {
            if (b.type === "heading") return `${"#".repeat(b.level)} ${b.text}`;
            if (b.type === "quote") return `> ${b.text}`;
            if (b.type === "image") return `![${b.image.alt || b.image.caption || ""}](${b.image.url})${b.image.caption ? `\n*${b.image.caption}*` : ""}`;
            if (b.type === "gallery") return b.images.map((g) => `![${g.alt || g.caption || ""}](${g.url})`).join("\n") + (b.caption ? `\n*${b.caption}*` : "");
            return blockText(b);
          })
          .filter(Boolean)
          .join("\n\n")
      : `${a.summary}\n\n_Full text is being restored._`;
  const md = [
    "---",
    `title: ${JSON.stringify(a.title)}`,
    `author: ${JSON.stringify(a.author.name)}`,
    ...archived ? [] : [`published: ${a.publishedAt}`, `updated: ${a.modifiedAt}`],
    `section: ${JSON.stringify(a.topic.subtopic ? `${a.topic.name} / ${a.topic.subtopic.name}` : a.topic.name)}`,
    `format: ${a.format}`,
    `canonical: ${url}`,
    `publisher: "Pakistan Strategic Forum"`,
    "---",
    "",
    `# ${a.title}`,
    "",
    ...!archived && a.summary ? [`> ${a.summary}`, ""] : [],
    body,
    "",
  ].join("\n");
  return new Response(md, { headers: { "Content-Type": "text/markdown; charset=utf-8", "X-Robots-Tag": "noindex" } });
}
