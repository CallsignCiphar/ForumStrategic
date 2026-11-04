import {SearchSort} from "@/components/SearchSort";
import {SearchMeasurement} from "@/components/SearchMeasurement";
import type {Metadata} from "next";
import {publicPageMetadata} from '@/lib/public-metadata';
import Link from "next/link";
import {Search} from "lucide-react";
import {BrowseFilters} from "@/components/BrowseFilters";
import {EmptyState,Pagination} from '@/components/PageParts';
import {CMSPageHero as PageHero} from '@/components/CMSPageHero';
import {api,ApiRequestError} from "@/lib/api";
import {browseValues,browseHref,hasBrowseFilters,type BrowseParams} from "@/lib/browse-params";
import {searchResult} from "@/lib/search-result";
import {formatShortDate} from "@/lib/format";
export const metadata:Metadata=publicPageMetadata("/search",{title:"Search",description:"Search PSF articles, reports, research and newsroom updates.",robots:{index:false,follow:false}});
function highlight(text:string,terms:string[]){
 if(!terms.length)return text;
 const escaped=terms.map(term=>term.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));
 return text.split(new RegExp("("+escaped.join("|")+")","giu")).map((part,index)=>index%2?<mark key={index}>{part}</mark>:part);
}
export default async function SearchPage({searchParams}:{searchParams:Promise<BrowseParams>}){
 const values=browseValues(await searchParams);if(values.sort==='latest')values.sort='newest';
 let error='',field='';
 const topics=await api.topics();
 const data=await api.searchFull({...values,pageSize:12}).catch(async e=>{if(e instanceof ApiRequestError&&e.status===429){error=e.message;return {items:[],total:0,page:1,pageCount:1,pageSize:12,query:values.q||'',terms:[],sort:'relevance' as const,facets:{types:[],years:[],countries:[],institutions:[]}};}if(!(e instanceof ApiRequestError)||e.status!==400)throw e;error=e.message;field=e.field||'';return {...await api.searchFull({pageSize:12}),items:[],total:0,page:1,pageCount:1};});
 const filteredTopics=data.facets.topics||topics,selectedTopic=topics.find(t=>t.slug===values.topic);
 const facetTopics=selectedTopic&&!filteredTopics.some(t=>t.slug===selectedTopic.slug)?[...filteredTopics,selectedTopic]:filteredTopics.map(t=>t.slug===values.topic&&values.subtopic&&!t.subtopics.some(s=>s.slug===values.subtopic)?{...t,subtopics:[...t.subtopics,...(selectedTopic?.subtopics.filter(s=>s.slug===values.subtopic)||[])]}:t);
 const q=values.q||'',active=hasBrowseFilters(values,{q:values.q||'',sort:values.sort||''}),clear='/search'+(q?'?'+new URLSearchParams({q}):'')+'#browse-results';
 return <>{!error&&<SearchMeasurement term={q} total={data.total}/>}<div className="search-page-hero"><PageHero plain tone="paper" crumbs={[{name:"Home",href:"/"},{name:"Search",href:"/search"}]} title="Search">
  <form className="search-page-form" role="search" action="/search#browse-results" method="get"><label htmlFor="search-query" >Search</label><div className="search-page-field"><Search size={22} aria-hidden="true"/><input id="search-query" name="q" type="search" defaultValue={q} maxLength={120} placeholder="Search topics, places, authors…" autoComplete="off" aria-invalid={field==='q'||undefined} aria-describedby={field==='q'?'search-error':undefined}/><button className="btn btn-primary">Search</button></div>{Object.entries(values).filter(([key])=>key!=='q'&&key!=='page').map(([key,value])=><input key={key} type="hidden" name={key} value={value}/>)}</form>
 </PageHero></div><section className="container page-body public-browse" id="browse-results" tabIndex={-1} aria-labelledby="search-results-heading"><h2 className="sr-only" id="search-results-heading">Search results</h2>{error&&<p className="browse-error" id="search-error" role="alert">{error} Update your search or filters below.</p>}
 {!error&&<p className="result-count" role="status">{data.total} {data.total===1?'result':'results'}{q&&<> for <strong>“{q}”</strong></>}{values.tag&&<> tagged <strong>“{values.tag}”</strong></>}</p>}<div className="search-results-layout"><aside aria-label="Search filters"><BrowseFilters key={JSON.stringify(values)} path="/search" search formId="search-refine" values={values} locked={{q}} resetHref={clear} facets={data.facets} topics={facetTopics} error={error} errorField={field}/></aside><div className="search-results-column"><SearchSort key={values.sort||'relevance'} value={values.sort||'relevance'} formId="search-refine" invalid={field==='sort'}/>
 {!error&&<>{(data.expandedTerms?.length||0)>0&&<p className="search-spelling">Includes close spellings: {data.expandedTerms!.join(', ')}.</p>}{data.items.length?<><ol className="search-page-results" role="list">{data.items.map(item=>{const result=searchResult(item);return <li key={result.key}><p className="label">{result.label}{result.topic&&' · '+result.topic}</p><h3><Link href={result.href}>{highlight(result.title,data.terms)}</Link></h3><p>{highlight(result.summary,data.terms)}</p><div>{result.authors} · <time dateTime={result.publishedAt}>{formatShortDate(result.publishedAt)}</time></div></li>;})}</ol><Pagination page={data.page} pageCount={data.pageCount} hrefFor={page=>browseHref('/search',values,page)}/></>:<EmptyState title="No results found"><p>Try fewer words, a wider date range or another topic.</p><div className="btn-row">{active&&<Link className="btn btn-outline" href={clear}>Clear filters</Link>}<Link className="btn btn-outline" href="/topics">Browse topics</Link><Link className="btn btn-outline" href="/latest">Latest coverage</Link></div></EmptyState>}</>}
 </div></div></section></>;
}
