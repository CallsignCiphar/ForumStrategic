import { taxonomySnapshot } from "@/server/taxonomy";
import { currentPublicArticles } from "@/server/public-visibility";
import type { Paginated, ArticleSummary } from "@psf/contracts";
import { toSummary } from "@/lib/content";
import { intParam, json, preflight } from "@/lib/http";

export const dynamic = "force-dynamic";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/** GET /v1/articles?topic=&subtopic=&format=&author=&page=&pageSize= */
export async function GET(req: Request) {
  const current = await currentPublicArticles();
  const sp = new URL(req.url).searchParams;
  const taxonomy=await taxonomySnapshot(),classification=taxonomy.classification(sp.get("topic")||"",sp.get("subtopic"));
  const topic = sp.get("topic")?classification.slug:null;
  const subtopic = sp.get("subtopic")?classification.subtopic?.slug||sp.get("subtopic"):null;
  const category=sp.get("category"),categoryId=category&&["report","research"].includes(sp.get("family")||"")?taxonomy.section(sp.get("family") as "report"|"research",category)?.id:null;
  const format = sp.get("format")?taxonomy.labelName(sp.get("format")!):null,family=sp.get("family");
  const authorSlug = sp.get("author");
  const page = intParam(sp.get("page"), 1, 1, 10_000);
  const pageSize = intParam(sp.get("pageSize"), 12, 1, 50);

  const items = current.filter(
    (a) =>
      (!topic || a.topic.slug === topic) &&
      (!subtopic || a.topic.subtopic?.slug === subtopic) &&
      (!format || a.format === format) &&
      (!category || !!categoryId&&(a.publication?.category?.id===categoryId||taxonomy.canonical(a.publication?.category?.id)?.parentId===categoryId)) &&
      (!family || (a.publicationKind||(a.format==="Report"?"report":"article"))===family) &&
      (!authorSlug || a.author.slug === authorSlug || a.publication?.authors.some(author => author.profileSlug === authorSlug)),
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
  return json(req, body, { maxAge: 0 });
}
