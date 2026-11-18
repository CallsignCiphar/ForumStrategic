import type {ArticleSummary,PublicBrowseFeed,TaxonomyCategory,Topic} from '@psf/contracts';
import Link from 'next/link';
import {CoverageMapLink} from '@/components/CoverageMapLink';
import {MostReadSidebar} from '@/components/MostReadSidebar';
import {EmptyState,Pagination} from '@/components/PageParts';
import {DiscoveryFilters} from '@/components/discovery/DiscoveryFilters';
import type {DiscoveryChoice} from '@/components/discovery/choices';
import {browseHref,hasBrowseFilters} from '@/lib/browse-params';
import {ResearchCard} from './ResearchCard';

type Props={path:string;data:PublicBrowseFeed;values:Record<string,string>;locked:Record<string,string>;topics:Topic[];categories:TaxonomyCategory[];error:string;errorField:string;featured?:ArticleSummary|null;mostRead:ArticleSummary[];mostReadTitle:string};

export function ResearchCatalogue({path,data,values,locked,topics,categories,error,errorField,featured,mostRead,mostReadTitle}:Props){
 const options=(entries:string[])=>entries.map(value=>({value,label:value}));
 const choices:DiscoveryChoice[]=[
  ...(locked.category?[]:[{name:'category',label:'Category',options:categories.map(category=>({value:category.slug,label:category.name}))}]),
  {name:'topic',label:'Topic',options:topics.map(topic=>({value:topic.slug,label:topic.name}))},
  {name:'year',label:'Year',options:options(data.facets.years.map(String))},
  {name:'country',label:'Country',options:data.facets.countries.map(({code,name})=>({value:code,label:name}))},
  {name:'institution',label:'Institution',options:options(data.facets.institutions)},
 ];
 const filtered=hasBrowseFilters(values,locked),count=`${data.total} ${data.total===1?'paper':'papers'}`;
 return <section className="container-site mt-8" id="browse-results" tabIndex={-1} aria-labelledby="research-results-heading">
  <h2 className="sr-only" id="research-results-heading">Research results</h2>
  {featured&&<div className="mb-6"><p className="sr-only">Featured paper</p><ResearchCard paper={featured} editorial featured/></div>}
  {error&&<p className="mb-4 rounded-xl bg-danger-50 p-4 text-danger-700" role="alert">{error} <Link href={path+'#browse-results'} className="underline">Clear filters</Link></p>}
  <DiscoveryFilters path={path} values={values} locked={locked} facets={data.facets} topics={topics} categories={categories} choices={choices}
   search={false} searchLabel="Search titles, authors and abstracts" researchVisible error={error} errorField={errorField} count={count}/>
  {!error&&(data.items.length?<div className="card-grid research-catalogue-grid mt-6">{data.items.flatMap(item=>item.kind==='research'?[<ResearchCard key={item.article.slug} paper={item.research||item.article} editorial/>]:[])}</div>:<div className="mt-6"><EmptyState title={filtered?'No papers match':'Research will appear here'}>
   <p>{filtered?'Clear a filter to see more.':'Papers appear here after peer review and editorial approval.'}</p>
   <Link className="btn btn-outline" href={filtered?path+'#browse-results':'/research/submit'}>{filtered?'Clear filters':'Prepare a submission'}</Link>
  </EmptyState></div>)}
  <Pagination page={data.page} pageCount={data.pageCount} label={`Page ${data.page} of ${data.pageCount} · ${count}`} hrefFor={page=>browseHref(path,values,page)}/>
  <div className="mt-12 grid md:grid-cols-2 gap-6"><MostReadSidebar items={mostRead} title={mostReadTitle}/><CoverageMapLink/></div>
 </section>;
}
