'use client';
import {ArrowDownUp} from 'lucide-react';
import {useRouter} from 'next/navigation';
import type {ReactNode} from 'react';
import {PortalListSearch} from './PortalListSearch';

export function PortalListControls({path,query,kind,choices,advanced}:{
  path:string;query:string;kind:'articles'|'reports'|'research';
  choices:{value:string;label:string}[];advanced:ReactNode;
}) {
  const router = useRouter();
  const values = new URLSearchParams(query);
  const field = kind==='reports'?'category':'topic';
  const label = field==='topic'?'Topic':'Category';
  const currentSort=(values.get('sort')||'updated')+':'+(values.get('direction')||'desc');
  const sortOptions=[['updated:desc','Last updated'],['reads:desc','Most read'],['title:asc','Title A to Z']];
  function navigate(changes:Record<string,string>) {
    const params = new URLSearchParams(query);
    for(const [key,value] of Object.entries(changes)) value?params.set(key,value):params.delete(key);
    params.delete('page'); params.delete('family');
    router.replace(path+(params.size?'?'+params:''),{scroll:false});
  }
  const searchLabel=kind==='research'?'Search by title or ID':'Search my '+kind;
  return <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
    <div className="relative flex-1 min-w-[180px] lg:max-w-xs"><PortalListSearch variant="content" path={path} query={query} label={searchLabel} placeholder={searchLabel}/></div>
    <label className="hidden lg:inline-flex items-center h-10 px-3.5 rounded-full bg-canvas ring-1 ring-line text-sm font-medium text-ink-700">
      <span className="sr-only">{label}</span><select value={values.get(field)||''} className="max-w-44 bg-transparent" onChange={e=>navigate(field==='topic'?{topic:e.target.value,subtopic:''}:{category:e.target.value})}><option value="">{label}</option>{choices.map(choice=><option key={choice.value} value={choice.value}>{choice.label}</option>)}</select>
    </label>
    {advanced}
    <label className="ml-auto inline-flex items-center gap-2 h-11 sm:h-10 pl-3.5 pr-2 rounded-full bg-canvas ring-1 ring-line text-sm font-medium text-ink-700">
      <ArrowDownUp className="size-4 text-ink-400" aria-hidden/><span className="sr-only">Sort</span><select className="bg-transparent min-w-0 max-w-40" value={currentSort} onChange={e=>{const [sort,direction]=e.target.value.split(':');navigate({sort,direction});}}>
        {sortOptions.map(([key,text])=><option key={key} value={key}>{text}</option>)}
        {!sortOptions.some(([key])=>key===currentSort)&&<option value={currentSort}>{values.get('sort')} · {values.get('direction')==='asc'?'ascending':'descending'}</option>}
      </select>
    </label>
  </div>;
}
