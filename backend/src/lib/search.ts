import type { SearchResponse } from "@psf/contracts";
import { allArticles, toSummary } from "./content";

export function tokenize(q: string): string[] {
  return [...new Set(q.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").split(/[^a-z0-9]+/).filter((t) => t.length > 1))];
}

function count(haystack: string, term: string) {
  let n = 0;
  for (let i = haystack.indexOf(term); i !== -1; i = haystack.indexOf(term, i + term.length)) n++;
  return n;
}

type Params = { q: string; topic?: string; format?: string; sort?: "relevance" | "newest"; page: number; pageSize: number };

export function search({ q, topic, format, sort, page, pageSize }: Params): SearchResponse {
  const query = q.trim().slice(0, 200);
  const terms = tokenize(query);
  let pool = allArticles();
  if (topic) pool = pool.filter((a) => a.topic.slug === topic);
  if (format) pool = pool.filter((a) => a.format === format);

  const scored = pool
    .map((a) => {
      if (!terms.length) return { a, s: 0 };
      const title = a.title.toLowerCase();
      const summary = a.summary.toLowerCase();
      const meta = [a.tags.join(" "), a.topic.name, a.topic.subtopic?.name ?? "", a.format, a.author.name].join(" ").toLowerCase();
      const body = a.bodyText.toLowerCase();
      let s = 0;
      for (const t of terms) {
        const hit = count(title, t) * 8 + count(summary, t) * 3 + count(meta, t) * 4 + Math.min(count(body, t), 10);
        if (!hit) return { a, s: 0 }; // every term must match somewhere
        s += hit;
      }
      return { a, s };
    })
    .filter((r) => !terms.length || r.s > 0);

  const order = sort ?? (terms.length ? "relevance" : "newest");
  scored.sort((x, y) => (order === "relevance" && terms.length ? y.s - x.s : 0) || y.a.publishedAt.localeCompare(x.a.publishedAt));

  const total = scored.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const p = Math.min(page, pageCount);
  return {
    query,
    terms,
    sort: order,
    items: scored.slice((p - 1) * pageSize, p * pageSize).map((r) => toSummary(r.a)),
    page: p,
    pageSize,
    total,
    pageCount,
  };
}
