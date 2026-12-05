import {PublicationDate} from '@/components/PublicationSettings';
import Image from 'next/image';
import Link from 'next/link';
import type {PublicBrowseFeed,Topic} from '@psf/contracts';
import {ArticleCard,EmptyState,Pagination} from './PageParts';
import {ReportCard} from './ReportCard';
import {ResearchCard} from './research/ResearchCard';
import {DiscoveryFilters} from './discovery/DiscoveryFilters';
import {dateSelect,kindOptions,multiSelect,tagSelect} from './discovery/choices';
import {browseHref,hasBrowseFilters} from '@/lib/browse-params';

export function PublicBrowse({path,data,values,topics,researchVisible,error=''}:{path:string;data:PublicBrowseFeed;values:Record<string,string>;topics:Topic[];researchVisible:boolean;error?:string;errorField?:string}){
 const active=hasBrowseFilters(values),count=`${data.total} ${data.total===1?'publication':'publications'}`;
 return <section id="browse-results" tabIndex={-1} className="public-browse" aria-labelledby="browse-heading">
  <h2 id="browse-heading" className="sr-only">{active?'Matching coverage':'Latest coverage'}</h2>
  {error&&<p className="browse-error" role="alert">{error} Change the filters below, or <Link href={path+'#browse-results'}>clear them</Link>.</p>}
  <DiscoveryFilters search={{placeholder:'Search publications',maxLength:120}} count={error?undefined:data.total} noun="publications"
   selects={[multiSelect('kind','Content type',kindOptions(researchVisible),values),dateSelect('Date range',[['1','Today'],['7','Last 7 days'],['30','Last 30 days'],['365','Last 12 months']]),multiSelect('topic','Topic',topics.map(topic=>({value:topic.slug,label:topic.name})),values),...tagSelect(values)]}
   sorts={[{label:'Latest',params:{}},{label:'Oldest',params:{sort:'oldest'}},{label:'Most read',params:{sort:'most-read'}}]}/>
  {!error&&(data.total? <>
   <div className="card-grid mt-6">{data.items.map(item=>{
    if(item.kind==='newsroom')return <article className="browse-newsroom-card" key={'newsroom:'+item.newsroom.id}>
     {item.newsroom.image&&<Link tabIndex={-1} aria-hidden="true" href={'/newsroom/'+item.newsroom.slug}><Image src={item.newsroom.image.url} alt="" width={item.newsroom.image.width} height={item.newsroom.image.height} sizes="(max-width:767px) 100vw, 33vw"/></Link>}
     <p className="label">Newsroom</p><h3><Link href={'/newsroom/'+item.newsroom.slug}>{item.newsroom.headline}</Link></h3><p className="browse-newsroom-summary">{item.summaryText}</p><time dateTime={item.newsroom.publishedAt}><PublicationDate value={item.newsroom.publishedAt}/></time>
    </article>;
    if(item.research)return <ResearchCard key={item.kind+':'+item.article.slug} paper={item.research} editorial/>;
    if(item.kind==='report')return <ReportCard key={item.kind+':'+item.article.slug} article={item.article}/>;
    return <ArticleCard key={item.kind+':'+item.article.slug} article={item.article} as="h3"/>;
   })}</div>
   <Pagination page={data.page} pageCount={data.pageCount} label={`Page ${data.page} of ${data.pageCount} · ${count}`} hrefFor={page=>browseHref(path,values,page)}/>
  </>:<div className="mt-6"><EmptyState title={active?'No matching publications':'Publications will appear here'}><p>{active?'Try a wider date range or fewer filters.':'Explore reporting and analysis across PSF’s topics.'}</p><Link className="btn btn-outline" href={active?path+'#browse-results':'/topics'}>{active?'Clear filters':'Browse topics'}</Link></EmptyState></div>)}
 </section>;
}
