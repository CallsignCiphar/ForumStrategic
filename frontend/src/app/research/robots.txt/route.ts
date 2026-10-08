import { indexingAllowed, researchUrl } from "@/lib/site";

/** robots.txt for the research host (rewritten from research.forumstrategic.com/robots.txt). */
export function GET() {
  const body = indexingAllowed()
    ? `User-agent: *\nAllow: /\nDisallow: /saved\n\nSitemap: ${researchUrl("/sitemap.xml")}\n`
    : "User-agent: *\nDisallow: /\n";
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
