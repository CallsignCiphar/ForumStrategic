import {listingMetadata} from '@/lib/listing-metadata';
import type {BrowseParams as MetadataQuery} from '@/lib/browse-params';
import {sitePage,pageMetadata} from '@/lib/page-content';
import {pageValues} from '@/lib/page-values';
import Link from "next/link";
import type {Metadata} from "next";
import type {CoverageData,CoverageItem,Paginated,Topic,CoverageLocation} from "@psf/contracts";
import {CoverageExplorer} from "@/components/coverage/CoverageExplorer";
import {api,ApiRequestError} from "@/lib/api";
import {globeShapes} from "@/lib/world-map";
import "@/styles/coverage.css";
export const revalidate=300;
export async function generateMetadata({searchParams}:{searchParams:Promise<MetadataQuery>}){return listingMetadata('/global-watch',await searchParams,await pageMetadata('global-watch'),{});}
export default async function GlobalWatchPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const page=await sitePage('global-watch');
 const params=await searchParams,q:Record<string,string>={};
 for(const field of ["range","types","topic","subtopic","region","country","from","to","page"])if(typeof params[field]==="string")q[field]=params[field];
 let data:CoverageData,items:Paginated<CoverageItem>,topics:Topic[],countries:CoverageLocation[],recent:CoverageItem[];
 try{[data,items,topics,countries]=await Promise.all([api.coverage(q),api.coverageItems(q),api.topics(),api.locationCountries()]);recent=items.page===1?items.items.slice(0,10):(await api.coverageItems({...q,page:"1",pageSize:"10"})).items;}catch(error){return <section className="container page-body"><h1>Global Watch</h1><div className="empty-state"><h2>{error instanceof ApiRequestError&&error.status===400?"Check the coverage filters":"Coverage is temporarily unavailable"}</h2><p>{error instanceof ApiRequestError&&error.status===400?"Choose valid publication dates, content types and locations.":"Please try again in a moment."}</p><Link className="btn btn-primary" href="/global-watch">Reset and try again</Link></div></section>;}
 return <CoverageExplorer copy={page.content.fields as Record<string,string>} data={data} items={items} recent={recent} topics={topics} countries={countries} shapes={globeShapes()} initialLocation={typeof params.loc==="string"?params.loc:undefined} initialView={typeof params.view==="string"?params.view:undefined} initialStatus={typeof params.status==="string"?params.status:undefined} initialLayers={typeof params.layers==="string"?params.layers:undefined}/>;
}
