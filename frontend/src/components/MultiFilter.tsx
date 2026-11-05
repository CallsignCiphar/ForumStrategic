"use client";
import {useEffect,useId,useRef,useState} from 'react';
import {ChevronDown,Search} from 'lucide-react';
import './multi-filter.css';
type Option={value:string;label:string};
/** Native top-layer popovers keep checkbox focus order and never clip inside a filter grid. */
export function MultiFilter({label,name,options,selected,onChange,searchable=false,emptyLabel,allSelectedLabel}:{label:string;name:string;options:Option[];selected:string[];onChange:(values:string[])=>void;searchable?:boolean;emptyLabel?:string;allSelectedLabel?:string}){
 const id=useId(),trigger=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null),[open,setOpen]=useState(false),[search,setSearch]=useState(''),[position,setPosition]=useState({top:160,left:16,width:300,maxHeight:420});
 function align(){const rect=trigger.current?.getBoundingClientRect();if(!rect)return;const width=Math.min(320,innerWidth-32),below=innerHeight-rect.bottom-16,above=rect.top-16,height=Math.min(420,Math.max(120,Math.max(below,above)),panel.current?.scrollHeight||420);setPosition({width,maxHeight:height,left:Math.max(16,Math.min(rect.left,innerWidth-width-16)),top:below>=Math.min(240,height)?rect.bottom+8:Math.max(16,rect.top-height-8)});}
 useEffect(()=>{if(!open)return;align();window.addEventListener('resize',align);window.addEventListener('scroll',align,true);return()=>{window.removeEventListener('resize',align);window.removeEventListener('scroll',align,true);};},[open,search]);
 const chosen=options.filter(o=>selected.includes(o.value)),summary=allSelectedLabel&&selected.length===options.length?allSelectedLabel:selected.length===1?(chosen[0]?.label||'1 selected'):selected.length+' selected';
 const allLabel=label==='Country'?'All countries':label==='Type'?'All types':label==='Topic'?'All topics':'All regions';
 return <div className="public-multi-filter"><span id={id+'-label'}>{label}</span><button className="public-multi-trigger" type="button" ref={trigger} popoverTarget={id} aria-haspopup="dialog" aria-expanded={open} aria-labelledby={id+'-label '+id+'-summary'} onClick={align}><span id={id+'-summary'}>{selected.length?summary:(emptyLabel||allLabel)}</span><ChevronDown size={16} aria-hidden/></button>
 <div id={id} popover="auto" role="dialog" aria-label={'Filter by '+label.toLowerCase()} tabIndex={-1} className="public-multi-panel" ref={panel} style={position} onToggle={()=>{const visible=panel.current?.matches(':popover-open')===true;setOpen(visible);if(visible){align();panel.current?.focus();}}}>
  <div className="public-multi-heading"><strong>{label}</strong><button type="button" onClick={()=>onChange([])} disabled={!selected.length}>Clear</button></div>
  {searchable&&<label className="public-multi-search"><span className="sr-only">Search {label.toLowerCase()} options</span><Search size={16} aria-hidden/><input type="search" value={search} maxLength={100} placeholder={'Find a '+label.toLowerCase()} onChange={e=>setSearch(e.target.value)}/></label>}
  <fieldset><legend className="sr-only">Choose {label.toLowerCase()} filters</legend>{options.filter(o=>!search||o.label.toLowerCase().includes(search.trim().toLowerCase())).map(option=><label className="public-multi-option" key={option.value}><input name={name} type="checkbox" value={option.value} checked={selected.includes(option.value)} onChange={e=>onChange(e.target.checked?[...selected,option.value]:selected.filter(v=>v!==option.value))}/><span>{option.label}</span></label>)}{options.every(o=>search&&!o.label.toLowerCase().includes(search.trim().toLowerCase()))&&<p className="public-multi-empty">No options match this search.</p>}</fieldset>
 </div></div>;
}
