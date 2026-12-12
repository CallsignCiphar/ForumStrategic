'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {ComponentType,SVGProps} from 'react';

type IconComponent=ComponentType<SVGProps<SVGSVGElement>&{size?:number|string;strokeWidth?:number|string}>;
/** Icons the site already uses for its desks, labels and sections come first. The full library follows. */
const USED=['Shield','ShieldCheck','Swords','Crosshair','Target','Plane','Rocket','Satellite','Radar','Anchor','Ship','Radio','Globe2','Globe','Map','Compass','Landmark','Scale','Gavel','Flag','Users','UsersRound','History','Hourglass','BookOpen','Newspaper','ScrollText','FileText','GraduationCap','Atom','Cpu','Network','Flame','Zap','Fuel','Banknote','TrendingUp','Building2','Handshake','Eye','Lock','Siren','Binoculars','Telescope','Camera','Mic','Mountain','Waves','Sailboat','Orbit','Layers','Share2'];
const ICON_COLOUR='#0b4a26';

async function toPng(svg:SVGSVGElement){
 const clone=svg.cloneNode(true) as SVGSVGElement;
 clone.setAttribute('width','96');clone.setAttribute('height','96');clone.setAttribute('stroke',ICON_COLOUR);clone.setAttribute('xmlns','http://www.w3.org/2000/svg');
 const url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(clone));
 const image=await new Promise<HTMLImageElement>((resolve,reject)=>{const el=new Image();el.onload=()=>resolve(el);el.onerror=()=>reject(Error('The icon could not be drawn.'));el.src=url;});
 const canvas=document.createElement('canvas');canvas.width=96;canvas.height=96;
 const context=canvas.getContext('2d');if(!context)throw Error('The icon could not be drawn.');
 context.drawImage(image,0,0,96,96);
 return await new Promise<File>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(new File([blob],'icon.png',{type:'image/png'})):reject(Error('The icon could not be drawn.')),'image/png'));
}

/** Pick a category icon from the full Lucide library. The icon is saved as the same 96 px PNG an upload would give. */
export function IconLibraryPicker({endpoint,disabled,onBusy,onPicked}:{endpoint:string;disabled:boolean;onBusy:(busy:boolean)=>void;onPicked:(media:any)=>void}){
 const [open,setOpen]=useState(false),[icons,setIcons]=useState<Record<string,IconComponent>|null>(null),[query,setQuery]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const grid=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(!open||icons)return;let live=true;import('lucide-react').then(m=>{if(live)setIcons(m.icons as unknown as Record<string,IconComponent>);}).catch(()=>setError('The icon library could not be loaded.'));return()=>{live=false;};},[open,icons]);
 const names=useMemo(()=>{
  if(!icons)return [];
  const all=Object.keys(icons),needle=query.trim().toLowerCase().replace(/\s+/g,'');
  if(!needle)return [...USED.filter(n=>icons[n]),...all.filter(n=>!USED.includes(n))].slice(0,200);
  return all.filter(n=>n.toLowerCase().includes(needle)).slice(0,200);
 },[icons,query]);
 async function choose(name:string,button:HTMLButtonElement){
  const svg=button.querySelector('svg');if(!svg||busy)return;
  setBusy(true);onBusy(true);setError('');
  try{
   const form=new FormData();form.set('file',await toPng(svg));form.set('kind','topic-icon');form.set('alt',name.replace(/([a-z])([A-Z0-9])/g,'$1 $2')+' icon');form.set('caption','');form.set('credit','PSF icon library');form.set('edits','{}');
   const response=await fetch(endpoint,{method:'POST',body:form,credentials:'same-origin'}),body=await response.json().catch(()=>null);
   if(!response.ok)throw Error(body?.error?.message||'The icon could not be saved. Please try again.');
   onPicked(body.media??body);setOpen(false);
  }catch(e){setError((e as Error).message);}finally{setBusy(false);onBusy(false);}
 }
 return <div className="taxonomy-icon-library">
  <button type="button" className="btn btn-outline" disabled={disabled||busy} aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?'Close icon library':'Choose from icon library'}</button>
  {open&&<div className="taxonomy-icon-panel" role="group" aria-label="Icon library">
   <input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search icons, for example shield, plane, globe" aria-label="Search icons" autoComplete="off"/>
   {error&&<p role="alert" className="auth-error">{error}</p>}
   {!icons&&!error&&<p role="status">Loading icons…</p>}
   <div ref={grid} className="taxonomy-icon-grid">{icons&&names.map(name=>{const Icon=icons[name];return <button key={name} type="button" title={name} aria-label={name} disabled={busy} onClick={e=>void choose(name,e.currentTarget)}><Icon size={26} strokeWidth={1.75}/></button>;})}</div>
   {icons&&!names.length&&<p>No icons match “{query}”.</p>}
   <small>{query?'Showing matches.':'Icons used on the site come first. Search to find any other icon.'} The chosen icon is saved as a 96 px image.</small>
  </div>}
 </div>;
}
