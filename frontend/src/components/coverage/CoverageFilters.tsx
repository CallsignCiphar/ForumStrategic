"use client";
import {useFeatures} from '@/components/FeaturesProvider';
import {useEffect,useId,useRef,useState} from "react";
import {Layers} from "lucide-react";
import {FilterBar,type FilterState,type SelectDef} from "@/components/proto/FilterBar";
import type {CoverageFilters,CoverageKind,CoverageLocation,Topic} from "@psf/contracts";
import {changeCoverageFilters,coverageDateError,coverageKinds,coverageQuery,coverageRegions,coverageSelections,type GlobeLayers} from "@/lib/coverage";
type CoverageDraftProps={value:CoverageFilters;busy:boolean;onChange:(query:URLSearchParams)=>void;onReset:()=>CoverageFilters};
function useCoverageDraft({value,busy,onChange,onReset}:CoverageDraftProps){
 const [draft,setDraft]=useState(value),latest=useRef(value),incoming=useRef(value),desired=useRef<string|null>(null),dateTimer=useRef<ReturnType<typeof setTimeout>|null>(null),dateId=useId();
 incoming.current=value;
 const valueKey=JSON.stringify(value);
 // Keep rapid edits local until the latest navigation commits; Back/Forward restores the URL state.
 useEffect(()=>{if(!busy&&(!desired.current||desired.current===valueKey)){latest.current=value;setDraft(value);desired.current=null;}},[valueKey,busy]);
 useEffect(()=>{const restore=()=>{if(dateTimer.current){clearTimeout(dateTimer.current);dateTimer.current=null;}desired.current=null;latest.current=incoming.current;setDraft(incoming.current);};window.addEventListener("popstate",restore);return()=>{if(dateTimer.current)clearTimeout(dateTimer.current);window.removeEventListener("popstate",restore);};},[]);
 const dateError=coverageDateError(draft);
 const change=(patch:Partial<CoverageFilters>,dateEntry=false)=>{
  const next=changeCoverageFilters(latest.current,patch);if(JSON.stringify(next)===JSON.stringify(latest.current))return;
  // React may deliver both input and change for the same native date edit.
  // A duplicate event must not cancel the valid edit waiting to be applied.
  if(dateTimer.current){clearTimeout(dateTimer.current);dateTimer.current=null;}
  latest.current=next;desired.current=JSON.stringify(next);setDraft(next);
  if(!coverageDateError(next)){
   if(dateEntry)dateTimer.current=setTimeout(()=>{dateTimer.current=null;onChange(coverageQuery(next));},300);
   else onChange(coverageQuery(next));
  }
 };
 const flushDates=()=>{if(dateTimer.current){clearTimeout(dateTimer.current);dateTimer.current=null;if(!coverageDateError(latest.current))onChange(coverageQuery(latest.current));}};
 const reset=()=>{if(dateTimer.current){clearTimeout(dateTimer.current);dateTimer.current=null;}const next=onReset();latest.current=next;desired.current=JSON.stringify(next);setDraft(next);};
 const toggleType=(kind:CoverageKind,checked:boolean)=>change({types:checked?[...latest.current.types,kind]:latest.current.types.filter(type=>type!==kind)});
 return {draft,change,dateError,dateId,flushDates,reset,toggleType};
}
const periods:[string,string][]=[["7","7 days"],["30","30 days"],["90","90 days"],["365","12 months"],["all","All"]];

