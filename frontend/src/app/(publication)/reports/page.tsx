import {listingMetadata} from '@/lib/listing-metadata';
import type {BrowseParams as MetadataQuery} from '@/lib/browse-params';
import {sitePage,pageMetadata} from '@/lib/page-content';
import {pageValues} from '@/lib/page-values';
import {PublicAd} from '@/components/PublicAd';
import type {Metadata} from 'next';
import Link from 'next/link';
import {api} from '@/lib/api';
import {loadBrowse,hasBrowseFilters,type BrowseParams} from '@/lib/public-browse';
import {PageHero} from '@/components/PageParts';
import {PublicBrowse} from '@/components/PublicBrowse';
export const revalidate=120;
export async function generateMetadata({searchParams}:{searchParams:Promise<MetadataQuery>}){return listingMetadata('/reports',await searchParams,await pageMetadata('reports'),{kind:'report'});}
export default async function ReportsPage({searchParams}:{searchParams:Promise<BrowseParams>}){
 const v=pageValues(await sitePage('reports'));
 const locked={kind:'report'},[catalogue,taxonomy,topics]=await Promise.all([loadBrowse(await searchParams,locked),api.taxonomy(),api.topics()]);
 const featured=!hasBrowseFilters(catalogue.values,locked)&&catalogue.data.page===1?(await api.featured(['reports_hub_featured']).catch(()=>null))?.slots.reports_hub_featured[0]:null;
 return <><PageHero collection crumbs={[{name:'Home',href:'/'},{name:'Reports',href:'/reports'}]} title={v.text('title')} accent={v.text('accent')} eyebrow={v.text('eyebrow')} lede={v.text('lede')}/><div className="container page-body">{taxonomy.reportCategories.length>0&&<nav className="category-collection-links" aria-label="Report categories">{taxonomy.reportCategories.map(c=><Link key={c.id} href={c.path}><strong>{c.name}</strong><span>{c.description}</span></Link>)}</nav>}<PublicAd slotKey="reports_banner"/><PublicBrowse path="/reports" {...catalogue} locked={locked} topics={topics} categories={taxonomy.reportCategories} featured={featured}/></div></>;
}
