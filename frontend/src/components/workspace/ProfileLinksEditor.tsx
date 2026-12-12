"use client";
import {useEffect,useId,useRef,useState} from 'react';
import {Globe,GraduationCap,Plus,Trash2} from 'lucide-react';
import {PROFILE_PLATFORMS,PROFILE_PLATFORM_KEYS,profileLinkProblem,type ProfileLink,type ProfilePlatform} from '../../../../shared/profile-links';
import {SocialGlyph} from '../SocialLinks';
const placeholders:Record<ProfilePlatform,string>={google_scholar:'https://scholar.google.com/citations?user=...',linkedin:'https://linkedin.com/in/yourname',x:'https://x.com/yourhandle',instagram:'https://instagram.com/yourhandle',facebook:'https://facebook.com/yourpage',youtube:'https://youtube.com/@yourchannel',other:'https://your-portfolio.com'};
function PlatformIcon({platform}:{platform:ProfilePlatform}){
 const className='size-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-700 pointer-events-none';
 if(platform==='google_scholar')return <GraduationCap className={className} aria-hidden/>;
 if(platform==='other')return <Globe className={className} aria-hidden/>;
 return <SocialGlyph platform={platform} className={className}/>;
}
/** Shared ordered editor in the supplied design: the server repeats all platform, HTTPS and duplicate checks. */
export function ProfileLinksEditor({initial=[],name='socialLinks',limit=6,minimum=0,platforms=PROFILE_PLATFORM_KEYS,legend='Social links',hint:hintText,error,disabled=false,onEdited,onChange,hideLegend=false}:{initial?:ProfileLink[];name?:string;limit?:number;minimum?:number;platforms?:readonly ProfilePlatform[];legend?:string;hint?:string;error?:string;disabled?:boolean;onEdited?:()=>void;onChange?:(value:ProfileLink[])=>void;hideLegend?:boolean}){
 const uid=useId(),next=useRef(initial.length||1),container=useRef<HTMLFieldSetElement>(null),add=useRef<HTMLButtonElement>(null),focus=useRef<string|null>(null),[rows,setRows]=useState(()=>(initial.length?initial:minimum?[{platform:platforms[0],url:''}]:[]).map((link,i)=>({...link,key:uid+'-'+i}))),[touched,setTouched]=useState<string[]>([]);
 const hint=uid+'-hint',errorId=uid+'-error',showServerError=!!error&&!rows.some(row=>touched.includes(row.key)&&row.url&&profileLinkProblem(row)===error);
 useEffect(()=>{for(const row of rows){const el=container.current?.querySelector<HTMLInputElement>(`[id="${row.key}-url"]`);el?.setCustomValidity(row.url?profileLinkProblem(row)||'':'');}if(focus.current){const el=document.getElementById(focus.current);(el||add.current)?.focus();focus.current=null;}},[rows]);
 const change=(value:typeof rows)=>{setRows(value);onChange?.(value.map(({platform,url})=>({platform,url})));onEdited?.();};
 return <fieldset ref={container} disabled={disabled} className="source-link-editor min-w-0 border-0 p-0 m-0" aria-describedby={[hint,showServerError?errorId:null].filter(Boolean).join(' ')}>
  <legend className={hideLegend?"sr-only":"text-sm font-semibold text-ink-800 p-0"}>{legend}{minimum>0&&<span aria-hidden className="text-danger-700 ml-0.5">*</span>}</legend>
  <p id={hint} className={hideLegend?"sr-only":"mt-1 text-[13px] text-ink-500"}>{hintText||(minimum?`Add at least ${minimum===1?'one profile':minimum+' profiles'}. Up to ${limit} links.`:`Optional. Up to ${limit} links.`)}</p>
  <input type="hidden" name={name} value={JSON.stringify(rows.map(({platform,url})=>({platform,url})))}/>
  <ol className={hideLegend?"space-y-3 list-none p-0 m-0":"mt-4 space-y-3"} role="list">{rows.map((row,i)=>{const local=touched.includes(row.key)&&row.url?profileLinkProblem(row):null,issue=local||error;return <li key={row.key} className="rounded-2xl bg-canvas/70 ring-1 ring-line p-3 sm:p-4">
   <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
    <label className="sr-only" htmlFor={row.key+'-platform'}>Platform for link {i+1}</label>
    <div className="relative sm:w-44 shrink-0"><PlatformIcon platform={row.platform}/>
     <select id={row.key+'-platform'} className="source-link-platform" value={row.platform} onChange={e=>change(rows.map((value,j)=>i===j?{...value,platform:e.target.value as ProfilePlatform}:value))}>{platforms.map(platform=><option key={platform} value={platform} disabled={platform!=='other'&&platform!==row.platform&&rows.some(r=>r.platform===platform)}>{PROFILE_PLATFORMS[platform]}</option>)}</select>
    </div>
    <label className="sr-only" htmlFor={row.key+'-url'}>Link {i+1}</label>
    <input id={row.key+'-url'} className="source-link-url" type="url" inputMode="url" data-profile-field={name} required={i<minimum||minimum===0} value={row.url} maxLength={1000} placeholder={placeholders[row.platform]} aria-invalid={!!issue||undefined} aria-describedby={[hint,local?row.key+'-error':error?errorId:null].filter(Boolean).join(' ')} onBlur={()=>setTouched(value=>[...value,row.key])} onChange={e=>change(rows.map((value,j)=>i===j?{...value,url:e.target.value.trim()}:value))}/>
    {rows.length>minimum&&<button type="button" className="self-end sm:self-auto size-12 shrink-0 grid place-items-center rounded-xl text-ink-500 hover:bg-white hover:text-danger-700" aria-label={'Remove '+PROFILE_PLATFORMS[row.platform]+' link '+(i+1)} onClick={()=>{focus.current=(rows[i-1]||rows[i+1])?.key+'-url';change(rows.filter((_,j)=>i!==j));}}><Trash2 className="size-5" aria-hidden/></button>}
   </div>
   {local&&<p id={row.key+'-error'} className="mt-2 text-[13px] text-danger-700" role="alert">{local}</p>}
  </li>;})}</ol>
  {rows.length<limit?<button ref={add} type="button" className="mt-3 h-12 w-full sm:w-auto px-5 rounded-full border-2 border-dashed border-brand-300 bg-white text-[14.5px] font-semibold text-brand-800 inline-flex items-center justify-center gap-2 hover:bg-brand-50" onClick={()=>{const key=uid+'-'+next.current++;focus.current=key+'-platform';change([...rows,{key,platform:platforms.find(p=>p!=='other'&&!rows.some(r=>r.platform===p))||'other',url:''}]);}}><Plus className="size-5" aria-hidden/>{rows.length?'Add another link':'Add a link'}<span className="text-ink-400 font-normal tabular-nums" aria-live="polite">({rows.length} of {limit})</span></button>:<p className="mt-3 text-[13px] text-ink-500" role="status">You have added the maximum of {limit} links.</p>}
  {showServerError&&<p id={errorId} className="text-[13px] text-danger-700 mt-2" role="alert">{error}</p>}
 </fieldset>;
}
