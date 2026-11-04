"use client";
import {MultiFilter} from "@/components/MultiFilter";
import {useFeatures} from '@/components/FeaturesProvider';
import {trapModalTab} from '@/lib/modal-focus';
import {useEffect,useId,useRef,useState} from "react";
import {createPortal} from "react-dom";
import type {CoverageFilters,CoverageKind,CoverageLocation,Topic} from "@psf/contracts";
import {changeCoverageFilters,coverageDateError,coverageKinds,coverageQuery,coverageRegions,type GlobeLayers} from "@/lib/coverage";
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
export function CoverageQuickFilters({value,busy,onChange,onReset,onOpen,topics,total}:CoverageDraftProps&{onOpen:()=>void;topics:Topic[];total:number}){
 const {research}=useFeatures(),{draft,change,reset}=useCoverageDraft({value,busy,onChange,onReset});
 const types=Object.entries(coverageKinds).filter(([kind])=>kind!=="research"||research).map(([value,label])=>({value,label}));
 return <div className="coverage-quick-filters" role="group" aria-label="Quick coverage filters">
  <div className="coverage-quick-selects">
   <MultiFilter label="Content type" name="types" options={types} selected={draft.types.filter(kind=>kind!=="research"||research)} emptyLabel="None selected" allSelectedLabel="All types" onChange={types=>change({types:types as CoverageKind[]})}/>
   <label>Topic<select name="topic" value={draft.topic} onChange={e=>change({topic:e.target.value})}><option value="">All topics</option>{topics.map(topic=><option key={topic.slug} value={topic.slug}>{topic.name}</option>)}</select></label>
   <label>Region<select name="region" value={draft.region} onChange={e=>change({region:e.target.value})}><option value="">All regions</option>{coverageRegions.map(region=><option key={region.id} value={region.id}>{region.name}</option>)}</select></label>
   <button className="btn btn-outline coverage-all-filters" type="button" onClick={onOpen}>All filters</button>
  </div>
  <div className="coverage-quick-footer"><fieldset className="coverage-periods"><legend>Publication period</legend>{[["7","7 days"],["30","30 days"],["90","90 days"],["365","12 months"],["all","All time"]].map(([value,label])=><button type="button" key={value} aria-pressed={draft.range===value} onClick={()=>change({range:value})}>{label}</button>)}<button type="button" aria-pressed={draft.range==="custom"} onClick={()=>{change({range:"custom"});onOpen();}}>Custom dates</button></fieldset><p role="status">{busy?"Updating coverage…":`${total} published ${total===1?"item":"items"}`}</p><button type="button" className="text-button" onClick={reset}>Reset filters</button></div>
 </div>;
}
export function CoverageFilterForm({value,topics,countries,busy,onChange,onLayers,onReset,onClose,layers,total}:{value:CoverageFilters;topics:Topic[];countries:CoverageLocation[];busy:boolean;onChange:(q:URLSearchParams)=>void;onLayers:(layers:GlobeLayers)=>void;onReset:()=>CoverageFilters;onClose?:()=>void;layers:GlobeLayers;total:number}){
 const {research}=useFeatures();
 const {draft,change,dateError,dateId,flushDates,reset,toggleType}=useCoverageDraft({value,busy,onChange,onReset});
 return <form className="coverage-filter-form" onSubmit={e=>e.preventDefault()} onKeyDown={e=>{if(e.key==="Escape")flushDates();}}>
 <div className="coverage-filter-body"><p className="coverage-filter-help">Filters update automatically.</p>
 <fieldset><legend>Content type</legend>{Object.entries(coverageKinds).filter(([key])=>key!=="research"||research).map(([key,label])=><label className="coverage-check" key={key}><input type="checkbox" name="types" value={key} checked={draft.types.includes(key as CoverageKind)} onChange={e=>toggleType(key as CoverageKind,e.target.checked)}/><span>{label}</span></label>)}</fieldset>
 <label>Topic<select name="topic" value={draft.topic} onChange={e=>change({topic:e.target.value})}><option value="">All topics</option>{topics.map(t=><option key={t.slug} value={t.slug}>{t.name}</option>)}</select></label>
 {draft.topic&&<label>Subtopic<select name="subtopic" value={draft.subtopic} onChange={e=>change({subtopic:e.target.value})}><option value="">All subtopics</option>{topics.find(t=>t.slug===draft.topic)?.subtopics.map(s=><option key={s.slug} value={s.slug}>{s.name}</option>)}</select></label>}
 <label>Publication period<select name="range" value={draft.range} onChange={e=>change({range:e.target.value})}>{[["7","Last 7 days"],["30","Last 30 days"],["90","Last 90 days"],["365","Last 12 months"],["all","All time"],["custom","Custom dates"]].map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
 {draft.range==="custom"&&<><label>From (PKT)<input name="from" type="date" required value={draft.from} aria-describedby={dateError?dateId:undefined} aria-invalid={!!draft.from&&!!dateError} onInput={e=>change({from:e.currentTarget.value},true)} onChange={e=>change({from:e.target.value},true)} onBlur={flushDates} max={draft.to||undefined}/></label><label>Through (PKT)<input name="to" type="date" required value={draft.to} aria-describedby={dateError?dateId:undefined} aria-invalid={!!draft.to&&!!dateError} onInput={e=>change({to:e.currentTarget.value},true)} onChange={e=>change({to:e.target.value},true)} onBlur={flushDates} min={draft.from||undefined}/></label>{dateError&&<p id={dateId} className="coverage-filter-help" role="status">{dateError}</p>}</>}
 <label>Region<select name="region" value={draft.region} onChange={e=>change({region:e.target.value})}><option value="">All regions</option>{coverageRegions.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
 <label>Country<select name="country" value={draft.country} onChange={e=>change({country:e.target.value})}><option value="">All countries</option>{countries.filter(c=>!draft.region||c.region===draft.region).map(c=><option key={c.id} value={c.countryCode}>{c.countryName}</option>)}</select></label>
 <fieldset><legend>Map layers</legend>{([["coverage","PSF Coverage"],["status","Status layer"],["borders","Country borders"]] as const).map(([key,label])=><label className="coverage-check" key={key}><input type="checkbox" name="layers" value={key} checked={layers[key]} onChange={e=>onLayers({...layers,[key]:e.target.checked})}/><span>{label}</span></label>)}</fieldset></div>
 <div className="coverage-filter-actions"><p className="coverage-filter-feedback" role="status">{busy?"Updating coverage…":`${total} published ${total===1?"item":"items"}`}</p>{onClose&&<button type="button" className="btn btn-primary" onClick={()=>{flushDates();onClose();}}>Done</button>}<button type="button" className="text-button" onClick={reset}>Reset filters</button></div>
 </form>;
}
export function CoverageFilterDialog({children,onClose}:{children:React.ReactNode;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null,d=dialog.current,overflow=document.body.style.overflow;document.body.style.overflow="hidden";d?.showModal();d?.querySelector<HTMLButtonElement>('button[type=button]')?.focus();return()=>{d?.close();document.body.style.overflow=overflow;const target=previous?.isConnected&&previous.getClientRects().length?previous:Array.from(document.querySelectorAll<HTMLElement>(".coverage-desktop-filters button,.coverage-desktop-filters select")).find(element=>element.getClientRects().length)||document.querySelector<HTMLElement>(".coverage-view-switch button[aria-pressed=true]");target?.focus({preventScroll:true});};},[]);
 return createPortal(<dialog onKeyDown={e=>trapModalTab(e.currentTarget,e.nativeEvent)} className="coverage-filter-dialog" ref={dialog} aria-labelledby="coverage-filter-title" onCancel={e=>{e.preventDefault();onClose();}}><h2 id="coverage-filter-title">Filter coverage</h2>{children}</dialog>,document.body);
}
