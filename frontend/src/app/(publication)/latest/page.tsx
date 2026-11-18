import {listingMetadata,listingCanonicalPath} from '@/lib/listing-metadata';
import type {Metadata} from 'next';
import {headers} from 'next/headers';
import {publicPlatformConfig} from '@/lib/platform-config';
import {JsonLd} from '@/components/JsonLd';
import {CMSPageHero as PageHero} from '@/components/CMSPageHero';
import {PublicBrowse} from '@/components/PublicBrowse';
import {api} from '@/lib/api';
import {loadBrowse,type BrowseParams} from '@/lib/public-browse';
import {breadcrumbSchema,browseCollectionSchema,graph} from '@/lib/schema';
export const revalidate=60;
const baseMetadata:Metadata={title:'Latest coverage',description:'The latest reporting, analysis, reports, research and newsroom updates from Pakistan Strategic Forum.',alternates:{canonical:'/latest'}};
export async function generateMetadata({searchParams}:{searchParams:Promise<BrowseParams>}){return listingMetadata('/latest',await searchParams,baseMetadata);}
export default async function LatestPage({searchParams}:{searchParams:Promise<BrowseParams>}){
 const [catalogue,topics,config]=await Promise.all([loadBrowse(await searchParams),api.topics(),publicPlatformConfig(await headers())]);
 const crumbs=[{name:'Home',href:'/'},{name:'Latest',href:'/latest'}];
 return <><PageHero crumbs={crumbs} eyebrow="Pakistan Strategic Forum" title="Latest" accent="coverage" lede="Reporting, analysis and perspectives on defence, geopolitics and national security."/>
 <div className="container page-body"><PublicBrowse path="/latest" {...catalogue} topics={topics} researchVisible={config.modules.research.enabled}/></div>
 <JsonLd data={graph(browseCollectionSchema('Latest coverage','The latest publications from Pakistan Strategic Forum.',listingCanonicalPath('/latest',await searchParams),catalogue.data.items),breadcrumbSchema(crumbs))}/></>;
}
