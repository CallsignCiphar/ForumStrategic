"use client";
import Link from 'next/link';
import {MultiFilter} from '@/components/MultiFilter';
import {NEWSROOM_TYPES} from '../../../../shared/newsroom-types';
import {useEffect,useRef,useState,useTransition} from 'react';
import {useRouter} from 'next/navigation';
import type {CoverageLocation,Topic} from '@psf/contracts';
import {coverageRegions} from '@/lib/coverage';
import {NEWSROOM_RANGES,newsroomDateError,newsroomParams,type NewsroomQuery} from '../../../../shared/newsroom-filters';
export type {NewsroomQuery} from '../../../../shared/newsroom-filters';

export function NewsroomFilters({query,countries,topics}:{query:NewsroomQuery;countries:CoverageLocation[];topics:Topic[]}){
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
 return <form method="get" className="publication-filters newsroom-public-filters" role="search" aria-label="Search the newsroom" aria-busy={pending} onSubmit={e=>{e.preventDefault();apply(latest.current);}}>
  <label className="newsroom-filter-search">Search updates<input name="q" type="search" value={value.q||''} maxLength={100} placeholder="Search the newsroom" onChange={e=>change({q:e.target.value},true)}/></label>
  <MultiFilter label="Region" name="region" selected={(value.region||'').split(',').filter(Boolean)} options={coverageRegions.map(r=>({value:r.id,label:r.name}))} onChange={v=>change({region:v.join(',')})}/>
  <MultiFilter label="Country" name="country" searchable selected={(value.country||'').split(',').filter(Boolean)} options={countries.filter(c=>!value.region||value.region.split(',').includes(c.region)).map(c=>({value:c.countryCode||c.id,label:c.name}))} onChange={v=>change({country:v.join(',')})}/>
  <MultiFilter label="Topic" name="topic" selected={(value.topic||'').split(',').filter(Boolean)} options={topics.map(t=>({value:t.slug,label:t.name}))} onChange={v=>change({topic:v.join(',')})}/>
  <MultiFilter label="Type" name="type" selected={(value.type||'').split(',').filter(Boolean)} options={NEWSROOM_TYPES.map(t=>({value:t,label:t}))} onChange={v=>change({type:v.join(',')})}/>
  <label>Date range<select name="range" value={value.range||'all'} onChange={e=>change({range:e.target.value})}>{NEWSROOM_RANGES.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
  {custom&&<><label>From (PKT)<input type="date" name="from" required value={value.from||''} max={value.to||undefined} onInput={e=>change({from:e.currentTarget.value})} onChange={e=>change({from:e.target.value})} aria-describedby="newsroom-date-hint"/></label><label>Through (PKT)<input type="date" name="to" required value={value.to||''} min={value.from||undefined} onInput={e=>change({to:e.currentTarget.value})} onChange={e=>change({to:e.target.value})} aria-invalid={!!error&&!!value.to} aria-describedby="newsroom-date-hint"/></label></>}
  <label className="newsroom-breaking-filter"><input type="checkbox" name="breaking" value="true" checked={value.breaking==='true'} onChange={e=>change({breaking:e.target.checked?'true':''})}/>Breaking only</label>
  <div className="newsroom-filter-buttons"><Link href="/newsroom" className="btn btn-outline" onClick={()=>{if(timer.current)clearTimeout(timer.current);desired.current='';latest.current={range:'all'};setValue(latest.current);setError('');}}>Clear filters</Link></div>
  <p id="newsroom-date-hint" className={error?'newsroom-filter-notice':'sr-only'} role="status">{error||(pending?'Updating newsroom results…':'Filters update results automatically. Calendar dates use Pakistan Standard Time.')}</p>
  <noscript><button className="btn btn-primary">Update results</button></noscript>
 </form>;
}
