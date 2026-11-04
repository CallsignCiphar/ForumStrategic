"use client";
import {useId,useRef,useState} from "react";
import {Search} from "lucide-react";
import {groupGlobeStatuses} from "@/lib/coverage";
import type {CoveragePoint,GlobeStatusEntry} from "@psf/contracts";
/** Search published coverage and saved active assessments; never invent country briefs. */
export function CoverageCountrySearch({points,statuses,onSelect,onStatus}:{points:CoveragePoint[];statuses:GlobeStatusEntry[];onSelect:(id:string)=>void;onStatus:(id:string)=>void}){
 const [query,setQuery]=useState(""),[open,setOpen]=useState(false),id=useId(),results=useRef<HTMLUListElement>(null),input=useRef<HTMLInputElement>(null),returningFocus=useRef(false);
 const covered=new Set(points.map(point=>point.countryCode)),statusCountries=new Map<string,GlobeStatusEntry>();
 for(const group of groupGlobeStatuses(statuses)){const entry=group.find(entry=>!entry.regionName)||group[0];if(!covered.has(entry.country.countryCode))statusCountries.set(entry.country.countryCode,entry);}
 const options=[...points.map(point=>({id:point.id,name:point.name,countryName:point.countryName,count:point.count,kind:"coverage" as const})),...Array.from(statusCountries.values()).map(entry=>({id:entry.id,name:entry.country.name,countryName:entry.country.countryName,count:null,kind:"status" as const}))];
 const matches=options.filter(point=>(point.countryName+" "+point.name).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).slice(0,8);
 const choose=(point:typeof options[number])=>{setOpen(false);setQuery("");if(point.kind==="coverage")onSelect(point.id);else onStatus(point.id);};
 return <div className="coverage-country-search" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setOpen(false);}} onKeyDown={event=>{if(event.key==="Escape"&&open){event.preventDefault();event.stopPropagation();setOpen(false);returningFocus.current=document.activeElement!==input.current;input.current?.focus();}}}>
  <label><span className="sr-only">Search a country</span><Search size={16} aria-hidden/><input ref={input} type="search" autoComplete="off" maxLength={100} placeholder="Search a country" value={query} aria-controls={open?id:undefined} aria-expanded={open} onFocus={()=>{if(returningFocus.current){returningFocus.current=false;return;}setOpen(true);}} onChange={event=>{setQuery(event.target.value);setOpen(true);}} onKeyDown={event=>{if(event.key==="Enter"&&matches.length===1){event.preventDefault();choose(matches[0]);return;}if(event.key==="ArrowDown"&&matches.length){event.preventDefault();results.current?.querySelector<HTMLButtonElement>("button")?.focus();}}}/></label>
  {open&&<ul id={id} ref={results} className="coverage-country-matches" aria-label="Matching locations">{matches.map(point=><li key={point.id}><button type="button" onClick={()=>choose(point)} onKeyDown={event=>{if(event.key!=="ArrowDown"&&event.key!=="ArrowUp")return;event.preventDefault();const buttons=Array.from(results.current?.querySelectorAll<HTMLButtonElement>("button")||[]),index=buttons.indexOf(event.currentTarget);if(event.key==="ArrowUp"&&index===0)input.current?.focus();else buttons[(index+(event.key==="ArrowDown"?1:-1)+buttons.length)%buttons.length]?.focus();}}><span>{point.countryName}{point.name!==point.countryName&&<small>{point.name}</small>}</span><span>{point.count===null?"Status brief":point.count+" "+(point.count===1?"item":"items")}</span></button></li>)}{!matches.length&&<li className="coverage-country-no-match" role="status">No locations match. Try another country or change the filters.</li>}</ul>}
 </div>;
}
