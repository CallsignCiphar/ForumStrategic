"use client";
import {useEffect,useState} from 'react';
import {Download,Maximize2} from 'lucide-react';
import type {GalleryPhotoCard} from '@psf/contracts';
import {btn} from '@/components/ui';
import {useConsent} from '@/components/CookieConsent';
import {Lightbox} from './Lightbox';
import {downloadPhotograph} from './download';
export function PhotoActions({photo}:{photo:GalleryPhotoCard}){
 const consent=useConsent(),measure=consent.ready&&!consent.measurementDisabled&&consent.allowed('analytics');
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{if(!measure)return;const controller=new AbortController();void fetch('/api/v1/gallery/photos/'+encodeURIComponent(photo.slug)+'/view',{method:'POST',credentials:'same-origin',cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])}).catch(()=>{});return()=>controller.abort();},[photo.slug,measure]);
 const download=async()=>{setBusy(true);setError('');try{await downloadPhotograph(photo.slug);}catch(error){setError(error instanceof Error?error.message:'Download unavailable.');}finally{setBusy(false);}};
 return <><div className="flex flex-wrap gap-2"><button type="button" className={btn('primary','md','rounded-full')} onClick={()=>setOpen(true)}><Maximize2 className="size-4" aria-hidden/>Full view</button>{photo.allowDownload&&<button type="button" className={btn('secondary','md','rounded-full')} disabled={busy} onClick={download}><Download className="size-4" aria-hidden/>{busy?'Downloading…':'Download'}</button>}</div>{error&&<p role="alert" className="mt-3 text-sm text-danger-700">{error}</p>}{open&&<Lightbox items={[photo]} index={0} onClose={()=>setOpen(false)}/>}</>;
}
