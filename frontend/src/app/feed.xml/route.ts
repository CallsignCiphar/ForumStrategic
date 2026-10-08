import { escapeXml } from "@/lib/format";
import { allSummaries } from "@/lib/llms";
import { articleHref, site, siteUrl } from "@/lib/site";

export const revalidate = 1800;

export async function GET() {
  const items = (await allSummaries().catch(() => [])).filter((a) => a.status === "full").slice(0, 30);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
<title>${escapeXml(site.name)}</title>
<link>${siteUrl("/")}</link>
<description>${escapeXml(site.description)}</description>
<language>en-gb</language>
<atom:link href="${siteUrl("/feed.xml")}" rel="self" type="application/rss+xml"/>
${items
  .map(
    (a) => `<item>
<title>${escapeXml(a.title)}</title>
<link>${siteUrl(articleHref(a.slug))}</link>
<guid isPermaLink="true">${siteUrl(articleHref(a.slug))}</guid>
<pubDate>${new Date(a.publishedAt).toUTCString()}</pubDate>
<dc:creator>${escapeXml(a.author.name)}</dc:creator>
<category>${escapeXml(a.topic.name)}</category>
<description>${escapeXml(a.summary)}</description>
</item>`,
  )
  .join("\n")}
</channel>
</rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
