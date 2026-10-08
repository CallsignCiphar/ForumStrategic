import type { ArticleDetail, ArticleSummary, HomeFeed, Paginated, SearchResponse, Topic } from "@psf/contracts";

const API = (process.env.API_URL || "http://localhost:4000").replace(/\/+$/, "");

export class ApiRequestError extends Error {
  constructor(public status: number, public path: string) {
    super(`API ${status} for ${path}`);
  }
}

async function get<T>(path: string, revalidate: number, tags: string[] = []): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    next: { revalidate, tags },
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new ApiRequestError(res.status, path);
  return res.json() as Promise<T>;
}

/** Typed client for the PSF API. The same endpoints serve a future mobile app. */
export const api = {
  home: () => get<HomeFeed>("/v1/home", 120, ["home"]),
  topics: () => get<{ items: Topic[] }>("/v1/topics", 3600, ["topics"]).then((r) => r.items),
  articles: (q: Record<string, string | number> = {}) =>
    get<Paginated<ArticleSummary>>(`/v1/articles?${new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)]))}`, 300, ["articles"]),
  article: (slug: string) => get<ArticleDetail>(`/v1/articles/${encodeURIComponent(slug)}`, 300, ["articles", `article:${slug}`]),
  search: (q: string) => get<SearchResponse>(`/v1/search?q=${encodeURIComponent(q)}`, 60),
  searchFull: (p: Record<string, string | number>) =>
    get<SearchResponse>(`/v1/search?${new URLSearchParams(Object.entries(p).map(([k, v]) => [k, String(v)]))}`, 60),
};

export const PUBLIC_API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");
