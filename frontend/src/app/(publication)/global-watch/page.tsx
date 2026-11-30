import {PageHero} from '@/components/PageParts';
import {workspaceDate} from '@/lib/workspace';
import {sectionImage} from '@/lib/cms-public';
import {listingMetadata} from '@/lib/listing-metadata';
import type {BrowseParams as MetadataQuery} from '@/lib/browse-params';
import {sitePage,pageMetadata} from '@/lib/page-content';
import Link from "next/link";
import {preload} from "react-dom";
import type {Metadata} from "next";
import type {CoverageData,CoverageItem,Paginated,Topic,CoverageLocation} from "@psf/contracts";
import {CoverageExplorer} from "@/components/coverage/CoverageExplorer";
import {api,ApiRequestError} from "@/lib/api";
import {coveragePoster} from "@/lib/coverage";
import {globeShapes} from "@/lib/world-map";
import "@/styles/coverage.css";
export const revalidate=300;
export async function generateMetadata({searchParams}:{searchParams:Promise<MetadataQuery>}){return listingMetadata('/global-watch',await searchParams,await pageMetadata('global-watch'),{});}
export default async function GlobalWatchPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const params=await searchParams,q:Record<string,string>={};
 for(const field of ["range","types","topic","subtopic","region","country","from","to","page"])if(typeof params[field]==="string")q[field]=params[field];
 let page:Awaited<ReturnType<typeof sitePage>>,heroImage:Awaited<ReturnType<typeof sectionImage>>;
 let data:CoverageData,items:Paginated<CoverageItem>,topics:Topic[],countries:CoverageLocation[],recent:CoverageItem[];
 try{[page,heroImage,data,items,topics,countries]=await Promise.all([sitePage('global-watch'),sectionImage('global-watch.hero'),api.coverage(q),api.coverageItems(q),api.topics(),api.locationCountries()]);recent=items.page===1?items.items.slice(0,10):(await api.coverageItems({...q,page:"1",pageSize:"10"})).items;}catch(error){return <section className="container page-body"><h1>Global Watch</h1><div className="empty-state"><h2>{error instanceof ApiRequestError&&error.status===400?"Check the coverage filters":"Coverage is temporarily unavailable"}</h2><p>{error instanceof ApiRequestError&&error.status===400?"Choose valid publication dates, content types and locations.":"Please try again in a moment."}</p><Link className="btn btn-primary" href="/global-watch">Reset and try again</Link></div></section>;}
 const copy=page.content.fields as Record<string,string>;
 if(params.view!=="list"&&!heroImage){
  preload("/atlas/preview.avif?size=640",{as:"image",type:coveragePoster.type,imageSrcSet:coveragePoster.srcSet,imageSizes:coveragePoster.sizes,fetchPriority:"high"});
 }
 return <>
  <PageHero compact tone={heroImage?'dark':'mint'} backgroundImage={heroImage||undefined} crumbs={[{name:'Home',href:'/'},{name:'Global Watch',href:'/global-watch'}]}
   eyebrow={<span className="inline-flex items-center gap-2"><span className="size-2 rounded-full bg-mint-500" aria-hidden/>{copy.eyebrow||'PSF Coverage'} · {data.totals.locations} {data.totals.locations===1?'location':'locations'}</span>}
   title={copy.title||'Global Watch'} accent={copy.accent} lede={copy.lede||'Mapping PSF coverage around the world.'}/>
  <CoverageExplorer copy={copy} data={data} items={items} recent={recent} topics={topics} countries={countries} shapes={globeShapes()} initialLocation={typeof params.loc==="string"?params.loc:undefined} initialView={typeof params.view==="string"?params.view:undefined} initialStatus={typeof params.status==="string"?params.status:undefined} initialLayers={typeof params.layers==="string"?params.layers:undefined}/>
  <div className="container-site"><dl className="coverage-summary"><div><dt>Locations covered</dt><dd>{data.totals.locations}</dd></div><div><dt>Items in range</dt><dd>{data.totals.items}</dd></div><div><dt>Most covered country</dt><dd>{data.countries[0]?.name||'—'}</dd></div><div><dt>Latest publication</dt><dd>{data.totals.lastPublishedAt?workspaceDate(data.totals.lastPublishedAt):'—'}</dd></div></dl></div>
 </>;
}
