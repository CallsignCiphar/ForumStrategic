"use client";
import Link from 'next/link';
import {useCallback,useEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ChevronLeft,ChevronRight,Download,Info,X} from 'lucide-react';
import type {GalleryPhotoCard} from '@psf/contracts';
import {formatShortDate} from '@/lib/format';
import {trapModalTab} from '@/lib/modal-focus';
import {downloadPhotograph} from './download';
export function Lightbox({items,index,onClose}:{items:GalleryPhotoCard[];index:number;onClose:()=>void}){
 const [i,setI]=useState(index),[info,setInfo]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const ref=useRef<HTMLDialogElement>(null),dismiss=useRef(onClose),start=useRef<{x:number;y:number}|null>(null),id=useId();dismiss.current=onClose;
 const photo=items[i],go=useCallback((direction:number)=>{setI(value=>(value+direction+items.length)%items.length);setError('');},[items.length]);
 useEffect(()=>{const dialog=ref.current;if(!dialog)return;const trigger=document.activeElement as HTMLElement|null,overflow=document.body.style.overflow;
  const cancel=(event:Event)=>{event.preventDefault();dismiss.current();};
  const keys=(event:KeyboardEvent)=>{if(event.key==='Tab'){trapModalTab(dialog,event);return;}if(event.key==='ArrowRight'){event.preventDefault();go(1);}if(event.key==='ArrowLeft'){event.preventDefault();go(-1);}};
  dialog.addEventListener('cancel',cancel);dialog.addEventListener('keydown',keys);document.body.style.overflow='hidden';dialog.showModal();dialog.querySelector<HTMLButtonElement>('[data-close]')?.focus();
  return()=>{dialog.removeEventListener('cancel',cancel);dialog.removeEventListener('keydown',keys);dialog.close();document.body.style.overflow=overflow;requestAnimationFrame(()=>{if(trigger?.isConnected)trigger.focus();});};
 },[go]);
 const download=async()=>{setBusy(true);setError('');try{await downloadPhotograph(photo.slug);}catch(error){setError(error instanceof Error?error.message:'Download unavailable.');}finally{setBusy(false);}};
 return createPortal(<dialog ref={ref} aria-labelledby={id} aria-describedby={id+'-position'} className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none border-0 bg-[#06100b] p-0 text-white backdrop:bg-[#06100b]">
  <div className="flex h-full min-h-0 flex-col"><div className="flex min-h-16 shrink-0 items-center gap-2 px-3 sm:px-5">
   <h2 id={id} className="min-w-0 flex-1 truncate text-sm font-semibold sm:text-[15px]"><span className="sr-only">Full view: </span>{photo.title}<span aria-hidden className="ml-2 font-normal tabular-nums text-white/60">{i+1} / {items.length}</span></h2><p className="sr-only" id={id+'-position'} aria-live="polite">Photo {i+1} of {items.length}</p>
   <button type="button" aria-label="Photo details" aria-pressed={info} onClick={()=>setInfo(!info)} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10"><Info className="size-5" aria-hidden/></button>
   {photo.allowDownload&&<button type="button" disabled={busy} aria-label="Download photograph" onClick={download} className="hidden size-11 shrink-0 place-items-center rounded-full hover:bg-white/10 disabled:opacity-40 sm:grid"><Download className="size-5" aria-hidden/></button>}
   <button type="button" data-close onClick={onClose} aria-label="Close full view" className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20"><X className="size-5" aria-hidden/></button>
  </div>
  {error&&<p role="alert" className="bg-danger-700 px-4 py-2 text-sm text-white">{error}</p>}
  <div className="relative flex min-h-0 flex-1">
   <div className="min-h-0 min-w-0 flex-1" onPointerDown={event=>{if(event.pointerType==='touch')start.current={x:event.clientX,y:event.clientY};}} onPointerCancel={()=>{start.current=null;}} onPointerUp={event=>{const point=start.current;if(point&&Math.abs(event.clientX-point.x)>60&&Math.abs(event.clientY-point.y)<60)go(event.clientX<point.x?1:-1);start.current=null;}}>
    <img src={photo.images.display} alt={photo.alt} width={photo.width} height={photo.height} className="block h-full w-full min-h-0 min-w-0 object-contain px-2 pb-4 sm:px-16"/>
   </div>
   {items.length>1&&<><button type="button" onClick={()=>go(-1)} aria-label="Previous photo" className="absolute left-3 top-1/2 hidden size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20 sm:grid"><ChevronLeft className="size-6" aria-hidden/></button><button type="button" onClick={()=>go(1)} aria-label="Next photo" className="absolute right-3 top-1/2 hidden size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20 sm:grid"><ChevronRight className="size-6" aria-hidden/></button></>}
   {info&&<aside className="absolute inset-x-0 bottom-0 max-h-[60%] overflow-y-auto rounded-t-3xl border-t border-white/10 bg-ink-900 p-5 sm:static sm:max-h-none sm:w-[340px] sm:shrink-0 sm:rounded-none sm:border-l sm:border-t-0">
    <p className="text-xs font-semibold uppercase tracking-wider text-mint-300">{photo.category.name}</p><h3 className="mt-2 break-words font-serif text-xl font-semibold">{photo.title}</h3><p className="mt-3 break-words text-sm leading-relaxed text-white/75">{photo.caption}</p>
    <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">{[['Photographer',photo.photographer.name],['Location',photo.location],['Taken',photo.takenOn?formatShortDate(photo.takenOn):'None']].map(([label,value])=><div key={label}><dt className="text-white/60">{label}</dt><dd className="mt-1 break-words font-semibold">{value}</dd></div>)}</dl>
    <Link href={'/gallery/'+photo.slug} className="mt-5 inline-flex min-h-11 items-center rounded-full bg-white px-4 text-sm font-semibold text-brand-900">Open photo page</Link>
   </aside>}
  </div>
  <div className="flex shrink-0 items-center justify-center gap-2 px-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:hidden">
   {photo.allowDownload&&<button type="button" disabled={busy} onClick={download} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-brand-900 disabled:opacity-40"><Download className="size-4" aria-hidden/>{busy?'Downloading…':'Download'}</button>}
   {items.length>1&&<><button type="button" onClick={()=>go(-1)} aria-label="Previous photo" className="grid size-12 place-items-center rounded-full bg-white/10"><ChevronLeft aria-hidden/></button><button type="button" onClick={()=>go(1)} aria-label="Next photo" className="grid size-12 place-items-center rounded-full bg-white/10"><ChevronRight aria-hidden/></button></>}
  </div></div>
 </dialog>,document.body);
}
