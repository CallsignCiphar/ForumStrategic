import type { FormOptions,CorrectionsLog,PublicSearchFeed, PublicBrowseFeed, TaxonomyPublic, TaxonomyResolution, CoverageData, CoverageItem, CoverageLocation, ArticleDetail, ArticleSummary, HomeFeed, NewsroomPost, NewsroomFeed, ResearchSummary, Paginated, Topic } from "@psf/contracts";

const API = (process.env.API_URL || "http://localhost:4000").replace(/\/+$/, "");

export class ApiRequestError extends Error {
  constructor(public status: number, public path: string, message?:string, public field?:string) {
    super(message||`API ${status} for ${path}`);
  }
}

async function get<T>(path: string, revalidate: number, tags: string[] = []): Promise<T> {
  const forwarded:Record<string,string>={};
  if(path.startsWith('/v1/search?')){
    const incoming=await (await import('next/headers')).headers();
    for(const key of ['x-forwarded-for','x-real-ip',...(process.env.CLIENT_IP_HEADER?[process.env.CLIENT_IP_HEADER]:[])]){const value=incoming.get(key);if(value)forwarded[key]=value;}
  }
  const res = await fetch(`${API}${path}`, {
    // Publication data must not use stale-while-revalidate after removal.
    ...(revalidate === 0 ? { cache: "no-store" as const } : { next: { revalidate, tags } }),
    headers: { Accept: "application/json",...forwarded },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {const failure=await res.json().catch(()=>null);throw new ApiRequestError(res.status,path,failure?.error?.message,failure?.error?.field); }
  return res.json() as Promise<T>;
}

/** Typed client for the PSF API. The same endpoints serve a future mobile app. */
export const api = {
  topicDirectory:()=>get<import("@psf/contracts").PublicNavigationSummary>("/v1/navigation?previews=3",0),
  navigation:()=>get<import("@psf/contracts").PublicNavigationSummary>("/v1/navigation",0),
  discovery:()=>get<import('@psf/contracts').PublicDiscovery>('/v1/discovery',0),
  share:(kind:import('@psf/contracts').ShareCardKind,slug:string)=>get<import('@psf/contracts').PublicShareCard>('/v1/share/'+kind+'/'+encodeURIComponent(slug),0),
  author:(slug:string,q:Record<string,string>={})=>get<import("@psf/contracts").PublicAuthorProfile>("/v1/authors/"+encodeURIComponent(slug)+"?"+new URLSearchParams(q),0),
  videos:(p:{playlist?:string;page?:number}={})=>get<import("@psf/contracts").PublicVideoFeed>("/v1/videos?"+new URLSearchParams(Object.entries(p).map(([k,v])=>[k,String(v)])),0),
  social:()=>get<{channels:import("@psf/contracts").SocialChannel[]}>("/v1/social",0),
  related:(slug:string)=>get<{items:ArticleSummary[]}>("/v1/articles/"+encodeURIComponent(slug)+"/related",0),
  mostRead:(scope:{topic?:string;subtopic?:string;kind?:'article'|'report'|'research';category?:string}={})=>get<{items:ArticleSummary[]}>("/v1/most-read"+(Object.keys(scope).length?"?"+new URLSearchParams(Object.entries(scope).filter((entry):entry is [string,string]=>!!entry[1])):""),0),
  formOptions:()=>get<FormOptions>("/v1/inbox/options",0),
  corrections:(page=1)=>get<CorrectionsLog>("/v1/corrections?page="+page,0),
  browse:(q:Record<string,string|number>={},fresh=true)=>get<PublicBrowseFeed>("/v1/browse?"+new URLSearchParams(Object.entries(q).map(([k,v])=>[k,String(v)])),fresh?0:60,["articles","research","newsroom","taxonomy"]),
  locationCountries:()=>get<{items:CoverageLocation[]}>("/v1/locations?kind=country",86400,["coverage"]).then(r=>r.items),
  coverage: (q:Record<string,string>={}) => get<CoverageData>("/v1/globe?version=2&"+new URLSearchParams(q),0,["coverage","articles","newsroom"]),
  coverageItems: (q:Record<string,string>={}) => get<Paginated<CoverageItem>>("/v1/globe/items?"+new URLSearchParams(q),0,["coverage","articles","newsroom"]),
  newsroomPost: (slug: string) => get<NewsroomPost>("/v1/newsroom/" + encodeURIComponent(slug), 0, ["newsroom"]),
  newsroom: (q: Record<string, string | number> = {}) => get<NewsroomFeed>("/v1/newsroom?" + new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)])), 0, ["newsroom"]),
  research: (q: Record<string, string | number> = {}) => get<Paginated<ResearchSummary>>("/v1/research?" + new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)])), 0, ["research", "articles"]),
  featured: (slots:string[]) => get<{slots:Record<string,ArticleSummary[]>;generatedAt:string}>("/v1/featured?"+new URLSearchParams({slots:slots.join(",")}),0,["featured","articles"]),
  home: () => get<HomeFeed>("/v1/home", 0, ["home","featured","articles"]),
  taxonomy:()=>get<TaxonomyPublic>("/v1/taxonomy",600,["topics","taxonomy"]),
  taxonomyResolve:(path:string)=>get<TaxonomyResolution>("/v1/taxonomy/resolve?"+new URLSearchParams({path}),0),
  topics: () => get<{ items: Topic[] }>("/v1/topics", 600, ["topics"]).then((r) => r.items),
  articles: (q: Record<string, string | number> = {}) =>
    get<Paginated<ArticleSummary>>(`/v1/articles?${new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)]))}`, 0, ["articles"]),
  article: (slug: string, fresh=true) => get<ArticleDetail>(`/v1/articles/${encodeURIComponent(slug)}`, fresh?0:300, ["articles", `article:${slug}`]),
  searchFull: (p: Record<string, string | number>) =>
    get<PublicSearchFeed>(`/v1/search?scope=all&${new URLSearchParams(Object.entries(p).map(([k, v]) => [k, String(v)]))}`, 0),
};

export const PUBLIC_API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");
