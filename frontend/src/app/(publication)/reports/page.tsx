import {PublicationDownload} from '@/components/PublicationDownload';
import {contentHref} from '@/lib/site';
import {listingMetadata,listingCanonicalPath} from '@/lib/listing-metadata';
import {JsonLd} from '@/components/JsonLd';
import {graph,browseCollectionSchema,breadcrumbSchema} from '@/lib/schema';
import type {BrowseParams as MetadataQuery} from '@/lib/browse-params';
import {sitePage,pageMetadata} from '@/lib/page-content';
import {pageValues} from '@/lib/page-values';
import {PublicAd} from '@/components/PublicAd';
import type {Metadata} from 'next';
import Link from 'next/link';
import {api} from '@/lib/api';
import {loadBrowse,hasBrowseFilters,type BrowseParams} from '@/lib/public-browse';
import {CMSPageHero as PageHero} from '@/components/CMSPageHero';
import {PublicBrowse} from '@/components/PublicBrowse';
export const revalidate=120;
export async function generateMetadata({searchParams}:{searchParams:Promise<MetadataQuery>}){return listingMetadata('/reports',await searchParams,await pageMetadata('reports'),{kind:'report'});}
export default async function ReportsPage({searchParams}:{searchParams:Promise<BrowseParams>}){
 const v=pageValues(await sitePage('reports'));
 const locked={kind:'report'},[catalogue,taxonomy,topics]=await Promise.all([loadBrowse(await searchParams,locked),api.taxonomy(),api.topics()]);
 const featured=!hasBrowseFilters(catalogue.values,locked)&&catalogue.data.page===1?(await api.featured(['reports_hub_featured']).catch(()=>null))?.slots.reports_hub_featured[0]:null;
 const categorySection=taxonomy.reportCategories.length>0?<section className="report-category-collection" aria-labelledby="report-categories-heading"><h2 id="report-categories-heading" className="collection-section-heading">Categories</h2><nav className="category-collection-links" aria-label="Report categories">{taxonomy.reportCategories.map(c=><Link key={c.id} href={c.path}><strong>{c.name}</strong>{c.description&&<span>{c.description}</span>}<span className="category-collection-action">Browse {c.name.toLowerCase()} →</span></Link>)}</nav></section>:null;
 const pdf=featured?.publicationDownload;
 return <><PageHero collection crumbs={[{name:'Home',href:'/'},{name:'Reports',href:'/reports'}]} title={v.text('title')} accent={v.text('accent')} eyebrow={v.text('eyebrow')} lede={v.text('lede')} actions={featured&&<>{pdf?.mime==='application/pdf'&&<PublicationDownload url={pdf.url} path={contentHref(featured)}>Download PDF</PublicationDownload>}<Link className="btn btn-primary" href={contentHref(featured)}>Read featured report</Link></>}/><div className="container page-body"><PublicAd slotKey="reports_banner"/><PublicBrowse path="/reports" {...catalogue} locked={locked} topics={topics} categories={taxonomy.reportCategories} featured={featured} featuredTitle="Featured report" afterFeatured={categorySection}/></div>{!catalogue.error&&<JsonLd data={graph(browseCollectionSchema('Reports','In-depth reports published by Pakistan Strategic Forum.',listingCanonicalPath('/reports',await searchParams,locked),catalogue.data.items),breadcrumbSchema([{name:'Home',href:'/'},{name:'Reports',href:'/reports'}]))}/>}</>;
}
