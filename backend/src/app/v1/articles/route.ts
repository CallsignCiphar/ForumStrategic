import { ensureLive } from "@/lib/live";
import type { Paginated, ArticleSummary } from "@psf/contracts";
import { allArticles, toSummary } from "@/lib/content";
import { intParam, json, preflight } from "@/lib/http";

export const dynamic = "force-dynamic";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/** GET /v1/articles?topic=&subtopic=&format=&author=&page=&pageSize= */
export async function GET(req: Request) {
  await ensureLive();
  const sp = new URL(req.url).searchParams;
  const topic = sp.get("topic");
  const subtopic = sp.get("subtopic");
  const format = sp.get("format");
  const authorSlug = sp.get("author");
  const page = intParam(sp.get("page"), 1, 1, 10_000);
  const pageSize = intParam(sp.get("pageSize"), 12, 1, 50);

  const items = allArticles().filter(
    (a) =>
      (!topic || a.topic.slug === topic) &&
      (!subtopic || a.topic.subtopic?.slug === subtopic) &&
      (!format || a.format === format) &&
      (!authorSlug || a.author.slug === authorSlug),
  );
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const p = Math.min(page, pageCount);
  const body: Paginated<ArticleSummary> = {
    items: items.slice((p - 1) * pageSize, p * pageSize).map(toSummary),
    page: p,
    pageSize,
    total: items.length,
    pageCount,
  };
  return json(req, body);
}
