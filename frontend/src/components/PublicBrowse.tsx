import {PublicationDate} from '@/components/PublicationSettings';
import type {ReactNode} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type {ArticleSummary,PublicBrowseFeed,Topic,TaxonomyCategory} from '@psf/contracts';
import {ArticleCard,EmptyState,FeaturedBand,Pagination} from './PageParts';
import {ReportCard} from './ReportCard';
import {ResearchCard} from './research/ResearchCard';
import {BrowseFilters} from './BrowseFilters';
import {browseHref,hasBrowseFilters} from '@/lib/public-browse';
import {formatDate} from '@/lib/format';
export function PublicBrowse({path,data,values,locked={},topics,categories=[],error='',errorField='',featured,afterFeatured}:{path:string;data:PublicBrowseFeed;values:Record<string,string>;locked?:Record<string,string>;topics:Topic[];categories?:TaxonomyCategory[];error?:string;errorField?:string;featured?:ArticleSummary|null;afterFeatured?:ReactNode}){
 const active=hasBrowseFilters(values,locked),lead=!active&&!error&&data.page===1?featured:null;
 return <section id="browse-results" tabIndex={-1} className="public-browse" aria-labelledby="browse-heading">{lead&&<FeaturedBand article={lead}/>}{afterFeatured}<div className="browse-heading"><h2 id="browse-heading">{active?'Matching coverage':'Latest coverage'}</h2><p>Newest first</p></div>{error&&<p className="browse-error" role="alert">{error} Change the filters below, or <Link href={path+'#browse-results'}>clear them</Link>.</p>}
 <BrowseFilters key={JSON.stringify(values)} path={path} values={values} locked={locked} facets={data.facets} topics={topics} categories={categories} error={error} errorField={errorField}/>
 {!error&&(data.total?<><p className="result-count" role="status">{data.total} {data.total===1?'publication':'publications'}</p><div className="card-grid">{data.items.filter(item=>item.kind==='newsroom'||item.article.slug!==lead?.slug).map(item=>item.kind==='newsroom'?<article className="browse-newsroom-card" key={'newsroom:'+item.newsroom.id}>{item.newsroom.image&&<Link tabIndex={-1} aria-hidden="true" href={'/newsroom/'+item.newsroom.slug}><Image src={item.newsroom.image.url} alt="" width={item.newsroom.image.width} height={item.newsroom.image.height} sizes="(max-width:767px) 100vw, 33vw"/></Link>}<p className="label">Newsroom</p><h3><Link href={'/newsroom/'+item.newsroom.slug}>{item.newsroom.headline}</Link></h3><p className="browse-newsroom-summary">{item.summaryText}</p><time dateTime={item.newsroom.publishedAt}><PublicationDate value={item.newsroom.publishedAt}/></time></article>:item.research?<ResearchCard key={item.kind+':'+item.article.slug} paper={item.research}/>:item.kind==='report'?<ReportCard key={item.kind+':'+item.article.slug} article={item.article}/>:<ArticleCard key={item.kind+':'+item.article.slug} article={item.article} as="h3"/>)}</div><Pagination page={data.page} pageCount={data.pageCount} hrefFor={page=>browseHref(path,values,page)}/></>:<EmptyState title={active?'No matching publications':'Publications will appear here'}><p>{active?'Try a wider date range or fewer filters.':'Explore reporting and analysis across PSF’s topics.'}</p><Link className="btn btn-outline" href={active?path+'#browse-results':'/topics'}>{active?'Clear filters':'Browse topics'}</Link></EmptyState>)}</section>;
}
