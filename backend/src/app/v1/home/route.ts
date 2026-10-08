import { ensureLive } from "@/lib/live";
import type { HomeFeed, Subtopic } from "@psf/contracts";
import { HOMEPAGE } from "@/data/homepage";
import { allArticles, findArticle, pick, toSummary } from "@/lib/content";
import { json, preflight } from "@/lib/http";
import { getTopic, TOPICS } from "@/lib/taxonomy";

export const dynamic = "force-dynamic";

export function OPTIONS(req: Request) {
  return preflight(req);
}

export async function GET(req: Request) {
  await ensureLive();
  const all = allArticles();
  const need = (slug: string) => {
    const a = findArticle(slug);
    if (!a) throw new Error(`Homepage curation references unknown article: ${slug}`);
    return toSummary(a);
  };
  const defence = getTopic("defence")!;
  const dates = all.map((a) => a.publishedAt).sort();

  const feed: HomeFeed = {
    generatedAt: new Date().toISOString(),
    edition: {
      kind: "archive-preview",
      note: "Preview edition: articles recovered from the PakStrategic archive, shown with their original publication dates.",
      dateRange: { from: dates[0], to: dates[dates.length - 1] },
    },
    lead: need(HOMEPAGE.lead),
    secondary: pick(HOMEPAGE.secondary).map(toSummary),
    latest: pick(HOMEPAGE.latest).map(toSummary),
    defence: {
      topic: defence,
      domains: defence.subtopics.map((sub: Subtopic) => {
        const inDomain = all.filter((a) => a.topic.slug === "defence" && a.topic.subtopic?.slug === sub.slug);
        const startSlug = HOMEPAGE.defenceStart[sub.slug];
        const start = (startSlug && findArticle(startSlug)) || inDomain[0];
        return {
          subtopic: sub,
          articleCount: inDomain.length,
          start: start ? toSummary(start) : null,
          more: inDomain.filter((a) => a.slug !== start?.slug).slice(0, 2).map(toSummary),
        };
      }),
    },
    geopolitics: {
      topic: getTopic("geopolitics")!,
      feature: need(HOMEPAGE.geopoliticsFeature),
      stories: pick(HOMEPAGE.geopolitics).map(toSummary),
    },
    nationalAffairs: { topic: getTopic("national-affairs")!, stories: pick(HOMEPAGE.nationalAffairs).map(toSummary) },
    inDepth: need(HOMEPAGE.inDepth),
    history: { topic: getTopic("history")!, stories: pick(HOMEPAGE.history).map(toSummary) },
    stats: { articles: all.length, topics: TOPICS.length, earliest: dates[0], latest: dates[dates.length - 1] },
  };
  return json(req, feed, { maxAge: 120 });
}
