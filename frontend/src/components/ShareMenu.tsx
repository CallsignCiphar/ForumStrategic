"use client";
import {canonicalShareUrl,shareDestinations,taggedShareUrl} from '../../../shared/share-links';
import {readerEvent} from "@/lib/reader-events";
import { useEffect, useId, useState, useRef } from "react";
import { Share2, Smartphone } from "lucide-react";
import { CopyLink } from "./CopyLink";

export function ShareMenu({ url, title,disabled=false }: { url: string; title: string;disabled?:boolean }) {
  const id = useId();
  const panel=useRef<HTMLDivElement>(null);
  const [native, setNative] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => setNative(typeof navigator.share === "function"), []);
  const canonical=canonicalShareUrl(url),destinations=shareDestinations(canonical,title);

  return <>
    <button type="button" className="share-btn" disabled={disabled} title={disabled?"Sharing becomes available after publication":undefined} popoverTarget={id}><Share2 size={16} strokeWidth={1.5} />Share</button>
    <div ref={panel} id={id} popover="auto" className="share-popover" aria-labelledby={id+"-title"}>
      <div className="share-popover-body"><h2 id={id+"-title"}>Share this publication</h2>
      <ul role="list">{destinations.map(([name, href]) => <li key={name}><a href={href} onClick={()=>readerEvent("share_click",name.toLowerCase())} target="_blank" rel="noopener noreferrer" aria-label={"Share on " + name + " (opens a new tab)"}>{name}</a></li>)}
      </ul></div>
      <div className="share-popover-footer"><div className="share-popover-actions"><CopyLink url={taggedShareUrl(canonical,"copy")} />{native && <button className="share-btn" type="button" onClick={async () => { try { await navigator.share({ title, url:taggedShareUrl(canonical,"native") }); readerEvent("share_click","native"); } catch (e) { if (!(e instanceof DOMException && e.name === "AbortError")) setNotice("Sharing is unavailable. Use Copy link instead."); } }}><Smartphone size={16} />More options</button>}</div>
      {notice && <p className="share-notice" role="status">{notice}</p>}
      <button type="button" className="btn btn-outline share-close" popoverTarget={id} popoverTargetAction="hide">Close sharing</button></div>
    </div>
  </>;
}

export {shareDestinations} from '../../../shared/share-links';

/** Article rails remain functional and use the same three approved destinations as the share menu. */
export function ShareRail({url,title,disabled=false,inline=false}:{url:string;title:string;disabled?:boolean;inline?:boolean}){
 const [native,setNative]=useState(false),[notice,setNotice]=useState('');
 useEffect(()=>setNative(typeof navigator.share==='function'),[]);
 const canonical=canonicalShareUrl(url),className=inline?'share-inline-links':'share-rail-links';
 if(disabled)return <div className={className} aria-label="Sharing becomes available after publication"><p>Share</p>{['WhatsApp','X','Facebook'].map(name=><span key={name} aria-disabled="true">{name}</span>)}<button type="button" className="share-btn" disabled>Copy link</button></div>;
 return <div className={className}><p>Share</p>{shareDestinations(canonical,title).map(([name,href])=><a key={name} href={href} onClick={()=>readerEvent('share_click',name.toLowerCase())} target="_blank" rel="noopener noreferrer" aria-label={'Share on '+name+' (opens a new tab)'}>{name}</a>)}<CopyLink url={taggedShareUrl(canonical,"copy")}/>{native&&<button type="button" className="share-btn" onClick={async()=>{try{await navigator.share({title,url:taggedShareUrl(canonical,"native")});readerEvent('share_click','native');}catch(error){if(!(error instanceof DOMException&&error.name==='AbortError'))setNotice('Sharing is unavailable. Use Copy link instead.');}}}><Smartphone size={16} aria-hidden/>More options</button>}{notice&&<p role="status" className="share-notice">{notice}</p>}</div>;
}
