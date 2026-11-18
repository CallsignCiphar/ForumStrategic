import {listingMetadata,listingCanonicalPath} from '@/lib/listing-metadata';
import {JsonLd} from '@/components/JsonLd';
import {graph,browseCollectionSchema,breadcrumbSchema} from '@/lib/schema';
import {api} from '@/lib/api';
import {loadBrowse,hasBrowseFilters,type BrowseParams} from '@/lib/public-browse';
import {CMSPageHero as PageHero} from '@/components/CMSPageHero';
import {ResearchCatalogue} from '@/components/research/ResearchCatalogue';
export const revalidate=120;
export async function generateMetadata({searchParams}:{searchParams:Promise<BrowseParams>}){return listingMetadata('/research/papers',await searchParams,{title:'All research',description:'Browse original research papers, policy briefs and scholarship published by PSF Research on defence, security and regional affairs.'},{kind:'research'});}
export default async function PapersPage({searchParams}:{searchParams:Promise<BrowseParams>}){
 const locked={kind:'research'},[catalogue,taxonomy,topics]=await Promise.all([loadBrowse(await searchParams,locked),api.taxonomy(),api.topics()]);
 const mostRead=await api.mostRead({kind:'research'}).catch(()=>({items:[]}));
 const featured=!catalogue.error&&!hasBrowseFilters(catalogue.values,locked)&&catalogue.data.page===1?(await api.featured(['research_hub_featured']).catch(()=>null))?.slots.research_hub_featured[0]:null;
 return <><PageHero compact tone="mint" eyebrow="Library" crumbs={[{name:'Home',href:'/'},{name:'Research',href:'/research'},{name:'All research',href:'/research/papers'}]} title="All research" lede="Original papers, policy briefs and work by emerging scholars."/><ResearchCatalogue path="/research/papers" {...catalogue} locked={locked} topics={topics} categories={taxonomy.researchCategories} featured={featured} mostRead={mostRead.items} mostReadTitle="Most read in research"/>{!catalogue.error&&<JsonLd data={graph(browseCollectionSchema('All research','Original papers, policy briefs and scholarship published by PSF Research.',listingCanonicalPath('/research/papers',await searchParams,locked),catalogue.data.items),breadcrumbSchema([{name:'Home',href:'/'},{name:'Research',href:'/research'},{name:'All research',href:'/research/papers'}]))}/>}</>;
}
