"use client";
import {useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import type {CoverageFilters,CoverageKind,CoverageLocation,Topic} from "@psf/contracts";
import {coverageKinds,coverageRegions,type GlobeLayers} from "@/lib/coverage";
export function CoverageFilterForm({value,topics,countries,busy,onApply,onClose,layers}:{value:CoverageFilters;topics:Topic[];countries:CoverageLocation[];busy:boolean;onApply:(q:URLSearchParams)=>void;onClose?:()=>void;layers:GlobeLayers}){
 const [topic,setTopic]=useState(value.topic),[region,setRegion]=useState(value.region),[country,setCountry]=useState(value.country),[range,setRange]=useState(value.range),[from,setFrom]=useState(value.from),[to,setTo]=useState(value.to);
 return <form className="coverage-filter-form" onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget),q=new URLSearchParams({range,types:data.getAll("types").join(","),layers:data.getAll("layers").join(",")});for(const name of ["topic","subtopic","region","country","from","to"]){const entry=data.get(name);if(typeof entry==="string"&&entry)q.set(name,entry);}onApply(q);}}>
 <div className="coverage-filter-body"><fieldset><legend>Content type</legend>{Object.entries(coverageKinds).map(([key,label])=><label className="coverage-check" key={key}><input type="checkbox" name="types" value={key} defaultChecked={value.types.includes(key as CoverageKind)}/><span>{label}</span></label>)}</fieldset>
 <label>Topic<select name="topic" value={topic} onChange={e=>setTopic(e.target.value)}><option value="">All topics</option>{topics.map(t=><option key={t.slug} value={t.slug}>{t.name}</option>)}</select></label>
 {topic&&<label>Subtopic<select name="subtopic" key={topic} defaultValue={topic===value.topic?value.subtopic:""}><option value="">All subtopics</option>{topics.find(t=>t.slug===topic)?.subtopics.map(s=><option key={s.slug} value={s.slug}>{s.name}</option>)}</select></label>}
 <label>Publication period<select name="range" value={range} onChange={e=>setRange(e.target.value)}>{[["7","Last 7 days"],["30","Last 30 days"],["90","Last 90 days"],["365","Last 12 months"],["all","All time"],["custom","Custom dates"]].map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
 {range==="custom"&&<><label>From (PKT)<input name="from" type="date" required value={from} onChange={e=>setFrom(e.target.value)} max={to||undefined}/></label><label>Through (PKT)<input name="to" type="date" required value={to} onChange={e=>setTo(e.target.value)} min={from||undefined}/></label></>}
 <label>Region<select name="region" value={region} onChange={e=>{setRegion(e.target.value);setCountry("");}}><option value="">All regions</option>{coverageRegions.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
 <label>Country<select name="country" value={country} onChange={e=>setCountry(e.target.value)}><option value="">All countries</option>{countries.filter(c=>!region||c.region===region).map(c=><option key={c.id} value={c.countryCode}>{c.countryName}</option>)}</select></label><fieldset><legend>Map layers</legend>{([["coverage","PSF Coverage"],["status","Status layer"],["borders","Country borders"]] as const).map(([key,label])=><label className="coverage-check" key={key}><input type="checkbox" name="layers" value={key} defaultChecked={layers[key]}/><span>{label}</span></label>)}</fieldset></div>
 <div className="coverage-filter-actions">{onClose&&<button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>}<button type="submit" className="btn btn-primary" disabled={busy}>{busy?"Updating…":"Apply filters"}</button><button type="button" className="text-button" disabled={busy} onClick={()=>onApply(new URLSearchParams())}>Reset filters</button></div>
 </form>;
}
export function CoverageFilterDialog({children,onClose}:{children:React.ReactNode;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null,d=dialog.current,overflow=document.body.style.overflow;document.body.style.overflow="hidden";d?.showModal();d?.querySelector<HTMLButtonElement>('button[type=button]')?.focus();return()=>{d?.close();document.body.style.overflow=overflow;if(previous?.isConnected)previous.focus();};},[]);
 return createPortal(<dialog className="coverage-filter-dialog" ref={dialog} aria-labelledby="coverage-filter-title" onCancel={e=>{e.preventDefault();onClose();}}><h2 id="coverage-filter-title">Filter coverage</h2>{children}</dialog>,document.body);
}
