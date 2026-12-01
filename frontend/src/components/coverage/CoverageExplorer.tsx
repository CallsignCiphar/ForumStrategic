"use client";
import {readerEvent} from "@/lib/reader-events";
import {PublicAd} from "@/components/PublicAd";
import {CoverageExplorerGlobe} from "./CoverageExplorerGlobe";
import {Maximize,Minimize} from "lucide-react";
import Link from "next/link";
import {useCallback,useEffect,useMemo,useRef,useState,useTransition} from "react";
import {useRouter,useSearchParams} from "next/navigation";
import type {CoverageData,CoverageFilters,CoverageItem,CoverageLocation,CoveragePoint,Paginated,Topic} from "@psf/contracts";
import {coverageKinds,coverageQuery,coverageRegions,coverageRevision,globeStatusLabels,type GlobeLayers} from "@/lib/coverage";
import {workspaceDate} from "@/lib/workspace";
import {CoverageCountrySearch} from "./CoverageCountrySearch";
import {CoverageFilterDialog,CoverageFilterForm,CoverageQuickFilters} from "./CoverageFilters";
import {CoverageDrawer} from "./CoverageDrawer";
import {CoverageTooltip} from "./CoverageTooltip";
import {CoverageStatusDrawer} from "./CoverageStatusDrawer";
import {CoverageCards} from "./CoverageCards";
import {useCoverageRefresh} from "./useCoverageRefresh";
export function CoverageExplorer({copy,data,items,recent,topics,countries,initialPoster,initialLocation,initialView,initialStatus,initialLayers}: {copy?:Record<string,string>;data:CoverageData;items:Paginated<CoverageItem>;recent:CoverageItem[];topics:Topic[];countries:CoverageLocation[];initialPoster?:string;initialLocation?:string;initialView?:string;initialStatus?:string;initialLayers?:string}){
 const parseLayers=useCallback((raw?:string):GlobeLayers=>raw===undefined?{coverage:data.config.settings.coverageOn,status:!!initialStatus||data.config.settings.statusOn,borders:data.config.settings.bordersOn}:{coverage:raw.split(",").includes("coverage"),status:raw.split(",").includes("status"),borders:raw.split(",").includes("borders")},[data.config.settings.coverageOn,data.config.settings.statusOn,data.config.settings.bordersOn,initialStatus]);
 const [layers,setLayers]=useState(()=>parseLayers(initialLayers)),[selectedStatus,setSelectedStatus]=useState(initialStatus||"");
 const layerQuery=Object.entries(layers).filter(([,on])=>on).map(([key])=>key).join(",");
 const [selected,setSelected]=useState(initialLocation||""),[view,setView]=useState(initialView==="list"?"list":"globe"),[mobile,setMobile]=useState(false),[filtersOpen,setFiltersOpen]=useState(false),[pending,startTransition]=useTransition(),[hover,setHover]=useState<CoveragePoint|null>(null),[fullscreen,setFullscreen]=useState(false),[canFullscreen,setCanFullscreen]=useState(false),[fullError,setFullError]=useState("");
 // Retain the explored camera and pause state across view changes. List-first visits stay lazy.
 const [globeVisited,setGlobeVisited]=useState(initialView!=="list");
 useEffect(()=>{if(view==="globe")setGlobeVisited(true);},[view]);
 const searchParams=useSearchParams();
 const router=useRouter(),stage=useRef<HTMLDivElement>(null),resultHeading=useRef<HTMLHeadingElement>(null),contentHeading=useRef<HTMLHeadingElement>(null),applied=useRef<"map"|"content"|null>(null),latestQuery=useRef<URLSearchParams|null>(null),key=JSON.stringify(data.filters),query=useMemo(()=>coverageQuery(data.filters),[key]);
 useEffect(()=>{const media=matchMedia("(max-width:1023px)"),update=()=>{const filterFocused=document.activeElement instanceof Element&&!!document.activeElement.closest(".coverage-desktop-filters");setMobile(media.matches);if(!media.matches)setFiltersOpen(false);else if(filterFocused)requestAnimationFrame(()=>document.querySelector<HTMLElement>(".coverage-mobile-filter")?.focus({preventScroll:true}));};update();media.addEventListener("change",update);setCanFullscreen(!!document.fullscreenEnabled);const full=()=>setFullscreen(!!document.fullscreenElement);document.addEventListener("fullscreenchange",full);const pop=()=>{const q=new URLSearchParams(location.search);setSelected(q.get("loc")||"");setView(q.get("view")==="list"?"list":"globe");setSelectedStatus(q.get("status")||"");setLayers(parseLayers(q.has("layers")?q.get("layers")!:undefined));};window.addEventListener("popstate",pop);return()=>{media.removeEventListener("change",update);document.removeEventListener("fullscreenchange",full);window.removeEventListener("popstate",pop);};},[parseLayers]);
 useEffect(()=>{setHover(null);setSelected(initialLocation||"");},[key,initialLocation,items.page]);
 useEffect(()=>{if(!pending&&applied.current){(applied.current==="content"?contentHeading:resultHeading).current?.focus();applied.current=null;}},[pending,key,items.page,initialLayers]);
 useEffect(()=>{setLayers(parseLayers(initialLayers));setSelectedStatus(initialStatus||"");},[initialLayers,initialStatus,parseLayers]);
 const freshness=useCoverageRefresh({data,element:stage,enabled:!pending,onChange:()=>{setHover(null);startTransition(()=>router.refresh());}});
 const revision=useMemo(()=>coverageRevision(data),[data]);
 const statusEntry=data.config.entries.find(e=>e.id===selectedStatus);
 const point=data.points.find(p=>p.id===selected);
 const updateUrl=(field:string,value:string)=>{const q=new URLSearchParams(window.location.search);if(value||field==="layers")q.set(field,value);else q.delete(field);window.history.replaceState(null,"","/global-watch"+(q.size?"?"+q:""));};
 const select=(id:string)=>{if(pending)return;const country=data.points.find(p=>p.id===id)?.countryCode;if(country)readerEvent("globe_point_click",country);setSelectedStatus("");updateUrl("status","");setSelected(id);updateUrl("loc",id);};
 const selectStatus=(id:string)=>{if(pending)return;setSelected("");setHover(null);updateUrl("loc","");setSelectedStatus(id);updateUrl("status",id);};
 const closeStatus=()=>{setSelectedStatus("");updateUrl("status","");};
 const close=()=>{setSelected("");updateUrl("loc","");};
 const apply=(q:URLSearchParams,anchor="",automatic=false)=>{if(pending&&!automatic)return;for(const field of ["country","region","range","type"]){const value=q.get(field);if(value)readerEvent("globe_filter",field+":"+value);}if(!q.has("layers"))q.set("layers",layerQuery);q.delete("page");q.delete("loc");q.delete("status");setSelectedStatus("");if(view==="list")q.set("view","list");if(!automatic)setFiltersOpen(false);setSelected("");setHover(null);applied.current=automatic?null:anchor?"content":"map";latestQuery.current=new URLSearchParams(q);startTransition(()=>router.push("/global-watch"+(q.size?"?"+q:"")+anchor,{scroll:false}));};
 const changeFilters=(query:URLSearchParams)=>apply(query,"",true);
 const changeLayers=(next:GlobeLayers)=>{setLayers(next);if(!next.coverage)close();if(!next.status)closeStatus();const raw=Object.entries(next).filter(([,on])=>on).map(([name])=>name).join(",");if(pending&&latestQuery.current){const q=new URLSearchParams(latestQuery.current);q.set("layers",raw);apply(q,"",true);}else updateUrl("layers",raw);};
 const resetFilters=()=>{const defaults=parseLayers();setLayers(defaults);const next:CoverageFilters={range:data.config.settings.defaultRange,types:Object.keys(coverageKinds) as CoverageFilters["types"],topic:"",subtopic:"",region:"",country:"",from:"",to:""};const q=coverageQuery(next);q.set("layers",Object.entries(defaults).filter(([,on])=>on).map(([name])=>name).join(","));apply(q,"",true);return next;};
 const filterProps={value:data.filters,topics,countries,busy:pending,total:data.totals.items,onChange:changeFilters,onReset:resetFilters};
 const filters=<CoverageFilterForm {...filterProps} layers={layers} onLayers={changeLayers} onClose={()=>setFiltersOpen(false)}/>;
 const pageHref=(page:number)=>{const q=new URLSearchParams(query);q.set("page",String(page));q.set("layers",layerQuery);if(view==="list")q.set("view","list");return "/global-watch?"+q+"#coverage-content";};
 return <>

 <section className="container coverage-explorer" aria-label="Explore PSF coverage" aria-busy={pending}>
 <div className="coverage-explorer-toolbar"><button className="btn btn-outline coverage-mobile-filter" onClick={()=>setFiltersOpen(true)}>Filter coverage</button><form className="coverage-view-switch" action="/global-watch#coverage-views" method="get" id="coverage-views" aria-label="Coverage view" onSubmit={event=>{
   const button=(event.nativeEvent as SubmitEvent).submitter;
   if(!(button instanceof HTMLButtonElement))return;
   event.preventDefault();
   const next=button.value==="list"?"list":"globe";
   setView(next);setHover(null);updateUrl("view",next==="list"?"list":"");
 }}>
   {["range","types","topic","subtopic","region","country","from","to","page","layers","loc","status","cmsPreview"].map(field=>{
     const value=searchParams.get(field);
     return value===null?null:<input key={field} type="hidden" name={field} value={value}/>;
   })}
   <button type="submit" disabled={pending} aria-pressed={view==="globe"}>Globe</button>
   <button type="submit" name="view" value="list" disabled={pending} aria-pressed={view==="list"}>View as list</button>
 </form><button className="text-button coverage-refresh" type="button" disabled={pending||freshness.refreshing} onClick={freshness.refresh}>{freshness.refreshing?"Checking coverage…":"Refresh coverage"}</button>{pending&&<p role="status">Updating coverage…</p>}</div>
 {freshness.error&&<p className="coverage-refresh-error" role="status">Coverage could not refresh. Showing the last loaded results. Use Refresh coverage to try again.</p>}
 <div className="coverage-explorer-grid"><div className="coverage-desktop-filters">{!mobile&&<CoverageQuickFilters {...filterProps} onOpen={()=>setFiltersOpen(true)}/>}</div><div className="coverage-results">
 <h2 className="sr-only" ref={resultHeading} tabIndex={-1}>Coverage results: {data.totals.items}{" "}{data.totals.items===1?"item":"items"}</h2>
 {!data.points.length&&<div className="coverage-filter-empty" role="status"><p>{data.filters.types.length?"No published coverage matches these filters.":"Choose at least one content type to show coverage."}</p><button className="text-button" disabled={pending} onClick={()=>apply(new URLSearchParams({range:"all"}))}>Explore all-time coverage</button></div>}
 {selectedStatus&&!statusEntry&&<p className="coverage-filter-empty">This status entry is no longer active.</p>}
 {selected&&!point&&<p className="coverage-filter-empty">This location has no published items within the selected filters.</p>}
 <div className="coverage-world" ref={stage}>
 {(globeVisited||view==="globe")&&<div className="atlas-stage" hidden={view!=="globe"} inert={view!=="globe"}><CoverageCountrySearch points={data.points} statuses={layers.status?data.config.entries:[]} onSelect={select} onStatus={selectStatus}/><CoverageExplorerGlobe data={data} initialPoster={initialPoster} countries={countries} selected={point?.id} layers={layers} selectedStatus={statusEntry?.id} onStatus={selectStatus} onSelect={select} onHover={setHover}/>{hover&&!point&&<CoverageTooltip point={hover}/>}{canFullscreen&&<button type="button" className="coverage-fullscreen" aria-label={fullscreen?"Exit fullscreen":"Fullscreen"} onClick={async()=>{setFullError("");try{if(document.fullscreenElement)await document.exitFullscreen();else await stage.current?.requestFullscreen();}catch{setFullError("Fullscreen is unavailable in this browser.");}}}>{fullscreen?<Minimize size={18} aria-hidden/>:<Maximize size={18} aria-hidden/>}<span className="coverage-fullscreen-label">{fullscreen?"Exit fullscreen":"Fullscreen"}</span></button>}</div>}{view==="list"&&<section className="coverage-table-wrap" aria-labelledby="coverage-table-title"><h2 id="coverage-table-title">Locations with published PSF coverage</h2><p className="coverage-table-hint" id="coverage-table-hint">Scroll horizontally to see all columns.</p><div className="coverage-table-scroll" tabIndex={0} role="region" aria-label="Coverage location table" aria-describedby="coverage-table-hint"><table className="coverage-table" aria-labelledby="coverage-table-title"><thead><tr><th>Location</th><th>Country</th><th>Items</th><th>Latest publication</th></tr></thead><tbody>{data.points.map(p=><tr key={p.id}><th scope="row"><button type="button" disabled={pending} data-coverage-location={p.id} onClick={()=>select(p.id)}>{p.name}</button></th><td>{p.countryName}</td><td>{p.count}</td><td><Link href={p.latest.href}>{p.latest.title}</Link><time dateTime={p.latest.publishedAt}>{workspaceDate(p.latest.publishedAt)}</time></td></tr>)}</tbody></table></div>{!data.points.length&&<p className="coverage-table-empty">No locations in this view.</p>}</section>}
 {!mobile&&!point&&!statusEntry&&<aside className="coverage-location-empty" aria-label="Location details"><div><h2>Select a country</h2><p>Choose a coverage marker or search for a country to see its published work. Editorial status details are available from the status layer.</p></div></aside>}
 {point&&<CoverageDrawer key={point.id+key} revision={revision} point={point} filters={data.filters} mobile={mobile} statuses={data.config.entries.filter(e=>e.country.countryCode===point.countryCode)} onClose={close} onCountry={code=>{const q=new URLSearchParams(query);q.set("country",code);apply(q,"#coverage-content");}}/>}
 {statusEntry&&<CoverageStatusDrawer entry={statusEntry} related={data.config.entries.filter(e=>e.country.id===statusEntry.country.id&&e.id!==statusEntry.id)} mobile={mobile} onClose={closeStatus} onSelect={selectStatus} onCountry={code=>{const q=new URLSearchParams(query);q.set("country",code);apply(q,"#coverage-content");}}/>}
 </div>{fullError&&<p role="status">{fullError}</p>}
 <div className="coverage-legend" aria-label="Coverage legend"><div><strong>Published</strong><span><i className="coverage-dot breaking"/>Breaking newsroom</span><span><i className="coverage-dot week"/>Last 7 days</span><span><i className="coverage-dot month"/>8–30 days</span><span><i className="coverage-dot older"/>Older</span></div><div><strong>Items per location</strong>{["1","2–5","6–20","21+"].map((label,i)=><span key={label}><i className="coverage-size" style={{width:8+i*4,height:8+i*4}}/>{label}</span>)}</div></div>
 {layers.status&&<section className="coverage-status-list" aria-labelledby="coverage-status-list-title"><h3 id="coverage-status-list-title">Editorial status layer</h3><p>PSF assessments, separate from the volume of published coverage. Regional markers use approximate country reference points.</p><div className="coverage-status-legend">{Object.entries(globeStatusLabels).map(([key,label])=><span className="globe-status-badge" data-status={key} key={key}>{label}</span>)}</div>{data.config.entries.length?<ul role="list">{data.config.entries.map(e=><li key={e.id}><button type="button" disabled={pending} data-status-entry={e.id} onClick={()=>selectStatus(e.id)}><strong>{e.regionName?e.regionName+", ":""}{e.country.name}</strong><span>{globeStatusLabels[e.status]}</span></button></li>)}</ul>:<p>No active editorial status entries.</p>}</section>}
 <p className="coverage-disclaimer">{data.config.settings.disclaimer} <Link href="/disclaimer#maps">Map disclaimer</Link>. <a href="/api/v1/locations/dataset">Location sources</a>.</p>
 </div></div>
 </section>
 <section className="container coverage-content" id="coverage-content" aria-labelledby="coverage-content-title"><div className="home-section-head"><div><h2 id="coverage-content-title" ref={contentHeading} tabIndex={-1}>{copy?.regionsTitle||'Coverage by region'}</h2><p>{items.total} published {items.total===1?"item":"items"} in this view.</p></div></div>
 <div className="coverage-region-tabs" role="group" aria-label="Filter by region">{[{id:"",name:"All regions"},...coverageRegions].map(region=><button key={region.id} type="button" disabled={pending} aria-pressed={data.filters.region===region.id} onClick={()=>{const q=new URLSearchParams(query);q.delete("country");if(region.id)q.set("region",region.id);else q.delete("region");apply(q,"#coverage-content");}}>{region.name}</button>)}</div>
 {data.countries.length>0&&<div className="coverage-country-chips" role="group" aria-label="Filter by country">{data.countries.map(country=><button className="chip" key={country.code} disabled={pending} aria-pressed={country.code===data.filters.country} onClick={()=>{const q=new URLSearchParams(query);if(country.code===data.filters.country)q.delete("country");else q.set("country",country.code);apply(q,"#coverage-content");}}>{country.name} <span>{country.count}</span></button>)}</div>}
 {items.items.length?<><CoverageCards items={items.items}/>{items.pageCount>1&&<nav className="coverage-pagination" aria-label="Coverage pages">{items.page>1&&<Link className="btn btn-outline" href={pageHref(items.page-1)}>Previous</Link>}<span>Page {items.page} of {items.pageCount}</span>{items.page<items.pageCount&&<Link className="btn btn-outline" href={pageHref(items.page+1)}>Next</Link>}</nav>}</>:<p className="coverage-content-empty">No published items match the current filters.</p>}
 </section>
 <div className="container"><PublicAd slotKey="global_watch_banner"/></div>
 {data.countries.length>0&&<section className="container coverage-secondary"><div><h2>{copy?.countriesTitle||'Most covered countries'}</h2><ol className="coverage-ranking" role="list">{data.countries.slice(0,10).map(country=><li key={country.code}><button type="button" disabled={pending} onClick={()=>{const q=new URLSearchParams(query);q.set("country",country.code);apply(q,"#coverage-content");}}><span>{country.name}</span><strong>{country.count}</strong></button><span className="coverage-ranking-bar" aria-hidden="true" style={{width:(country.count/data.countries[0].count*100)+"%"}}/></li>)}</ol></div><div><h2>{copy?.recentTitle||'Recent coverage'}</h2><ol className="coverage-recent" role="list">{recent.map(item=><li key={item.kind+":"+item.id}><time dateTime={item.publishedAt}>{workspaceDate(item.publishedAt)}</time><Link href={item.href}>{item.title}</Link><span>{item.locations.map(l=>l.name).join(" · ")}</span></li>)}</ol></div></section>}
 {filtersOpen&&<CoverageFilterDialog onClose={()=>setFiltersOpen(false)}>{filters}</CoverageFilterDialog>}
 </>;
}
