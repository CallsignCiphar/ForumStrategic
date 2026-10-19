import type { MetadataRoute } from "next";
import { indexingAllowed, siteUrl } from "../lib/site";

/** Search engines and AI assistants are welcome once the production domain is confirmed. */
const AI_CRAWLERS = [
  "GPTBot", "OAI-SearchBot", "ChatGPT-User",
  "ClaudeBot", "Claude-SearchBot", "Claude-User",
  "PerplexityBot", "Perplexity-User",
  "Google-Extended", "Applebot-Extended", "Bingbot", "CCBot",
];

export default function robots(): MetadataRoute.Robots {
  if (!indexingAllowed()) {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }
  const disallow=["/portal", "/admin", "/api", "/search", "/publication-preview", "/cms-state", "/*?cmsPreview=", "/*&cmsPreview="];
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow },
      ...AI_CRAWLERS.map((ua) => ({ userAgent: ua, allow: "/", disallow })),
    ],
    sitemap: siteUrl("/sitemap.xml"),
    host: siteUrl("/"),
  };
}
