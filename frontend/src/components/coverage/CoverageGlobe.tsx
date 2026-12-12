"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import type {CoverageData,CoverageLocation,CoveragePoint} from "@psf/contracts";
import {Globe,type GlobeHandle} from "@/components/atlas/Globe";
import {coverageRegions,globePlace,type GlobeLayers} from "@/lib/coverage";
import type {GlobeShapes,GlobeBoundaries} from "@/lib/world-map";
import "@/components/atlas/globe.css";
import "@/styles/coverage.css";
export function CoverageGlobe({data,shapes,selected,onSelect,onHover,countries=[],layers,selectedStatus,onStatus}:{data:CoverageData;shapes:GlobeShapes;selected?:string;onSelect:(id:string)=>void;onHover?:(point:CoveragePoint|null)=>void;countries?:CoverageLocation[];layers?:GlobeLayers;selectedStatus?:string;onStatus?:(id:string)=>void}){
 const globe=useRef<GlobeHandle>(null),places=useMemo(()=>data.points.map(globePlace),[data.points]),[boundaries,setBoundaries]=useState<GlobeBoundaries>(),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 const visible=layers||{coverage:data.config.settings.coverageOn,status:data.config.settings.statusOn,borders:data.config.settings.bordersOn},needsBoundaries=visible.borders||visible.status&&data.config.entries.length>0;
 useEffect(()=>{if(!needsBoundaries||boundaries)return;const c=new AbortController();setError(false);fetch("/global-watch/boundaries.json?v=official-2020",{signal:c.signal}).then(r=>{if(!r.ok)throw new Error();return r.json();}).then(d=>{if(!c.signal.aborted)setBoundaries(d);}).catch(()=>{if(!c.signal.aborted)setError(true);});return()=>c.abort();},[needsBoundaries,attempt]);
 useEffect(()=>{if(selected){const point=data.points.find(p=>p.id===selected);if(point)globe.current?.flyTo([point.lon,point.lat],3);}else if(selectedStatus){const entry=data.config.entries.find(e=>e.id===selectedStatus);if(entry)globe.current?.flyTo([entry.country.lon,entry.country.lat],2.2);}},[selected,selectedStatus]);
 useEffect(()=>{if(selected||selectedStatus)return;const country=countries.find(c=>c.countryCode===data.filters.country);const region=coverageRegions.find(r=>r.id===data.filters.region.split(",")[0]);if(country)globe.current?.flyTo([country.lon,country.lat],2.4);else if(region)globe.current?.flyTo(region.center as [number,number],region.zoom);},[data.filters.country,data.filters.region]);
 return <><Globe ref={globe} shapes={shapes} places={places} showCover={visible.coverage} boundaries={boundaries} showBorders={visible.borders} statusEntries={visible.status?data.config.entries:[]} selectedStatus={selectedStatus} onStatus={onStatus||(id=>window.location.assign("/global-watch?status="+id))} rotationSpeed={data.config.settings.rotationSpeed} selPlace={places.find(p=>p.id===selected)} onPlace={p=>onSelect(p.id)} onHover={p=>onHover?.(p?data.points.find(point=>point.id===p.id)||null:null)} initial={{lon:62,lat:18,zoom:1}}/>{error&&<p className="coverage-outline-error" role="status">Map outlines could not load. <button type="button" onClick={()=>setAttempt(n=>n+1)}>Try again</button></p>}</>;
}
