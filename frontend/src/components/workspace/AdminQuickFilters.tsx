'use client';
import {useEffect,useRef,useState,useTransition,type ReactNode} from 'react';
import {usePathname,useRouter,useSearchParams} from 'next/navigation';
import {ArrowDownUp,Search} from 'lucide-react';

type Option = readonly [value:string,label:string];
export type AdminQuickFilter = {name:string; label:string; options:readonly Option[]};
export type AdminQuickFilterSpec = {search:string;limit?:number;selects?:AdminQuickFilter[];sorts?:readonly Option[]};

export function AdminQuickFilters({spec,children}:{spec:AdminQuickFilterSpec;children:ReactNode}){
 const router=useRouter(),pathname=usePathname(),params=useSearchParams();
 const [pending,startTransition]=useTransition();
 const q=params.get('q')||'';
 const [term,setTerm]=useState(q);
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const requested=useRef(new URLSearchParams(params));
 useEffect(()=>{requested.current=new URLSearchParams(params);},[params]);
 useEffect(()=>setTerm(q),[q]);
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);},[]);
 function apply(text:string,name?:string,value?:string){
  if(timer.current)clearTimeout(timer.current);
  const next=new URLSearchParams(requested.current);
  if(text.trim())next.set('q',text.trim());else next.delete('q');
  if(name){if(value)next.set(name,value);else next.delete(name);}
  next.delete('page');
  requested.current=next;
  startTransition(()=>router.replace(pathname+(next.size?'?'+next:''),{scroll:false}));
 }
 return <form className="admin-quick-filters card" role="search" aria-label={spec.search} aria-busy={pending||undefined} onSubmit={e=>{e.preventDefault();apply(term);}}>
  <div className="relative min-w-[min(180px,100%)] flex-1 lg:max-w-xs">
   <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-400" aria-hidden/>
   <input type="search" value={term} name="q" placeholder={spec.search} aria-label={spec.search} maxLength={spec.limit||100}
    className="h-11 w-full rounded-full bg-canvas pr-4 pl-10 text-[15px] ring-1 ring-line outline-none placeholder:text-ink-400 focus:ring-2 focus:ring-brand-300 sm:h-10 sm:text-sm"
    onChange={event=>{const text=event.target.value;setTerm(text);if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>apply(text),300);}}/>
  </div>
  {spec.selects?.map(field=><label className="admin-quick-select hidden lg:inline-flex" key={field.name}>
   <span className="sr-only">{field.label}</span><select aria-label={field.label} defaultValue={params.get(field.name)||''} key={params.get(field.name)||''}
    onChange={event=>apply(term,field.name,event.target.value)}>
    <option value="">{field.label}</option>{field.options.map(([value,label])=><option key={value} value={value}>{label}</option>)}
   </select></label>)}
  {children}
  {spec.sorts&&<label className="admin-quick-select ml-auto inline-flex">
   <ArrowDownUp className="size-4 text-ink-400" aria-hidden/><span className="sr-only">Sort</span>
   <select aria-label="Sort" defaultValue={params.get('sort')||spec.sorts[0][0]} key={params.get('sort')||''} onChange={event=>apply(term,'sort',event.target.value)}>
    {spec.sorts.map(([value,label])=><option key={value} value={value}>{label}</option>)}
   </select></label>}
 </form>;
}
