import { api } from "./api";
import { articleMap } from "./demo";
import { FALLBACK_TOPICS } from "./fallback";
import { toCard } from "./research";
import { siteUrl } from "./site";
import { PAPERS } from "@/mock/research";

/** Research cards resolved against the live topic list and archive images. */
export async function loadResearch() {
  const [topics, map] = await Promise.all([api.topics().catch(() => FALLBACK_TOPICS), articleMap()]);
  const cards = PAPERS.map((p) => toCard(p, topics, map.get(p.imageFrom)?.image?.url ?? null)).sort((a, b) => b.published.localeCompare(a.published));
  return { cards, topics, map, baseUrl: siteUrl("").replace(/\/$/, "") };
}
