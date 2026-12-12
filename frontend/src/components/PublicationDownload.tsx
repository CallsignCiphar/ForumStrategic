'use client';
import {useRef,useState} from 'react';
import {readerEvent} from '@/lib/reader-events';
/** A completed first-party response is measured; a failed download is never recorded as success. */
export function PublicationDownload({url,path,children,className='btn btn-outline btn-sm'}:{url:string;path:string;children:React.ReactNode;className?:string}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),ref=useRef<HTMLParagraphElement>(null);
 async function download(e:React.MouseEvent<HTMLAnchorElement>){
  const target=new URL(url,location.origin),mediaPath=target.pathname.replace(/^\/api\//,'/');if(!/^\/(?:media\/(?:publications|documents|pdf)\/|v1\/articles\/[a-z0-9-]+\/pdf$)/.test(mediaPath))return;
  e.preventDefault();if(busy)return;setBusy(true);setError('');
  try{const r=await fetch('/api'+mediaPath,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(60000)});if(!r.ok||!r.headers.get('content-type')?.includes('application/pdf'))throw Error('The PDF is temporarily unavailable. Please try again.');const blob=await r.blob(),local=URL.createObjectURL(blob),a=document.createElement('a');a.href=local;const filename=r.headers.get('content-disposition')?.match(/filename="([a-zA-Z0-9._ -]+)"/)?.[1];a.download=filename||'PSF-publication.pdf';a.click();window.setTimeout(()=>URL.revokeObjectURL(local),60000);readerEvent('pdf_download','pdf',undefined,path);}catch(e){setError((e as Error).name==='TimeoutError'?'The download took too long. Please try again.':(e as Error).message);requestAnimationFrame(()=>ref.current?.focus());}finally{setBusy(false);}
 }
 return <span className="publication-download-control"><a href={url} className={className} aria-disabled={busy||undefined} onClick={download}>{busy?'Preparing PDF…':children}</a>{error&&<p role="alert" tabIndex={-1} ref={ref}>{error}</p>}</span>;
}
