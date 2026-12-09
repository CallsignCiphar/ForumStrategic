"use client";
import {useState} from 'react';
import {Check,Copy,Download} from 'lucide-react';
import {WorkspaceDialog} from './WorkspaceDialog';

export type SocialTarget={kind:'article'|'report';slug:string;title?:string};
/** The ready-made social post for a live article or report: preview, download and a link to paste with it. */
export function SocialPostDialog({target,onClose,trigger,heading='Social post image'}:{target:SocialTarget;onClose:()=>void;trigger?:HTMLElement|null;heading?:string}){
 const path='/social/'+target.kind+'/'+encodeURIComponent(target.slug)+'/post.png',[state,setState]=useState<'loading'|'ready'|'failed'>('loading'),[copied,setCopied]=useState('');
 const link=typeof window==='undefined'?'':window.location.origin+(target.kind==='report'?'/reports/':'/articles/')+target.slug;
 async function copy(what:'link'|'caption'){try{await navigator.clipboard.writeText(what==='link'?link:(target.title?target.title+'\n':'')+link);setCopied(what);setTimeout(()=>setCopied(''),2000);}catch{setCopied('');}}
 return <WorkspaceDialog title={heading} onClose={onClose} trigger={trigger} description="Ready to post on social media. It carries the headline, the PSF branding and a QR code that opens the full piece.">
  <div className="grid gap-4">
   <div className="mx-auto w-full max-w-[300px] overflow-hidden rounded-2xl bg-canvas ring-1 ring-line" style={{aspectRatio:'4 / 5'}}>
    {state==='failed'?<p role="alert" className="grid h-full place-items-center p-6 text-center text-[14px] text-ink-600">The image could not be made right now. Try again in a moment.</p>
     :<img src={path} alt={'Social post image for '+(target.title||'this item')} className={'h-full w-full object-cover '+(state==='loading'?'opacity-0':'')} onLoad={()=>setState('ready')} onError={()=>setState('failed')}/>}
    {state==='loading'&&<p role="status" className="-mt-[60%] text-center text-[14px] text-ink-600">Preparing the image…</p>}
   </div>
   <div className="flex flex-wrap justify-center gap-2">
    <a data-dialog-initial-focus className="btn btn-primary" href={path+'?download=1'} download aria-disabled={state!=='ready'} onClick={e=>{if(state!=='ready')e.preventDefault();}}><Download className="size-4" aria-hidden/>Download image</a>
    <button type="button" className="btn btn-outline" onClick={()=>void copy('caption')}>{copied==='caption'?<Check className="size-4" aria-hidden/>:<Copy className="size-4" aria-hidden/>}Copy title and link</button>
   </div>
  </div>
 </WorkspaceDialog>;
}