/** The prototype Global Watch bar: content type, topic and region dropdowns with a period switch. */
export function CoverageFilterBar({value,busy,onChange,onReset,topics,countries,total}:CoverageDraftProps&{topics:Topic[];countries:CoverageLocation[];total:number}){
 const {research}=useFeatures(),{draft,change}=useCoverageDraft({value,busy,onChange,onReset});
 const kinds=(Object.entries(coverageKinds) as [CoverageKind,string][]).filter(([kind])=>kind!=="research"||research);
 const topicList=coverageSelections(draft.topic),regionList=coverageSelections(draft.region);
 const shown=draft.types.filter(kind=>kind!=="research"||research),everyType=shown.length===kinds.length||!shown.length;
 const subtopic=topics.find(t=>t.slug===draft.topic)?.subtopics.find(s=>s.slug===draft.subtopic)?.name||draft.subtopic;
 const country=countries.find(c=>c.countryCode===draft.country)?.countryName||draft.country;
 const selects:SelectDef[]=[
  {key:"type",label:"Content type",multi:true,options:kinds.map(([,label])=>label)},
  {key:"topic",label:"Topic",multi:true,options:topics.map(t=>t.name)},
  {key:"region",label:"Region",multi:true,options:coverageRegions.map(r=>r.name)},
  // A subtopic or country arrives from a link or the map; it stays visible while applied.
  ...draft.subtopic?[{key:"subtopic",label:"Subtopic",options:[subtopic]}]:[],
  ...draft.country?[{key:"country",label:"Country",options:[country]}]:[],
 ];
 const state:FilterState={q:"",tog:{},sort:"",seg:periods.find(([key])=>key===draft.range)?.[1]||"",sel:{
  type:everyType?[]:kinds.filter(([kind])=>shown.includes(kind)).map(([,label])=>label),
  topic:topics.filter(t=>topicList.includes(t.slug)).map(t=>t.name),
  region:coverageRegions.filter(r=>regionList.includes(r.id)).map(r=>r.name),
  subtopic:draft.subtopic?[subtopic]:[],country:draft.country?[country]:[],
 }};
 const update=(next:FilterState)=>{
  const labels=next.sel.type||[],types=labels.length?kinds.filter(([,label])=>labels.includes(label)).map(([kind])=>kind):kinds.map(([kind])=>kind);
  const topic=topics.filter(t=>next.sel.topic?.includes(t.name)).map(t=>t.slug).join(",");
  const region=coverageRegions.filter(r=>next.sel.region?.includes(r.name)).map(r=>r.id).join(",");
  const patch:Partial<CoverageFilters>={types:everyType&&!labels.length?draft.types:types,range:periods.find(([,label])=>label===next.seg)?.[0]||draft.range};
  if(topic!==topicList.join(","))patch.topic=topic;
  if(region!==regionList.join(","))patch.region=region;
  if(draft.subtopic&&!next.sel.subtopic?.length)patch.subtopic="";
  if(draft.country&&!next.sel.country?.length)patch.country="";
  change(patch);
 };
 return <div aria-busy={busy||undefined}><FilterBar state={state} setState={update} selects={selects} segments={{label:"Period",options:periods.map(([,label])=>label)}} count={total} noun="pieces on the globe"/></div>;
}

/** Layer switches sit on the map itself. */
export function CoverageLayers({layers,onChange}:{layers:GlobeLayers;onChange:(layers:GlobeLayers)=>void}){
 const [open,setOpen]=useState(false),box=useRef<HTMLDivElement>(null),id=useId();
 useEffect(()=>{if(!open)return;const outside=(e:MouseEvent)=>{if(!box.current?.contains(e.target as Node))setOpen(false);};const key=(e:KeyboardEvent)=>{if(e.key==="Escape")setOpen(false);};document.addEventListener("mousedown",outside);document.addEventListener("keydown",key);return()=>{document.removeEventListener("mousedown",outside);document.removeEventListener("keydown",key);};},[open]);
 return <div className="coverage-layers" ref={box}>
  <button type="button" aria-expanded={open} aria-controls={open?id:undefined} onClick={()=>setOpen(!open)}><Layers size={18} aria-hidden/><span>Layers</span></button>
  {open&&<div id={id} className="coverage-layers-menu" role="group" aria-label="Map layers">{([["coverage","Our coverage"],["status","Status layer"],["borders","Country borders"]] as const).map(([key,label])=><label key={key}>{label}<input type="checkbox" checked={layers[key]} onChange={e=>onChange({...layers,[key]:e.target.checked})}/></label>)}</div>}
 </div>;
}
