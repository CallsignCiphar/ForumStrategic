import {listingMetadata} from '@/lib/listing-metadata';
import {api} from '@/lib/api';
import {loadBrowse,type BrowseParams} from '@/lib/public-browse';
import {PageHero} from '@/components/PageParts';
import {PublicBrowse} from '@/components/PublicBrowse';
export const revalidate=120;
export async function generateMetadata({searchParams}:{searchParams:Promise<BrowseParams>}){return listingMetadata('/research/papers',await searchParams,{title:'Research library'},{kind:'research'});}
export default async function PapersPage({searchParams}:{searchParams:Promise<BrowseParams>}){
 const locked={kind:'research'},[catalogue,taxonomy,topics]=await Promise.all([loadBrowse(await searchParams,locked),api.taxonomy(),api.topics()]);
 return <><PageHero collection crumbs={[{name:'Home',href:'/'},{name:'Research',href:'/research'},{name:'Papers',href:'/research/papers'}]} title="The research library." lede="Original papers, policy briefs and work by emerging scholars."/><div className="container page-body"><PublicBrowse path="/research/papers" {...catalogue} locked={locked} topics={topics} categories={taxonomy.researchCategories}/></div></>;
}
