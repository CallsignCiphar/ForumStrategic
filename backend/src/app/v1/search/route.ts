import { ensureLive } from "@/lib/live";
import { FORMATS } from "@/lib/taxonomy";
import { intParam, json, preflight } from "@/lib/http";
import { search } from "@/lib/search";

export const dynamic = "force-dynamic";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/** GET /v1/search?q=&topic=&format=&sort=relevance|newest&page= */
export async function GET(req: Request) {
  await ensureLive();
  const sp = new URL(req.url).searchParams;
  const format = sp.get("format") ?? undefined;
  const sort = sp.get("sort");
  return json(
    req,
    search({
      q: sp.get("q") ?? "",
      topic: sp.get("topic") ?? undefined,
      format: format && (FORMATS as readonly string[]).includes(format) ? format : undefined,
      sort: sort === "newest" || sort === "relevance" ? sort : undefined,
      page: intParam(sp.get("page"), 1, 1, 1000),
      pageSize: intParam(sp.get("pageSize"), 10, 1, 50),
    }),
    { maxAge: 60 },
  );
}
