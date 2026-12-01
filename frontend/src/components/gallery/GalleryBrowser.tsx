"use client";
import {useCallback,useEffect,useState,useTransition} from 'react';
import {usePathname,useRouter,useSearchParams} from 'next/navigation';
import {ArrowDownUp,Images,Search,X} from 'lucide-react';
import clsx from 'clsx';
import type {GalleryFeed} from '@psf/contracts';
import {Pagination} from '@/components/PageParts';
import {PhotoCard} from './PhotoCard';
import {Lightbox} from './Lightbox';
import {downloadPhotograph} from './download';
export function GalleryBrowser({feed,headingLevel='h3'}:{feed:GalleryFeed;headingLevel?:'h2'|'h3'}){
 const router=useRouter(),pathname=usePathname(),params=useSearchParams(),[pending,startTransition]=useTransition();
 const [query,setQuery]=useState(feed.filters.q),[open,setOpen]=useState<number|null>(null),[error,setError]=useState(''),[downloading,setDownloading]=useState(false);
 const change=useCallback((values:Record<string,string|null>)=>{const next=new URLSearchParams(params.toString());for(const [key,value] of Object.entries(values))value?next.set(key,value):next.delete(key);next.delete('page');startTransition(()=>router.replace(pathname+(next.size?'?'+next:''),{scroll:false}));},[params,pathname,router]);
 useEffect(()=>{setOpen(null);},[feed.filters.q,feed.filters.category,feed.page]);
 useEffect(()=>{const sync=()=>setQuery(new URLSearchParams(window.location.search).get('q')||'');window.addEventListener('popstate',sync);return()=>window.removeEventListener('popstate',sync);},[]);
 useEffect(()=>{if(query===feed.filters.q)return;const timeout=setTimeout(()=>change({q:query||null}),300);return()=>clearTimeout(timeout);},[query,feed.filters.q,change]);
 const download=async(slug:string)=>{if(downloading)return;setDownloading(true);setError('');try{await downloadPhotograph(slug);}catch(error){setError(error instanceof Error?error.message:'Download unavailable.');}finally{setDownloading(false);}};
 const categories=[{slug:'',name:'All',count:feed.allPhotoCount??feed.categories.reduce((sum,category)=>sum+category.count,0)},...feed.categories];
 const pageHref=(page:number)=>{const next=new URLSearchParams(params.toString());next.set('page',String(page));return pathname+'?'+next;};
 return <div aria-busy={pending}>
  <div className="flex flex-col gap-3 rounded-[22px] bg-white p-3 shadow-soft sm:p-4 lg:flex-row lg:items-center">
   <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Gallery categories">{categories.map(category=><button key={category.slug} type="button" aria-pressed={feed.filters.category===category.slug} onClick={()=>change({category:category.slug||null,q:query||null})} className={clsx('inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition',feed.filters.category===category.slug?'bg-brand-800 text-white':'bg-canvas text-ink-700 hover:text-brand-800')}>{category.name}<span className={clsx('grid h-5 min-w-6 place-items-center rounded-full px-1.5 text-[11px] tabular-nums',feed.filters.category===category.slug?'bg-white/20':'bg-white text-ink-500')}>{category.count}</span></button>)}</div>
   <div className="flex min-w-0 flex-wrap gap-2 lg:ml-auto lg:flex-nowrap">
    <div className="relative min-w-[180px] flex-1 lg:w-64"><Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-400" aria-hidden/><input type="search" value={query} maxLength={200} onChange={event=>setQuery(event.target.value)} placeholder="Search photos" aria-label="Search photos by title, place or tag" className="h-11 w-full rounded-full bg-canvas pl-10 pr-11 text-sm ring-1 ring-line focus:ring-2 focus:ring-brand-300"/>{query&&<button type="button" onClick={()=>{setQuery('');change({q:null});}} aria-label="Clear search" className="absolute right-0 top-0 grid size-11 place-items-center rounded-full hover:bg-white"><X className="size-4" aria-hidden/></button>}</div>
    <label className="inline-flex h-11 min-w-0 items-center gap-2 rounded-full bg-canvas pl-3.5 pr-3 text-sm text-ink-700 ring-1 ring-line"><ArrowDownUp className="size-4 shrink-0 text-ink-400" aria-hidden/><span className="sr-only">Sort photos</span><select value={feed.filters.sort} onChange={event=>change({sort:event.target.value==='newest'?null:event.target.value,q:query||null})} className="h-11 min-w-0 bg-transparent"><option value="newest">Newest</option><option value="views">Most viewed</option><option value="downloads">Most downloaded</option></select></label>
   </div>
  </div>
  <p className="mt-4 text-sm text-ink-500" role="status">{pending?'Updating photos…':<><span className="font-semibold tabular-nums text-ink-800">{feed.total}</span> {feed.total===1?'photo':'photos'}{feed.filters.category&&<> in {categories.find(c=>c.slug===feed.filters.category)?.name||'this category'}</>}</>}</p>
  {error&&<p role="alert" className="mt-3 rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{error}</p>}
  {feed.items.length?<div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{feed.items.map((photo,i)=><PhotoCard key={photo.slug} headingLevel={headingLevel} photo={photo} onOpen={()=>setOpen(i)} onDownload={()=>download(photo.slug)}/>)}</div>:<div className="mt-4 rounded-[22px] bg-white px-5 py-14 text-center shadow-soft"><Images className="mx-auto size-10 text-brand-600" aria-hidden/><h2 className="mt-3 font-semibold">{feed.filters.q||feed.filters.category||feed.filters.tag?'No photos match':'No photographs published yet'}</h2><p className="mx-auto mt-2 max-w-md text-sm text-ink-600">{feed.filters.q||feed.filters.category||feed.filters.tag?'Try another category or search term.':'Photographs will appear here after editorial review and publication.'}</p>{(feed.filters.q||feed.filters.category||feed.filters.tag)&&<button type="button" onClick={()=>{setQuery('');change({q:null,category:null,tag:null,sort:null});}} className="mt-3 min-h-11 px-4 text-sm font-semibold text-brand-700 underline">Clear filters</button>}</div>}
  <Pagination page={feed.page} pageCount={feed.pageCount} hrefFor={pageHref}/>
  {open!==null&&feed.items[open]&&<Lightbox items={feed.items} index={open} onClose={()=>setOpen(null)}/>}
 </div>;
}
