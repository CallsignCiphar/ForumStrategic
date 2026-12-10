import type { FormOptions,PublicSearchFeed, PublicBrowseFeed, TaxonomyPublic, TaxonomyResolution, CoverageData, CoverageItem, CoverageLocation, ArticleDetail, ArticleSummary, HomeFeed, NewsroomPost, NewsroomFeed, ResearchSummary, Paginated, Topic } from "@psf/contracts";
import type {FactCheckDetail,FactCheckFeed} from '../../../shared/fact-check';
import {archiveLookupSlugs} from '../../../shared/archive-permalinks';
import {cache} from 'react';

const API = (process.env.API_URL || "http://localhost:4000").replace(/\/+$/, "");

export class ApiRequestError extends Error {
  constructor(public status: number, public path: string, message?:string, public field?:string, public code?:string) {
    super(message||`API ${status} for ${path}`);
  }
}

async function get<T>(path: string, revalidate: number, tags: string[] = []): Promise<T> {
  const forwarded:Record<string,string>={};
  if(path.startsWith('/v1/search?')){
    const incoming=await (await import('next/headers')).headers();
    for(const key of ['x-forwarded-for','x-real-ip',...(process.env.CLIENT_IP_HEADER?[process.env.CLIENT_IP_HEADER]:[])]){const value=incoming.get(key);if(value)forwarded[key]=value;}
  }
  let res:Response;
  try{res = await fetch(`${API}${path}`, {
    // Publication data must not use stale-while-revalidate after removal.
    ...(revalidate === 0 ? { cache: "no-store" as const } : { next: { revalidate, tags } }),
    headers: { Accept: "application/json",...forwarded },
    signal: AbortSignal.timeout(10_000),
  });}catch{throw new ApiRequestError(503,path,"The service could not be reached. Please try again.");}
  if (!res.ok) {const failure=await res.json().catch(()=>null);throw new ApiRequestError(res.status,path,failure?.error?.message,failure?.error?.field,failure?.error?.code); }
  try{return await res.json() as T;}catch{throw new ApiRequestError(502,path,"The service returned an unreadable response. Please try again.");}
}

async function loadArticle(slug:string,fresh=true):Promise<ArticleDetail>{
 const [first,legacy]=archiveLookupSlugs(slug);
 const request=(key:string)=>get<ArticleDetail>('/v1/articles/'+encodeURIComponent(key),fresh?0:300,['articles','article:'+key]);
 try{return await request(first);}catch(error){
  if(legacy&&error instanceof ApiRequestError&&error.status===404&&error.code==='not_found')return request(legacy);
  throw error;
 }
}

