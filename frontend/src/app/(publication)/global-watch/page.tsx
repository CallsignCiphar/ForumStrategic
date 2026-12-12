import {PageHero} from '@/components/PageParts';
import {workspaceDate} from '@/lib/workspace';
import {sectionImage} from '@/lib/cms-public';
import {listingMetadata} from '@/lib/listing-metadata';
import type {BrowseParams as MetadataQuery} from '@/lib/browse-params';
import {sitePage,pageMetadata} from '@/lib/page-content';
import Link from "next/link";
import type {Metadata} from "next";
import type {CoverageData,CoverageItem,Paginated,Topic,CoverageLocation} from "@psf/contracts";
import {CoverageExplorer} from "@/components/coverage/CoverageExplorer";
import {api,ApiRequestError} from "@/lib/api";
import {coveragePosterBytes} from "@/lib/coverage-poster";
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
 // Deliver the first default map in the document. Filter navigation and list-first visits
 // can use the responsive poster URL if they subsequently open the interactive globe.
 const initialPoster=params.view!=="list"&&!heroImage&&params.layers===undefined&&params.status===undefined&&Object.keys(q).length===0
  ? await coveragePosterBytes(data,480).then(bytes=>"data:image/avif;base64,"+bytes.toString("base64")).catch(()=>undefined)
  : undefined;
 return <>
  <PageHero compact tone={heroImage?'dark':'mint'} backgroundImage={heroImage||undefined} crumbs={[{name:'Home',href:'/'},{name:'Global Watch',href:'/global-watch'}]}
   eyebrow={<span className="inline-flex items-center gap-2"><span className="size-2 rounded-full bg-mint-500" aria-hidden/>{copy.eyebrow||'PSF Coverage'} · {data.totals.locations} {data.totals.locations===1?'location':'locations'}</span>}
   title={copy.title||'Global Watch'} accent={copy.accent} lede={copy.lede||'Mapping PSF coverage around the world.'}/>
  <CoverageExplorer copy={copy} data={data} items={items} recent={recent} topics={topics} countries={countries} initialPoster={initialPoster} initialLocation={typeof params.loc==="string"?params.loc:undefined} initialView={typeof params.view==="string"?params.view:undefined} initialStatus={typeof params.status==="string"?params.status:undefined} initialLayers={typeof params.layers==="string"?params.layers:undefined}/>
  <div className="container-site"><dl className="coverage-summary"><div><dt>Locations covered</dt><dd>{data.totals.locations}</dd></div><div><dt>Items in range</dt><dd>{data.totals.items}</dd></div><div><dt>Most covered country</dt><dd>{data.countries[0]?.name||'None'}</dd></div><div><dt>Latest publication</dt><dd>{data.totals.lastPublishedAt?workspaceDate(data.totals.lastPublishedAt):'None'}</dd></div></dl></div>
 </>;
}
