"use client";
import {useEffect,useRef,useState} from "react";
import type {EditorialPreview as PreviewData} from "@psf/contracts";
import {accountApi} from "@/lib/auth-client";
import {WorkspaceDialog} from "./WorkspaceDialog";
import "./editorial-preview.css";
export function EditorialPreview({trigger,id,revision,title,kind='submission',onClose,onReadyChange,children,actions}:{kind?:'submission'|'publication';trigger?:HTMLElement|null;id:string;revision:number;title:string;onClose:()=>void;onReadyChange:(ready:boolean)=>void;children?:React.ReactNode;actions:React.ReactNode}){
 const [data,setData]=useState<PreviewData|null>(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0),[width,setWidth]=useState(1280),[available,setAvailable]=useState(1280),[frameReady,setFrameReady]=useState(false),[shareReady,setShareReady]=useState(false),[shareTarget,setShareTarget]=useState('WhatsApp');
 const widthChosen=useRef(false),host=useRef<HTMLDivElement>(null),frame=useRef<HTMLIFrameElement>(null),notice=useRef<HTMLParagraphElement>(null),callback=useRef(onReadyChange);callback.current=onReadyChange;
 const suffix='?revision='+revision+(kind==='publication'?'&kind=publication':''),src='/publication-preview/'+id+suffix,shareSrc='/publication-preview/'+id+'/share'+suffix;
 useEffect(()=>{callback.current(frameReady&&shareReady&&!error);},[frameReady,shareReady,error]);
 useEffect(()=>{const node=host.current;if(!node)return;const measure=()=>{const size=Math.max(1,node.clientWidth);setAvailable(size);if(!widthChosen.current)setWidth(size<640?375:1280);};measure();const observer=new ResizeObserver(measure);observer.observe(node);return()=>observer.disconnect();},[]);
 useEffect(()=>{
  const controller=new AbortController();setData(null);setError('');setFrameReady(false);setShareReady(false);
  void accountApi<PreviewData>((kind==='publication'?'/admin/publications/':'/submissions/')+id+'/preview?revision='+revision,'GET',undefined,controller.signal).then(setData).catch(e=>{if(!controller.signal.aborted)setError(e.message);});
  return()=>controller.abort();
 },[id,revision,attempt,kind]);
 useEffect(()=>{const receive=(event:MessageEvent)=>{if(event.origin===window.location.origin&&event.source===frame.current?.contentWindow&&event.data?.type==='psf:editorial-preview-ready'&&event.data.id===id&&event.data.revision===revision)setFrameReady(true);};window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive);},[id,revision]);
 useEffect(()=>{if(!data||frameReady)return;const timer=setTimeout(()=>setError('The page preview could not load. Try again, or return to the editor to check your saved draft.'),25000);return()=>clearTimeout(timer);},[data,frameReady]);
 useEffect(()=>{if(error)notice.current?.focus();},[error]);
 const scale=Math.min(1,available/width);
 return <WorkspaceDialog trigger={trigger} title={title} className="editorial-preview-dialog" onClose={onClose}>
  <div className="editorial-preview-controls" role="group" aria-label="Publication preview size"><button type="button" className="btn btn-outline" data-dialog-initial-focus aria-pressed={width===1280} onClick={()=>{widthChosen.current=true;setWidth(1280);}}>Desktop</button><button type="button" className="btn btn-outline" aria-pressed={width===375} onClick={()=>{widthChosen.current=true;setWidth(375);}}>Mobile</button><p>Saved revision {revision} · Private preview</p></div>
  <div className="workspace-modal-body editorial-preview-body">
   {error&&<section className="editor-preview-failure"><p ref={notice} tabIndex={-1} role="alert" className="auth-error">{error}</p><button type="button" className="btn btn-outline" onClick={()=>setAttempt(n=>n+1)}>Try preview again</button></section>}
   {!error&&!frameReady&&<p role="status">Preparing the publication preview…</p>}
   <div ref={host} className="editorial-preview-host">{data&&!error&&<div className="editorial-preview-scaled" style={{height:Math.round(900*scale),width:Math.min(width,available)}}><iframe key={attempt} ref={frame} title="Saved publication page preview" src={src} onLoad={()=>{const marker=frame.current?.contentDocument?.querySelector('[data-editorial-preview-id]');if(marker?.getAttribute('data-editorial-preview-id')===id&&marker.getAttribute('data-editorial-preview-revision')===String(revision))setFrameReady(true);else {setFrameReady(false);setError('The saved preview is no longer available. Return to editing and open it again.');}}} referrerPolicy="no-referrer" style={{width,height:900,transform:`scale(${scale})`}}/></div>}</div>
   {data&&!error&&<><p className="editorial-preview-open"><a href={src} target="_blank" rel="noopener noreferrer">Open full preview in a new tab ↗</a></p><section className="editorial-share-preview"><h2>Share-card preview</h2><p>Preview text and artwork. Sharing becomes available after publication.</p><div className="btn-row" role="group" aria-label="Social card preview">{['WhatsApp','X','Facebook'].map(target=><button type="button" key={target} className="btn btn-outline" aria-pressed={target===shareTarget} onClick={()=>setShareTarget(target)}>{target}</button>)}</div><figure className={'editorial-share-card target-'+shareTarget.toLowerCase()} aria-label={shareTarget+' share-card preview'}><img key={shareSrc+'-'+attempt} src={shareSrc} width={1200} height={630} alt={'Share artwork for '+data.article.title} onLoad={()=>setShareReady(true)} onError={()=>setError('The share-card preview could not load. Try again before submitting.')}/><figcaption><small>forumstrategic.com</small><strong>{data.article.seo?.title||data.article.title}</strong><p>{data.article.seo?.description||data.article.summary}</p></figcaption></figure></section></>}
   <div className="editorial-preview-confirmation">{children}</div>
  </div>
  <footer className="workspace-modal-actions">{actions}</footer>
 </WorkspaceDialog>;
}
