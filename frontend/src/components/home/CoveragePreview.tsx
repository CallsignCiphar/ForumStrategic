"use client";
import {readerEvent} from "@/lib/reader-events";
import dynamic from "next/dynamic";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {ArrowRight,ArrowUpRight,ChevronDown,MapPin,Radar} from "lucide-react";
import type {CoverageData,CoveragePoint} from "@psf/contracts";
import type {GlobeShapes} from "@/lib/world-map";
import {CoverageTooltip} from "@/components/coverage/CoverageTooltip";
import {useRouter} from "next/navigation";
import {useCoverageRefresh} from "@/components/coverage/useCoverageRefresh";
import {Cover,ButtonLink} from "@/components/ui";
import {formatShortDate} from "@/lib/format";
const InteractiveGlobe=dynamic(()=>import("@/components/coverage/CoverageGlobe").then(m=>m.CoverageGlobe),{ssr:false,loading:()=> <img className="coverage-preview-still" loading="lazy" decoding="async" src="/atlas/preview.svg" alt="PSF coverage globe"/>});
export function CoveragePreview({backgroundImage,initialData,copy}:{backgroundImage?:{url:string;width:number;height:number}|null;copy?:Record<string,string>;initialData:CoverageData|null}){
 const [shapes,setShapes]=useState<GlobeShapes|null>(null),[shapeError,setShapeError]=useState(false);
 const stage=useRef<HTMLElement>(null),[nearViewport,setNearViewport]=useState(false);
 const [ready,setReady]=useState(false),[hover,setHover]=useState<CoveragePoint|null>(null),[data,setData]=useState(initialData),[range,setRange]=useState(initialData?.filters.range||"90"),[busy,setBusy]=useState(false),[error,setError]=useState(!initialData),abort=useRef<AbortController|null>(null);
 const router=useRouter();
 const freshness=useCoverageRefresh({data,element:stage,enabled:nearViewport&&!busy,onChange:next=>{setData(next);setHover(null);setError(false);router.refresh();}});
 // A refreshed server payload must not undo a reader's selected time period.
 useEffect(()=>{if(initialData?.filters.range===range&&!busy)setData(initialData);},[initialData]);
 useEffect(()=>()=>{abort.current?.abort();abort.current=null;},[]);
 useEffect(()=>{const element=stage.current;if(!element)return;if(!('IntersectionObserver' in window)){setNearViewport(true);return;}const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){setNearViewport(true);observer.disconnect();}},{rootMargin:'240px'});observer.observe(element);return()=>observer.disconnect();},[]);
 useEffect(()=>{if(!nearViewport||!ready)return;const controller=new AbortController();fetch('/global-watch/shapes.json?v=official-2020',{signal:controller.signal}).then(response=>{if(!response.ok)throw Error();return response.json();}).then((value:GlobeShapes)=>{if(!controller.signal.aborted)setShapes(value);}).catch(()=>{if(!controller.signal.aborted)setShapeError(true);});return()=>controller.abort();},[nearViewport,ready]);
 const preset=initialData?.config.settings.defaultRange==="all"?"90":initialData?.config.settings.defaultRange||"90",presetLabel=preset==="365"?"Last 12 months":`Last ${preset} days`;
 const update=async(next:string)=>{setHover(null);abort.current?.abort();const controller=new AbortController();abort.current=controller;const timeout=setTimeout(()=>controller.abort(),15000);setBusy(true);setError(false);try{const response=await fetch("/api/v1/globe?range="+next,{cache:"no-store",signal:controller.signal});if(!response.ok)throw new Error();const value=await response.json() as CoverageData;if(!controller.signal.aborted){setData(value);setRange(next);readerEvent("globe_filter","range:"+next);}}catch{if(abort.current===controller)setError(true);}finally{clearTimeout(timeout);if(abort.current===controller)setBusy(false);}};
 return <section ref={stage} className="container-site mt-14 sm:mt-20" aria-labelledby="coverage-heading" aria-busy={busy||freshness.refreshing}>
  <div className="relative overflow-hidden rounded-[28px] sm:rounded-[32px] bg-brand-900 text-white">
   {backgroundImage?<><img src={backgroundImage.url} width={backgroundImage.width} height={backgroundImage.height} alt="" className="absolute inset-0 size-full object-cover" loading="lazy"/><span className="absolute inset-0 bg-brand-950/75" aria-hidden/></>:<Cover seed={8} kind="contour" dark className="absolute inset-0"/>}
   <div className="relative grid lg:grid-cols-12 gap-6 lg:gap-8 p-5 sm:p-8">
    <div className="lg:col-span-5">
     <p className="eyebrow text-mint-300 flex items-center gap-2"><Radar className="size-4" aria-hidden/>{copy?.coverageEyebrow||'PSF Coverage'}</p>
     <h2 id="coverage-heading" className="mt-2 font-serif text-[26px] sm:text-[32px] leading-tight font-semibold">{copy?.coverageTitle||'Where we are reporting'}</h2>
     <p className="mt-2 text-white/75 text-base leading-relaxed">{copy?.coverageLede||'Discover the places, regional relationships and security issues covered by PSF.'}</p>
     <ButtonLink href={'/global-watch?range='+range} variant="light" className="mt-5 rounded-full">{copy?.coverageAction||'Open Global Watch'}<ArrowUpRight className="size-4" aria-hidden/></ButtonLink>
    </div>
    {!!data?.points.length&&<ul className="lg:col-span-7 grid sm:grid-cols-2 gap-3 self-end" role="list">
     {data.points.slice(0,4).map(point=><li key={point.id}>
      <Link href={'/global-watch?loc='+encodeURIComponent(point.id)+'&range='+range} className="group flex items-start gap-3 rounded-2xl bg-white/8 ring-1 ring-white/15 p-4 hover:bg-white/12 backdrop-blur-sm">
       <span className={'mt-1 size-2.5 rounded-full shrink-0 '+(point.recency==='breaking'?'bg-[#ff8a80]':point.recency==='older'?'bg-white/60':'bg-mint-300')} aria-hidden/>
       <span className="min-w-0"><span className="block font-semibold">{point.name}</span><span className="block text-sm text-white/75 line-clamp-2">{point.latest.title}</span></span>
       <ArrowUpRight className="size-4 ml-auto text-white/60 group-hover:text-white shrink-0" aria-hidden/>
      </Link>
     </li>)}
    </ul>}
   </div>
  </div>
  <details className="coverage-preview mt-3 rounded-3xl" onToggle={event=>{if(event.currentTarget.open)setReady(true);}}>
   <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 font-semibold text-brand-800 [&::-webkit-details-marker]:hidden">Explore the interactive globe<ChevronDown className="size-4" aria-hidden/></summary>
   <div className="coverage-grid px-3 pb-3 sm:px-5 sm:pb-5"><div className="coverage-globe"><div className="coverage-preview-stage">{data&&shapes?<InteractiveGlobe data={data} shapes={shapes} onHover={setHover} onSelect={id=>{const country=data.points.find(p=>p.id===id)?.countryCode;if(country)readerEvent("globe_point_click",country);window.location.assign("/global-watch?range="+range+"&loc="+encodeURIComponent(id));}}/>:<img className="coverage-preview-still" loading="lazy" decoding="async" src="/atlas/preview.svg" alt="PSF coverage globe"/>}{hover&&<CoverageTooltip point={hover}/>}</div><p>{shapeError?'The interactive globe is unavailable. Open Global Watch to browse coverage.':copy?.coverageHint||'Select a location to explore its published coverage.'}</p></div>
 <div className="coverage-copy"><h3 className="font-serif text-2xl font-semibold">Coverage by location</h3><div className="coverage-period" role="group" aria-label="Coverage period"><button type="button" aria-pressed={range===preset} disabled={busy||!ready} onClick={()=>void update(preset)}>{presetLabel}</button><button type="button" aria-pressed={range==="all"} disabled={busy||!ready} onClick={()=>void update("all")}>All time</button></div>
 {error?<div className="coverage-empty" role="status"><p>Coverage could not be loaded.</p><button className="text-button" onClick={()=>void update(range)}>Try again</button></div>:<><dl className="coverage-stats"><div><dt>Locations covered</dt><dd>{data?.totals.locations||0}</dd></div><div><dt>Items mapped</dt><dd>{data?.totals.items||0}</dd></div></dl>{data?.points.length?<ol className="coverage-locations" role="list">{data.points.slice(0,5).map(point=><li key={point.id}><Link href={"/global-watch?loc="+encodeURIComponent(point.id)+"&range="+range}><span className="coverage-place"><MapPin size={16}/><strong>{point.name}</strong><span>{point.count}</span></span><span className="coverage-story">{point.latest.title}</span><time dateTime={point.latest.publishedAt}>{formatShortDate(point.latest.publishedAt)}</time></Link></li>)}</ol>:<p className="coverage-empty" role="status">{range===preset?"No mapped coverage in this period. Select All time to explore our reporting.":"No mapped coverage is available yet."}</p>}</>}
 {freshness.error&&<p className="coverage-refresh-error" role="status">Coverage could not refresh. Showing the last loaded results.</p>}
 <div className="coverage-preview-actions"><Link className="btn btn-primary btn-lg" href={"/global-watch?range="+range}>{copy?.coverageAction||'Open Global Watch'} <ArrowRight size={16}/></Link><button type="button" className="text-button coverage-refresh" disabled={busy||freshness.refreshing} onClick={freshness.refresh}>{freshness.refreshing?"Checking coverage…":"Refresh coverage"}</button></div></div></div></details></section>;
}
