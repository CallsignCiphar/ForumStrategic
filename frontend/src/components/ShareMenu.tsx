"use client";
import {canonicalShareUrl,shareDestinations,taggedShareUrl} from '../../../shared/share-links';
import {readerEvent} from "@/lib/reader-events";
import { useEffect, useId, useState, useRef } from "react";
import { Share2, Smartphone } from "lucide-react";
import { CopyLink } from "./CopyLink";
import { LinkIcon } from "./Icons";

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
      <ul role="list">{destinations.map(([name, href]) => <li key={name}><a href={href} onClick={()=>readerEvent("share_click",name.toLowerCase())} target="_blank" rel="noopener noreferrer" aria-label={"Share on " + name + " (opens a new tab)"}><ShareGlyph name={name}/>{name}</a></li>)}
      </ul></div>
      <div className="share-popover-footer"><div className="share-popover-actions"><CopyLink url={taggedShareUrl(canonical,"copy")} />{native && <button className="share-btn" type="button" onClick={async () => { try { await navigator.share({ title, url:taggedShareUrl(canonical,"native") }); readerEvent("share_click","native"); } catch (e) { if (!(e instanceof DOMException && e.name === "AbortError")) setNotice("Sharing is unavailable. Use Copy link instead."); } }}><Smartphone size={16} />More options</button>}</div>
      {notice && <p className="share-notice" role="status">{notice}</p>}
      <button type="button" className="btn btn-outline share-close" popoverTarget={id} popoverTargetAction="hide">Close sharing</button></div>
    </div>
  </>;
}

export {shareDestinations} from '../../../shared/share-links';

/** Brand marks are drawn from the PSF brand folder with a mask, so they take the button colour in every state. */
export function ShareGlyph({name}:{name:string}){return <span className="share-glyph" data-icon={name.toLowerCase()} aria-hidden="true"/>;}

/** Article rails: round icon buttons for the three approved destinations, plus copy link and, where the device offers it, the system share sheet. */
export function ShareRail({url,title,disabled=false,inline=false}:{url:string;title:string;disabled?:boolean;inline?:boolean}){
 const [native,setNative]=useState(false),[notice,setNotice]=useState('');
 useEffect(()=>setNative(typeof navigator.share==='function'),[]);
 const canonical=canonicalShareUrl(url),className=(inline?'share-inline-links':'share-rail-links')+' share-icons';
 if(disabled)return <div className={className} aria-label="Sharing becomes available after publication"><p>Share</p><div className="share-icon-row">{['WhatsApp','X','Facebook'].map(name=><span key={name} className="share-icon" aria-disabled="true" title={name}><ShareGlyph name={name}/><span className="sr-only">{name} (available after publication)</span></span>)}<button type="button" className="share-icon" disabled aria-label="Copy link (available after publication)"><LinkIcon size={18}/></button></div></div>;
 return <div className={className}><p>Share</p><div className="share-icon-row">{shareDestinations(canonical,title).map(([name,href])=><a key={name} className="share-icon" href={href} title={'Share on '+name} onClick={()=>readerEvent('share_click',name.toLowerCase())} target="_blank" rel="noopener noreferrer" aria-label={'Share on '+name+' (opens a new tab)'}><ShareGlyph name={name}/></a>)}<CopyLink compact url={taggedShareUrl(canonical,"copy")}/>{native&&<button type="button" className="share-icon" title="More ways to share" aria-label="More ways to share" onClick={async()=>{try{await navigator.share({title,url:taggedShareUrl(canonical,"native")});readerEvent('share_click','native');}catch(error){if(!(error instanceof DOMException&&error.name==='AbortError'))setNotice('Sharing is unavailable. Use Copy link instead.');}}}><Share2 size={18} aria-hidden="true"/></button>}</div>{notice&&<p role="status" className="share-notice">{notice}</p>}</div>;
}
