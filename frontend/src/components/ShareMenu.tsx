"use client";
import {readerEvent} from "@/lib/reader-events";
import { useEffect, useId, useState, useRef } from "react";
import { Mail, Share2, Smartphone } from "lucide-react";
import { CopyLink } from "./CopyLink";

export function ShareMenu({ url, title,disabled=false }: { url: string; title: string;disabled?:boolean }) {
  const id = useId();
  const panel=useRef<HTMLDivElement>(null);
  const [native, setNative] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => setNative(typeof navigator.share === "function"), []);
  const destinations = shareDestinations(url, title);
  const nativeShare=async()=>{try{await navigator.share({title,url});readerEvent('share_click','native');}catch(e){if(!(e instanceof DOMException&&e.name==='AbortError')){setNotice('Sharing is unavailable. Choose a service or copy the link below.');panel.current?.showPopover();}}};
  return <>
    <button type="button" className="share-btn" disabled={disabled} title={disabled?"Sharing becomes available after publication":undefined} onClick={event=>{if(native&&window.matchMedia('(max-width:767px)').matches){event.preventDefault();void nativeShare();}}} popoverTarget={id}><Share2 size={16} strokeWidth={1.5} />Share</button>
    <div ref={panel} id={id} popover="auto" className="share-popover" aria-labelledby={id+"-title"}>
      <div className="share-popover-body"><h2 id={id+"-title"}>Share this publication</h2>
      <ul role="list">{destinations.map(([name, href]) => <li key={name}><a href={href} onClick={()=>readerEvent("share_click",name.toLowerCase())} target="_blank" rel="noopener noreferrer" aria-label={"Share on " + name + " (opens a new tab)"}>{name}</a></li>)}
        <li><a onClick={()=>readerEvent("share_click","email")} href={"mailto:?subject=" + encodeURIComponent(title) + "&body=" + encodeURIComponent(title + "\n\n" + url)}><Mail size={16} strokeWidth={1.5} />Email</a></li>
      </ul></div>
      <div className="share-popover-footer"><div className="share-popover-actions"><CopyLink url={url} />{native && <button className="share-btn" type="button" onClick={async () => { try { await navigator.share({ title, url }); readerEvent("share_click","native"); } catch (e) { if (!(e instanceof DOMException && e.name === "AbortError")) setNotice("Sharing is unavailable. Use Copy link instead."); } }}><Smartphone size={16} />More options</button>}</div>
      {notice && <p className="share-notice" role="status">{notice}</p>}
      <button type="button" className="btn btn-outline share-close" popoverTarget={id} popoverTargetAction="hide">Close sharing</button></div>
    </div>
  </>;
}

function shareDestinations(url: string, title: string) {
  const tracked = (source: string) => { const u = new URL(url); u.searchParams.set("utm_source", source); u.searchParams.set("utm_medium", "share"); return encodeURIComponent(u.href); };
  return [
    ["X", "https://twitter.com/intent/tweet?text=" + encodeURIComponent(title) + "&url=" + tracked("x")],
    ["Facebook", "https://www.facebook.com/sharer/sharer.php?u=" + tracked("facebook")],
    ["WhatsApp", "https://wa.me/?text=" + encodeURIComponent(title + " ") + tracked("whatsapp")],
    ["LinkedIn", "https://www.linkedin.com/sharing/share-offsite/?url=" + tracked("linkedin")],
    ["Telegram", "https://t.me/share/url?url=" + tracked("telegram") + "&text=" + encodeURIComponent(title)],
  ];
}

export function ShareRail({ url, title,disabled=false }: { url: string; title: string;disabled?:boolean }) {
  if(disabled)return <div className="share-rail-links" aria-label="Sharing becomes available after publication"><p>Share</p>{['X','Facebook','WhatsApp','LinkedIn','Telegram','Email'].map(name=><span key={name} aria-disabled="true">{name}</span>)}<button type="button" className="share-btn" disabled>Copy link</button></div>;
  return <div className="share-rail-links"><p>Share</p>{shareDestinations(url, title).map(([name, href]) => <a key={name} href={href} onClick={()=>readerEvent("share_click",name.toLowerCase())} target="_blank" rel="noopener noreferrer" aria-label={"Share on " + name + " (opens a new tab)"}>{name}</a>)}<a onClick={()=>readerEvent("share_click","email")} href={"mailto:?subject=" + encodeURIComponent(title) + "&body=" + encodeURIComponent(title + "\n\n" + url)}>Email</a><CopyLink url={url}/></div>;
}
