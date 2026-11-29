"use client";
import {useEffect,useRef,useState} from "react";
import {useConsent} from "./CookieConsent";
import {AD_DEFAULT_ROTATION_SECONDS} from '../../../shared/advertising-config';
import {browserConsent} from "@/lib/consent";
import type {PublicAdPlacement,PublicAdResponse} from "@psf/contracts";
/** Ads are first-party images. Measurement is separately consent-gated. */
export function PublicAd({slotKey,display="all",topic,subtopic}:{slotKey:string;display?:"all"|"desktop"|"mobile"|"wide";topic?:string;subtopic?:string}){
 const [placement,setPlacement]=useState<PublicAdPlacement|null>(null),[index,setIndex]=useState(0),[paused,setPaused]=useState(false),[hover,setHover]=useState(false),[focused,setFocused]=useState(false),[reduced,setReduced]=useState(true),[visible,setVisible]=useState(false);
 const rotationSeconds=placement?.rotationSeconds??AD_DEFAULT_ROTATION_SECONDS;
 const host=useRef<HTMLDivElement>(null),expires=useRef(0),current=useRef<string|null>(null);
 useEffect(()=>{const mq=matchMedia('(prefers-reduced-motion: reduce)'),update=()=>setReduced(mq.matches);update();mq.addEventListener('change',update);return()=>mq.removeEventListener('change',update);},[]);
 useEffect(()=>{
  setPlacement(null);expires.current=0;current.current=null;setIndex(0);
  const query=new URLSearchParams({slotKey,...topic?{topic}:{},...subtopic?{subtopic}:{}});
  const media=matchMedia(display==='wide'?'(min-width:1280px)':display==='desktop'?'(min-width:1024px)':display==='mobile'?'(max-width:1023px)':'all');let controller:AbortController|null=null,timer:ReturnType<typeof setTimeout>|undefined,expiryTimer:ReturnType<typeof setTimeout>|undefined,stopped=false,inRange=false;
  const clear=()=>{clearTimeout(timer);clearTimeout(expiryTimer);controller?.abort();};
  async function load(){clear();if(stopped||!media.matches||!inRange||document.hidden){setVisible(false);return;}setVisible(true);if(expires.current&&performance.now()>=expires.current)setPlacement(null);const request=new AbortController();controller=request;try{const r=await fetch('/api/v1/ads?'+query,{cache:'no-store',credentials:'same-origin',signal:AbortSignal.any([request.signal,AbortSignal.timeout(8000)])});if(!r.ok)throw Error();const data=await r.json() as PublicAdResponse;if(request.signal.aborted||controller!==request||stopped)return;
   const remaining=data.placement?new Date(data.placement.endsAt).getTime()-new Date(data.asOf).getTime():0;expires.current=performance.now()+remaining;
   if(current.current!==data.placement?.id){setIndex(0);current.current=data.placement?.id||null;}
   const next=remaining>0?data.placement:null;setPlacement(previous=>JSON.stringify(previous)===JSON.stringify(next)?previous:next);setIndex(i=>next?i%Math.max(1,next.slides.length):0);
   if(data.placement)expiryTimer=setTimeout(()=>{setPlacement(null);void load();},Math.min(2147480000,Math.max(100,remaining)));
   const until=data.nextChangeAt?new Date(data.nextChangeAt).getTime()-new Date(data.asOf).getTime()+100:60000;timer=setTimeout(load,Math.max(100,Math.min(data.placement?15000:60000,until)));
  }catch{if(!request.signal.aborted&&controller===request&&!stopped){setPlacement(null);timer=setTimeout(load,30000);}}}
  const observer=new IntersectionObserver(entries=>{inRange=entries[0].isIntersecting;if(inRange)void load();else{clear();setVisible(false);}},{rootMargin:'600px'});if(host.current)observer.observe(host.current);
  const refresh=()=>{if(!media.matches){clear();setPlacement(null);setVisible(false);}else void load();};media.addEventListener('change',refresh);document.addEventListener('visibilitychange',refresh);
  return()=>{stopped=true;clear();observer.disconnect();media.removeEventListener('change',refresh);document.removeEventListener('visibilitychange',refresh);};
 },[slotKey,display,topic,subtopic]);
 useEffect(()=>{if(!placement||placement.slides.length<2||paused||hover||focused||reduced||!visible)return;const timer=setInterval(()=>{if(performance.now()<expires.current)setIndex(i=>(i+1)%placement.slides.length);},rotationSeconds*1000);return()=>clearInterval(timer);},[placement?.id,placement?.slides.length,rotationSeconds,paused,hover,focused,reduced,visible]);
 const slide=placement?.slides[index%placement.slides.length];
 return <div ref={host} className={"public-ad-slot public-ad-display-"+display} data-slot={slotKey}>{placement&&slide&&<aside className="public-ad" aria-label="Advertisement" onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} onFocusCapture={()=>setFocused(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocused(false);}}><div className="public-ad-label">Advertisement</div><AdImage key={slide.id} slide={slide} placement={placement} reduced={reduced} onUnavailable={()=>setPlacement(null)}/>{placement.slides.length>1&&<div className="public-ad-controls"><button type="button" onClick={()=>{setPaused(true);setIndex(i=>(i+placement.slides.length-1)%placement.slides.length);}} aria-label="Previous advertisement">←</button><div className="public-ad-dots">{placement.slides.map((s,i)=><button key={s.id} type="button" aria-label={`Show advertisement ${i+1} of ${placement.slides.length}`} aria-pressed={i===index} onClick={()=>{setPaused(true);setIndex(i);}}><span/></button>)}</div><button type="button" onClick={()=>{setPaused(true);setIndex(i=>(i+1)%placement.slides.length);}} aria-label="Next advertisement">→</button>{!reduced&&<button type="button" className="public-ad-pause" aria-pressed={paused} onClick={()=>setPaused(p=>!p)}>{paused?'Play slides':'Pause slides'}</button>}<span className="sr-only" aria-live={paused?'polite':'off'}>Advertisement {index+1} of {placement.slides.length}</span></div>}</aside>}</div>;
}
function AdImage({slide,placement,reduced,onUnavailable}:{onUnavailable:()=>void;slide:PublicAdPlacement['slides'][number];placement:PublicAdPlacement;reduced:boolean}){
 const [failed,setFailed]=useState(false),[loaded,setLoaded]=useState(false),[still,setStill]=useState(true),{allowed,measurementDisabled}=useConsent(),permitted=allowed('analytics'),img=useRef<HTMLImageElement>(null),token=useRef(slide.trackingToken),sent=useRef(false);token.current=slide.trackingToken;
 useEffect(()=>{
  if(!permitted||!loaded||failed||sent.current||!img.current)return;
  let half=false,timer:ReturnType<typeof setTimeout>|undefined,controller:AbortController|undefined;
  const clear=()=>{clearTimeout(timer);controller?.abort();};
  const schedule=()=>{clear();if(!half||document.hidden||sent.current)return;timer=setTimeout(async()=>{
   if(!half||document.hidden||!token.current||!browserConsent()?.analytics)return;
   controller=new AbortController();try{const response=await fetch('/api/v1/ads/impressions',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({events:[{placementId:placement.id,slideId:slide.id,token:token.current}]}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(8000)]),keepalive:true});if(response.ok)sent.current=true;}catch{}
  },1000);};
  const observer=new IntersectionObserver(entries=>{half=entries[0].intersectionRatio>=.5;schedule();},{threshold:[0,.5,1]});observer.observe(img.current);document.addEventListener('visibilitychange',schedule);
  return()=>{clear();observer.disconnect();document.removeEventListener('visibilitychange',schedule);};
 },[permitted,loaded,failed,placement.id,slide.id]);
 if(failed)return null;
 const src=(url:string)=>url+(reduced||still?'?still=1':'');
 const picture=<picture>{placement.mobileSize&&slide.mobileUrl&&<source media="(max-width:767px)" srcSet={src(slide.mobileUrl)}/>}<img ref={img} onLoad={()=>setLoaded(true)} src={src(slide.desktopUrl)} alt={slide.alt} width={placement.desktopSize[0]} height={placement.desktopSize[1]} style={{'--ad-ratio':placement.desktopSize.join(' / '),'--ad-mobile-ratio':(placement.mobileSize||placement.desktopSize).join(' / ')} as React.CSSProperties} onError={()=>{setFailed(true);onUnavailable();}} decoding="async"/></picture>;
 // A static initial image also respects readers who prefer no motion. Animation is an explicit choice.
 return <div className="public-ad-creative" style={{maxWidth:placement.desktopSize[0]}}>{slide.url?<a href={measurementDisabled?slide.url:"/api/v1/ads/click/"+placement.id+"/"+slide.id+(slide.trackingToken?"?token="+encodeURIComponent(slide.trackingToken):"" )} target={slide.newTab?'_blank':undefined} rel="sponsored noopener noreferrer" referrerPolicy="no-referrer">{picture}{slide.newTab&&<span className="sr-only">Opens in a new tab</span>}</a>:picture}{!reduced&&(slide.desktopAnimated||slide.mobileAnimated)&&<button type="button" className={"public-ad-motion"+(slide.desktopAnimated&&!slide.mobileAnimated?" ad-motion-desktop":!slide.desktopAnimated&&slide.mobileAnimated?" ad-motion-mobile":"")} onClick={()=>setStill(v=>!v)} aria-pressed={!still}>{still?'Allow animation':'Stop animation'}</button>}</div>;
}
