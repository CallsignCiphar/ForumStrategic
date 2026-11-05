'use client';
import {useFeatures} from '@/components/FeaturesProvider';
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import {ChevronDown,Plus} from 'lucide-react';
import type {AccountUser} from '@/lib/auth-client';
/** Quick links reflect permissions; each destination still enforces them on the server. */
export function ContributorTools({user}:{user:AccountUser}){
 const {research}=useFeatures();
 const options=[['articles.submit','Write article','/portal/articles/new'],['research.submit','Submit research','/portal/research/new'],['reports.submit','Write report','/portal/reports/new'],['gallery.submit','Upload a photo','/portal/contributions/upload']].filter(([permission])=>(permission!=='research.submit'||research)&&user.permissions.includes(permission));
 const [open,setOpen]=useState(false),box=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(!open)return;const outside=(e:PointerEvent)=>{if(!box.current?.contains(e.target as Node))setOpen(false);};const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus();}};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);box.current?.querySelector<HTMLElement>('nav a')?.focus();return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key);};},[open]);
 if(!options.length)return null;
 const [,label,href]=options[0];
 return <div className="contributor-create" ref={box} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setOpen(false);}}>{options.length===1?<Link prefetch={false} className="btn btn-primary" href={href} aria-label={label} title={label}><Plus className="contributor-create-icon" size={18} aria-hidden/><span>{label}</span></Link>:<><button ref={trigger} type="button" className="btn btn-primary" aria-expanded={open} aria-controls="contributor-create-links" aria-label="Create a contribution" title="Create a contribution" onClick={()=>setOpen(value=>!value)}><Plus className="contributor-create-icon" size={18} aria-hidden/><span>{label}</span><ChevronDown className="contributor-create-chevron" size={14} aria-hidden/></button>{open&&<nav id="contributor-create-links" aria-label="Create a contribution">{options.map(([,name,path])=><Link prefetch={false} key={path} href={path} onClick={()=>setOpen(false)}>{name}</Link>)}</nav>}</>}</div>;
}
