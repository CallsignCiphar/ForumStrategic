import { loadResearch } from "@/lib/research-load";
import { researchUrl, SHOW_PREVIEW } from "@/lib/site";

export const revalidate = 3600;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** Sitemap for the research host: section pages, every paper and every scholar. */
export async function GET() {
  const { cards } = SHOW_PREVIEW ? await loadResearch() : { cards: [] };
  const urls: { loc: string; lastmod?: string }[] = (SHOW_PREVIEW ? ["/", "/library", "/calls", "/guidelines", "/scholars"] : ["/"]).map((p) => ({ loc: researchUrl(p) }));
  for (const c of cards) urls.push({ loc: researchUrl(`/papers/${c.slug}`), lastmod: c.published });
  for (const slug of new Set(cards.flatMap((c) => c.authors.map((a) => a.slug)))) urls.push({ loc: researchUrl(`/scholars/${slug}`) });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${esc(u.lastmod)}</lastmod>` : ""}</url>`)
    .join("\n")}\n</urlset>\n`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