/** Typed client for the PSF API. The same endpoints serve a future mobile app. */
export const api = {
  pageLinks:()=>get<{items:{label:string;href:string;header:boolean;footer:boolean}[]}>('/v1/pages/links',0),
  gallery:(q:Record<string,string>={})=>get<import('@psf/contracts').GalleryFeed>('/v1/gallery/photos?'+new URLSearchParams(q),0),
  galleryPhoto:(slug:string)=>get<{photo:import('@psf/contracts').GalleryPhotoCard;related:import('@psf/contracts').GalleryPhotoCard[]}>('/v1/gallery/photos/'+encodeURIComponent(slug),0),
  galleryHome:()=>get<import('@psf/contracts').GalleryHome>('/v1/gallery/home',0),
  galleryPhotographers:()=>get<{items:{slug:string;name:string;photos:number}[]}>('/v1/gallery/photographers',0),
  photographer:(slug:string)=>get<import('@psf/contracts').GalleryPhotographer>('/v1/photographers/'+encodeURIComponent(slug),0),
  topicDirectory:()=>get<import("@psf/contracts").PublicNavigationSummary>("/v1/navigation?previews=3",0),
  navigation:()=>get<import("@psf/contracts").PublicNavigationSummary>("/v1/navigation",0),
  discovery:()=>get<import('@psf/contracts').PublicDiscovery>('/v1/discovery',0),
  share:async(kind:import('@psf/contracts').ShareCardKind,slug:string)=>{
    const key=kind==='article'&&archiveLookupSlugs(slug).length>1?(await loadArticle(slug)).slug:slug;
    return get<import('@psf/contracts').PublicShareCard>('/v1/share/'+kind+'/'+encodeURIComponent(key),0);
  },
  author:(slug:string,q:Record<string,string>={})=>get<import("@psf/contracts").PublicAuthorProfile>("/v1/authors/"+encodeURIComponent(slug)+"?"+new URLSearchParams(q),0),
  videos:(p:{playlist?:string;page?:number}={})=>get<import("@psf/contracts").PublicVideoFeed>("/v1/videos?"+new URLSearchParams(Object.entries(p).map(([k,v])=>[k,String(v)])),0),
  social:()=>get<{channels:import("@psf/contracts").SocialChannel[]}>("/v1/social",0),
  related:(slug:string)=>get<{items:ArticleSummary[]}>("/v1/articles/"+encodeURIComponent(slug)+"/related",0),
  mostRead:(scope:{topic?:string;subtopic?:string;kind?:'article'|'report'|'research';category?:string}={})=>get<{items:ArticleSummary[]}>("/v1/most-read"+(Object.keys(scope).length?"?"+new URLSearchParams(Object.entries(scope).filter((entry):entry is [string,string]=>!!entry[1])):""),0),
  formOptions:()=>get<FormOptions>("/v1/inbox/options",0),
  browse:(q:Record<string,string|number>={},fresh=true)=>get<PublicBrowseFeed>("/v1/browse?"+new URLSearchParams(Object.entries(q).map(([k,v])=>[k,String(v)])),fresh?0:60,["articles","research","newsroom","taxonomy"]),
  locationCountries:()=>get<{items:CoverageLocation[]}>("/v1/locations?kind=country",86400,["coverage"]).then(r=>r.items),
  coverage: (q:Record<string,string>={}) => get<CoverageData>("/v1/globe?version=2&"+new URLSearchParams(q),0,["coverage","articles","newsroom"]),
  coverageItems: (q:Record<string,string>={}) => get<Paginated<CoverageItem>>("/v1/globe/items?"+new URLSearchParams(q),0,["coverage","articles","newsroom"]),
  newsroomPost: (slug: string) => get<NewsroomPost>("/v1/newsroom/" + encodeURIComponent(slug), 0, ["newsroom"]),
  factChecks: (q: Record<string, string | number> = {}) => get<FactCheckFeed>("/v1/fact-checks?" + new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)])), 0, ["fact-checks"]),
  factCheck: (slug: string) => get<FactCheckDetail>("/v1/fact-checks/" + encodeURIComponent(slug), 0, ["fact-checks"]),
  newsroom: (q: Record<string, string | number> = {}) => get<NewsroomFeed>("/v1/newsroom?" + new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)])), 0, ["newsroom"]),
  research: (q: Record<string, string | number> = {}) => get<Paginated<ResearchSummary>>("/v1/research?" + new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)])), 0, ["research", "articles"]),
  featured: (slots:string[]) => get<{slots:Record<string,ArticleSummary[]>;generatedAt:string}>("/v1/featured?"+new URLSearchParams({slots:slots.join(",")}),0,["featured","articles"]),
  home: () => get<HomeFeed>("/v1/home", 0, ["home","featured","articles"]),
  taxonomy:()=>get<TaxonomyPublic>("/v1/taxonomy",600,["topics","taxonomy"]),
  taxonomyResolve:cache((path:string)=>get<TaxonomyResolution>("/v1/taxonomy/resolve?"+new URLSearchParams({path}),0)),
  topics: () => get<{ items: Topic[] }>("/v1/topics", 600, ["topics"]).then((r) => r.items),
  articles: (q: Record<string, string | number> = {}) =>
    get<Paginated<ArticleSummary>>(`/v1/articles?${new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)]))}`, 0, ["articles"]),
  article:loadArticle,
  searchFull: (p: Record<string, string | number>) =>
    get<PublicSearchFeed>(`/v1/search?scope=all&${new URLSearchParams(Object.entries(p).map(([k, v]) => [k, String(v)]))}`, 0),
  searchCounts: (q: string) =>
    get<import("@psf/contracts").SearchOverlay>("/v1/search?" + new URLSearchParams({ mode: "overlay", q }), 0),
};

export const PUBLIC_API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");
