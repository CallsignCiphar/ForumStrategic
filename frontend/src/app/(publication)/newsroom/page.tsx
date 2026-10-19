import {listingMetadata} from '@/lib/listing-metadata';
import type {BrowseParams as MetadataQuery} from '@/lib/browse-params';
import {sitePage,pageMetadata} from '@/lib/page-content';
import {pageValues} from '@/lib/page-values';
import {PublicAd} from "@/components/PublicAd";
import Link from "next/link";
import type {Metadata} from "next";
import type {NewsroomFeed} from "@psf/contracts";
import {api,ApiRequestError} from "@/lib/api";
import {PageHero,EmptyState} from "@/components/PageParts";
import {NewsroomFilters,type NewsroomQuery} from "@/components/newsroom/NewsroomFilters";
import {NewsroomStream} from "@/components/newsroom/NewsroomStream";
import {siteUrl} from "@/lib/site";
import {coverageRegions} from "@/lib/coverage";
import "@/styles/newsroom.css";

export async function generateMetadata({searchParams}:{searchParams:Promise<MetadataQuery>}){return listingMetadata('/newsroom',await searchParams,await pageMetadata('newsroom'),{});}
export const revalidate=30;
export default async function NewsroomPage({searchParams}:{searchParams:Promise<NewsroomQuery>}){
  const v=pageValues(await sitePage('newsroom')),coverageLink=v.link('coverageLink');
  const input=await searchParams;
  const query=Object.fromEntries(Object.entries(input).filter(([k,v])=>["q","topic","region","country","range","from","to","breaking","page"].includes(k)&&typeof v==="string")) as NewsroomQuery;
  const params=new URLSearchParams(query as Record<string,string>);
  let data:NewsroomFeed|null=null,invalid=false;
  const [topics,countries]=await Promise.all([api.topics().catch(()=>[]),api.locationCountries().catch(()=>[])]);
  try{data=await api.newsroom({...query,pageSize:20,includeSummary:"true"});}catch(e){invalid=e instanceof ApiRequestError&&e.status===400;}
  const filtered=Object.entries(query).some(([k,v])=>k!=="page"&&v&&v!=="all"&&v!=="false");
  return <>
    <PageHero crumbs={[{name:"Home",href:"/"},{name:"Newsroom",href:"/newsroom"}]} eyebrow={v.text('eyebrow')} title={v.text('title')} accent={v.text('accent')} lede={v.text('lede')}/>
    <div className="container page-body">
      {data?.lastUpdated&&<p className="newsroom-last-updated">Last updated <time dateTime={data.lastUpdated}>{new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",timeZone:"Asia/Karachi"}).format(new Date(data.lastUpdated))} PKT</time></p>}
      <NewsroomFilters key={params.toString()} query={query} countries={countries} topics={topics}/>
      {!data?<EmptyState title={invalid?"Check the selected dates and filters":"Updates are temporarily unavailable"}><p>{invalid?"Choose a valid date range, or reset the filters to see all updates.":"Please try again in a moment."}</p><Link className="btn btn-outline" href={invalid?"/newsroom":"/newsroom?"+params}>{invalid?"Reset filters":"Try again"}</Link></EmptyState>:
      <div className="newsroom-layout"><div>{data.items.length?<NewsroomStream key={params.toString()} initial={data} query={params.toString()} newsroomUrl={siteUrl("/newsroom/")}/>:<EmptyState title={filtered?"No newsroom posts match these filters":"The PSF newsroom"}><p>{filtered?"Try another keyword or adjust the selected dates and locations.":"New statements, developments and short updates will appear here."}</p><Link className="btn btn-outline" href={filtered?"/newsroom":"/latest"}>{filtered?"Reset filters":"Read our latest articles"}</Link></EmptyState>}</div>
        <aside className="newsroom-regions" aria-labelledby="newsroom-regions-heading"><h2 id="newsroom-regions-heading">{v.text('regionsTitle')}</h2>{data.regions.length?<ol role="list">{data.regions.map(r=><li key={r.region}><Link href={"/newsroom?"+new URLSearchParams({region:r.region,range:"7"})}><span>{coverageRegions.find(v=>v.id===r.region)?.name||r.region}</span><strong>{r.count}<span className="sr-only"> updates</span></strong></Link></li>)}</ol>:<p>{v.text('regionsEmpty')}</p>}<Link href={coverageLink.href} className="text-link">{coverageLink.label} →</Link><PublicAd slotKey="newsroom_sidebar" display="desktop"/></aside>
      </div>}
    </div>
  </>;
}
