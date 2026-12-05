"use client";
/* Downloads the current list, with its filters, as CSV through the audited export endpoint. */
import {useEffect,useRef,useState} from 'react';
import {Download} from 'lucide-react';
import {btn} from '@/components/ui';
import {toast} from './toast';

export function ExportButton({module,query,disabled}:{module:string;query:string;disabled?:boolean}){
 const [busy,setBusy]=useState(false),request=useRef<AbortController|null>(null);
 useEffect(()=>()=>request.current?.abort(),[]);
 async function download(){
  setBusy(true);request.current?.abort();const controller=new AbortController();request.current=controller;
  try{
   const response=await fetch('/api/v1/admin/listings/export',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({module,query,scope:'all',selected:[]}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(60000)])});
   if(!response.ok){const data=await response.json().catch(()=>null);throw Error(data?.error?.message||'The export could not be prepared. Try again.');}
   const url=URL.createObjectURL(await response.blob()),a=document.createElement('a');a.href=url;a.download='psf-'+module+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
   toast('Export downloaded with the current filters');
  }catch(e){if(!controller.signal.aborted)toast((e as Error).message);}finally{if(request.current===controller)setBusy(false);}
 }
 return <button type="button" className={btn('secondary','md','rounded-full')} disabled={busy||disabled} aria-busy={busy} onClick={()=>void download()}><Download className="size-4" aria-hidden/>{busy?'Exporting…':'Export'}</button>;
}
