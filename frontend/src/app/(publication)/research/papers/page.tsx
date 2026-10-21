import {listingMetadata} from '@/lib/listing-metadata';
import {api} from '@/lib/api';
import {loadBrowse,hasBrowseFilters,type BrowseParams} from '@/lib/public-browse';
import {PageHero} from '@/components/PageParts';
import {PublicBrowse} from '@/components/PublicBrowse';
export const revalidate=120;
export async function generateMetadata({searchParams}:{searchParams:Promise<BrowseParams>}){return listingMetadata('/research/papers',await searchParams,{title:'All research'},{kind:'research'});}
export default async function PapersPage({searchParams}:{searchParams:Promise<BrowseParams>}){
 const locked={kind:'research'},[catalogue,taxonomy,topics]=await Promise.all([loadBrowse(await searchParams,locked),api.taxonomy(),api.topics()]);
 const mostRead=await api.mostRead({kind:'research'}).catch(()=>({items:[]}));
 const featured=!catalogue.error&&!hasBrowseFilters(catalogue.values,locked)&&catalogue.data.page===1?(await api.featured(['research_hub_featured']).catch(()=>null))?.slots.research_hub_featured[0]:null;
 return <><PageHero collection crumbs={[{name:'Home',href:'/'},{name:'Research',href:'/research'},{name:'All research',href:'/research/papers'}]} title="All research" lede="Original papers, policy briefs and work by emerging scholars." metadata={catalogue.data.total+" published "+(catalogue.data.total===1?"item":"items")}/><div className="container page-body"><PublicBrowse path="/research/papers" {...catalogue} locked={locked} topics={topics} categories={taxonomy.researchCategories} featured={featured} mostRead={mostRead.items} mostReadTitle="Most read in research" coverageMap/></div></>;
}
