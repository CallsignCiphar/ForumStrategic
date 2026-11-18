"use client";
import Link from 'next/link';
import {CalendarDays, ChevronDown, Search, SlidersHorizontal} from 'lucide-react';
import {MultiFilter} from '@/components/MultiFilter';
import {NEWSROOM_TYPES} from '../../../../shared/newsroom-types';
import {useEffect,useRef,useState,useTransition} from 'react';
import {useRouter} from 'next/navigation';
import type {CoverageLocation,Topic} from '@psf/contracts';
import {coverageRegions} from '@/lib/coverage';
import {NEWSROOM_RANGES,newsroomDateError,newsroomParams,type NewsroomQuery} from '../../../../shared/newsroom-filters';
export type {NewsroomQuery} from '../../../../shared/newsroom-filters';

export function NewsroomFilters({query,countries,topics,count,lastUpdated}:{query:NewsroomQuery;countries:CoverageLocation[];topics:Topic[];count?:number;lastUpdated?:string|null}){
 const [expanded,setExpanded]=useState(false);
 const [value,setValue]=useState<NewsroomQuery>(()=>({...query,range:query.range||(query.from||query.to?'custom':'all')})),[error,setError]=useState(''),[pending,startTransition]=useTransition();
 const router=useRouter(),timer=useRef<ReturnType<typeof setTimeout>|null>(null),desired=useRef<string|null>(null),latest=useRef(value);
 const signature=newsroomParams(query).toString();
 useEffect(()=>{if(desired.current!==null&&desired.current!==signature)return;desired.current=null;const next={...query,range:query.range||(query.from||query.to?'custom':'all')};latest.current=next;setValue(next);setError('');},[signature]);
 useEffect(()=>{const back=()=>{desired.current=null;if(timer.current)clearTimeout(timer.current);};window.addEventListener('popstate',back);return()=>{window.removeEventListener('popstate',back);if(timer.current)clearTimeout(timer.current);};},[]);
 function apply(next:NewsroomQuery,debounce=false){
  latest.current=next;setValue(next);if(timer.current)clearTimeout(timer.current);const message=newsroomDateError(next);setError(message);if(message){desired.current='__incomplete_calendar__';return;}
  const params=newsroomParams({...next,page:undefined}),key=params.toString();desired.current=key;
  const navigate=()=>startTransition(()=>router.replace('/newsroom'+(key?'?'+key:''),{scroll:false}));
  if(debounce)timer.current=setTimeout(navigate,300);else navigate();
 }
 function change(patch:Partial<NewsroomQuery>,debounce=false){if(Object.entries(patch).every(([key,v])=>latest.current[key as keyof NewsroomQuery]===v))return;const next={...latest.current,...patch,page:undefined};if(patch.region!==undefined)next.country='';if(patch.range&&patch.range!=='custom'){next.from='';next.to='';}apply(next,debounce);}
 const custom=value.range==='custom';
 const active=Boolean(value.region||value.country||value.topic||value.type||value.breaking||value.range&&value.range!=='all');
 const rangeLabel=value.range==='all'?'All time':NEWSROOM_RANGES.find(([key])=>key===value.range)?.[1]||'Date range';
 return <form method="get" className="card newsroom-source-filters" role="search" aria-label="Search the newsroom" aria-busy={pending} onSubmit={e=>{e.preventDefault();apply(latest.current);}}>
  <div className="newsroom-source-filter-head">
   <label className="newsroom-source-filter-search"><span className="sr-only">Search updates</span><Search size={16} aria-hidden/><input name="q" type="search" value={value.q||''} maxLength={100} placeholder="Search the newsroom" onChange={e=>change({q:e.target.value},true)}/></label>
   <button type="button" className="newsroom-filter-mobile-toggle" aria-expanded={expanded} aria-controls="newsroom-source-filter-controls" onClick={()=>setExpanded(!expanded)}><SlidersHorizontal size={16} aria-hidden/>Filters</button>
  </div>
  <div className="newsroom-source-filter-controls" id="newsroom-source-filter-controls" data-expanded={expanded||undefined}>
   <label className="newsroom-source-date"><span className="sr-only">Date range</span><CalendarDays size={16} aria-hidden/><span>{rangeLabel}</span><ChevronDown size={16} aria-hidden/><select name="range" value={value.range||'all'} onChange={e=>change({range:e.target.value})}>{NEWSROOM_RANGES.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
   <MultiFilter label="Region" name="region" emptyLabel="Region" selected={(value.region||'').split(',').filter(Boolean)} options={coverageRegions.map(r=>({value:r.id,label:r.name}))} onChange={v=>change({region:v.join(',')})}/>
   <MultiFilter label="Country" name="country" emptyLabel="Country" searchable selected={(value.country||'').split(',').filter(Boolean)} options={countries.filter(c=>!value.region||value.region.split(',').includes(c.region)).map(c=>({value:c.countryCode||c.id,label:c.name}))} onChange={v=>change({country:v.join(',')})}/>
   <MultiFilter label="Topic" name="topic" emptyLabel="Topic" selected={(value.topic||'').split(',').filter(Boolean)} options={topics.map(t=>({value:t.slug,label:t.name}))} onChange={v=>change({topic:v.join(',')})}/>
   <MultiFilter label="Type" name="type" emptyLabel="Type" selected={(value.type||'').split(',').filter(Boolean)} options={NEWSROOM_TYPES.map(t=>({value:t,label:t}))} onChange={v=>change({type:v.join(',')})}/>
   <label className="newsroom-source-breaking"><input type="checkbox" role="switch" name="breaking" value="true" checked={value.breaking==='true'} onChange={e=>change({breaking:e.target.checked?'true':''})}/><span>Breaking only</span></label>
   {custom&&<div className="newsroom-source-custom-dates"><label>From (PKT)<input type="date" name="from" required value={value.from||''} max={value.to||undefined} onInput={e=>change({from:e.currentTarget.value})} onChange={e=>change({from:e.target.value})} aria-describedby="newsroom-date-hint"/></label><label>Through (PKT)<input type="date" name="to" required value={value.to||''} min={value.from||undefined} onInput={e=>change({to:e.currentTarget.value})} onChange={e=>change({to:e.target.value})} aria-invalid={!!error&&!!value.to} aria-describedby="newsroom-date-hint"/></label></div>}
  </div>
  {(count!==undefined||active||value.q)&&<div className="newsroom-source-filter-summary">{count!==undefined&&<span role="status"><strong>{count}</strong> {count===1?'update':'updates'}</span>}
   {(active||value.q)&&<Link href="/newsroom" onClick={()=>{if(timer.current)clearTimeout(timer.current);desired.current='';latest.current={range:'all'};setValue(latest.current);setError('');}}>Clear filters</Link>}
   {lastUpdated&&<time className="sr-only" dateTime={lastUpdated}>Last updated {lastUpdated}</time>}
  </div>}
  <p id="newsroom-date-hint" className={error?'newsroom-filter-notice':'sr-only'} role="status">{error||(pending?'Updating newsroom results…':'Filters update results automatically. Calendar dates use Pakistan Standard Time.')}</p>
  <noscript><button className="btn btn-primary">Update results</button></noscript>
 </form>;
}
