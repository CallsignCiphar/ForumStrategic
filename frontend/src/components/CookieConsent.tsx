"use client";
import Link from "next/link";
import {createContext, useCallback, useContext, useEffect, useId, useRef, useState} from "react";
import {X} from "lucide-react";
import {WorkspaceDialog} from "@/components/workspace/WorkspaceDialog";
import {setBrowserConsentVersion, ACCEPT_OPTIONAL, CONSENT_CATEGORIES, CONSENT_VERSION, REJECT_OPTIONAL, consentFromCookies, makeConsent, serializeConsent, type ConsentCategory, type ConsentChoices, type ConsentRecord} from "@/lib/consent";

type ConsentContextValue = {analyticsProviderId:string|null;measurementDisabled:boolean;editorialPreview:boolean;ready: boolean; record: ConsentRecord | null; allowed: (category: ConsentCategory) => boolean; allow: (category: ConsentCategory) => boolean; open: () => void};
const ConsentContext = createContext<ConsentContextValue>({analyticsProviderId:null,measurementDisabled:false,editorialPreview:false,ready:false, record:null, allowed:()=>false, allow:()=>false, open:()=>{}});
export const useConsent = () => useContext(ConsentContext);
const descriptions: Record<ConsentCategory, {label:string; description:string}> = {
  analytics: {label:"Analytics", description:"Allow PSF readership measurement and, when configured, Google Analytics. Google receives your IP address and browser details. Reading the website does not require them."},
  social: {label:"Social media", description:"Allow embedded X and Instagram content. These services receive your IP address and browser details and may use their own cookies."},
  video: {label:"Video", description:"Allow YouTube videos using youtube-nocookie.com. YouTube receives your IP address and browser details when a player loads."},
};

export function ConsentProvider({children,version:initialVersion=CONSENT_VERSION,measurementDisabled=false,editorialPreview=false,initialRecord=null,showInitialPrompt=true}:{children:React.ReactNode;version?:string;measurementDisabled?:boolean;editorialPreview?:boolean;initialRecord?:ConsentRecord|null;showInitialPrompt?:boolean}) {
  const [version,setVersion]=useState(initialVersion),[analyticsProviderId,setAnalyticsProviderId]=useState<string|null>(null);
  const [record,setRecord]=useState<ConsentRecord|null>(initialRecord),[ready,setReady]=useState(false),[settings,setSettings]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const channel=useRef<BroadcastChannel|null>(null),blocked=useRef(false),bannerRef=useRef<HTMLElement>(null),errorRef=useRef<HTMLParagraphElement>(null),trigger=useRef<HTMLElement|null>(null);
  const read=useCallback(()=>{try{return consentFromCookies(document.cookie,version);}catch{return null;}},[version]);
  const sync=useCallback(()=>{const next=blocked.current?null:read();setRecord(prior=>JSON.stringify(prior)===JSON.stringify(next)?prior:next);},[read]);
  useEffect(()=>{
    let stopped=false,request:AbortController|null=null;
    const refresh=async()=>{request?.abort();request=new AbortController();const current=request;try{const response=await fetch('/api/v1/platform/config',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.any([current.signal,AbortSignal.timeout(8000)])});if(!response.ok)throw Error();const config=await response.json();if(typeof config.consentVersion!=='string'||!/^[a-zA-Z0-9.-]{1,60}$/.test(config.consentVersion))throw Error();if(stopped||current.signal.aborted)return;setBrowserConsentVersion(config.consentVersion);setVersion(config.consentVersion);setAnalyticsProviderId(typeof config.googleAnalyticsMeasurementId==='string'&&/^G-[A-Z0-9]{4,30}$/.test(config.googleAnalyticsMeasurementId)?config.googleAnalyticsMeasurementId:null);setReady(true);}catch{if(stopped||current.signal.aborted)return;setBrowserConsentVersion(null);setRecord(null);setAnalyticsProviderId(null);setReady(false);}};
    const visible=()=>{if(document.visibilityState==='visible')void refresh();};void refresh();const timer=window.setInterval(visible,30000);window.addEventListener('focus',visible);document.addEventListener('visibilitychange',visible);
    return()=>{stopped=true;request?.abort();window.clearInterval(timer);window.removeEventListener('focus',visible);document.removeEventListener('visibilitychange',visible);setBrowserConsentVersion(null);};
  },[]);
  useEffect(()=>{
    sync();
    const visible=()=>{if(document.visibilityState==="visible")sync();};
    window.addEventListener("focus",sync);document.addEventListener("visibilitychange",visible);
    const timer=window.setInterval(sync,30000);
    try {channel.current=new BroadcastChannel("psf-consent");channel.current.onmessage=sync;}catch{}
    return()=>{window.removeEventListener("focus",sync);document.removeEventListener("visibilitychange",visible);window.clearInterval(timer);channel.current?.close();channel.current=null;};
  },[sync]);
  useEffect(()=>{
    if(!record)return;
    const remaining=record.expiresAt-Date.now();if(remaining<=0){sync();return;}
    const timer=window.setTimeout(sync,Math.min(remaining,2147483647));return()=>window.clearTimeout(timer);
  },[record,sync]);
  useEffect(()=>{
    const el=bannerRef.current,root=document.documentElement;
    if(!el||record){root.style.removeProperty("--consent-height");return;}
    const measure=()=>root.style.setProperty("--consent-height",`${el.getBoundingClientRect().height}px`);
    measure();const observer=new ResizeObserver(measure);observer.observe(el);
    return()=>{observer.disconnect();root.style.removeProperty("--consent-height");};
  },[ready,record,error,showInitialPrompt]);
  useEffect(()=>{if(error)errorRef.current?.focus();},[error,settings]);
  useEffect(()=>{if(ready&&!record?.analytics){try{if(document.cookie.split(";").some(s=>s.trim().startsWith("psf_vid=")))document.cookie=`psf_vid=; Path=/; Max-Age=0; SameSite=Lax${location.protocol==="https:"?"; Secure":""}`;}catch{}}},[ready,record]);

  function save(choices:ConsentChoices) {
    if(!ready){setError("Cookie settings are temporarily unavailable. Optional features stay off. Try again shortly.");return false;}
    const next=makeConsent(choices,version);setNotice("");
    try{
      document.cookie=serializeConsent(next,location.protocol==="https:");
      if(JSON.stringify(read())!==JSON.stringify(next))throw Error("blocked");
      // This identifier is used only by the optional analytics module. Never clear authentication cookies.
      if(!next.analytics)document.cookie=`psf_vid=; Path=/; Max-Age=0; SameSite=Lax${location.protocol==="https:"?"; Secure":""}`;
      blocked.current=false;setRecord(next);setError("");setNotice("Cookie choices saved. You can change them in Cookie settings.");try{channel.current?.postMessage("changed");}catch{}return true;
    }catch{blocked.current=true;setRecord(null);setError("Your browser did not save the choice. Optional content stays off. Check your cookie settings and try again; you can still read PSF.");return false;}
  }
  function open(){trigger.current=document.activeElement as HTMLElement|null;setError("");setSettings(true);}
  function finish(choices:ConsentChoices){if(save(choices)){setSettings(false);requestAnimationFrame(()=>{if(!trigger.current?.isConnected)document.querySelector<HTMLElement>("#main")?.focus({preventScroll:true});});}}
  function allow(category:ConsentCategory){return save({...REJECT_OPTIONAL,...read(),[category]:true});}
  const allowed=(category:ConsentCategory)=>(category!=='analytics'||!measurementDisabled)&&ready&&!!record&&record.version===version&&record.expiresAt>Date.now()&&record[category]===true;
  return <ConsentContext.Provider value={{ready,record,allowed,allow,open,measurementDisabled,editorialPreview,analyticsProviderId}}>
    {children}
    <p className="sr-only" role="status" aria-live="polite">{notice}</p>
    {showInitialPrompt&&!record&&<section ref={bannerRef} className="cookie-banner" aria-label="Cookie consent" aria-busy={!ready}>
      <div className="container cookie-banner-inner">
        <p>We use essential cookies to run PSF. Optional analytics and external media stay off until you allow them. <Link href="/cookies">Cookie Policy</Link></p>
        {error&&!settings&&<p ref={errorRef} className="cookie-error" role="alert" tabIndex={-1}>{error}</p>}
        <div className="cookie-choices" role="group" aria-label="Cookie choices">
          <button type="button" disabled={!ready} onClick={()=>{trigger.current=null;finish(ACCEPT_OPTIONAL);}}>Accept all</button>
          <button type="button" disabled={!ready} onClick={()=>{trigger.current=null;finish(REJECT_OPTIONAL);}}>Reject non-essential</button>
          <button type="button" disabled={!ready} onClick={open}>Settings</button>
        </div>
      </div>
    </section>}
    {settings&&<WorkspaceDialog showClose={false} title="Cookie settings" onClose={()=>setSettings(false)} trigger={trigger.current} restoreFocus={()=>!!trigger.current?.isConnected}>
      <CookieSettings record={record} error={error} errorRef={errorRef} onClose={()=>setSettings(false)} onSave={finish}/>
    </WorkspaceDialog>}
  </ConsentContext.Provider>;
}

function CookieSettings({record,error,errorRef,onClose,onSave}:{record:ConsentRecord|null;error:string;errorRef:React.RefObject<HTMLParagraphElement|null>;onClose:()=>void;onSave:(choices:ConsentChoices)=>void}) {
  const [choices,setChoices]=useState<ConsentChoices>(()=>({...REJECT_OPTIONAL,...record})),[changed,setChanged]=useState("");const id=useId(),previous=useRef(record);
  useEffect(()=>{if(previous.current!==record){previous.current=record;setChoices({...REJECT_OPTIONAL,...record});setChanged(error?"":"The saved choices changed. Review the current settings before saving.");}if(error)setChanged("");},[record,error]);
  return <>
    <button type="button" className="cookie-settings-close icon-btn" aria-label="Close cookie settings" data-dialog-cancel onClick={onClose}><X size={20}/></button>
    <div className="workspace-modal-body cookie-settings">
      <p>Choose which optional features can load. Essential cookies keep sign-in, security and your choices working. You can change your mind at any time.</p>
      {changed&&<p role="status" className="cookie-settings-notice">{changed}</p>}
      {error&&<p ref={errorRef} className="cookie-error" role="alert" tabIndex={-1}>{error}</p>}
      <div className="cookie-category"><div><h3 id={id+"-essential"}>Essential <span>Always on</span></h3><p id={id+"-essential-help"}>Required to provide the service, protect forms and remember cookie choices.</p></div><input type="checkbox" role="switch" aria-labelledby={id+"-essential"} aria-describedby={id+"-essential-help"} checked disabled/></div>
      {CONSENT_CATEGORIES.map(category=><label className="cookie-category" key={category}><span><strong>{descriptions[category].label}</strong><span id={id+category} className="cookie-category-description">{descriptions[category].description}</span></span><input type="checkbox" role="switch" aria-label={descriptions[category].label} aria-describedby={id+category} checked={choices[category]} onChange={e=>setChoices(p=>({...p,[category]:e.target.checked}))}/></label>)}
      <p className="cookie-policy-note">External content stays hidden until you allow its category. Turning a category off removes its embedded content. A provider may retain cookies it already set; you can remove them in your browser. <Link href="/cookies" onClick={onClose}>Read the Cookie Policy</Link>.</p>
    </div>
    <div className="workspace-modal-actions"><div className="btn-row"><button type="button" className="btn btn-outline" onClick={()=>onSave(REJECT_OPTIONAL)}>Reject non-essential</button><button type="button" className="btn btn-primary" onClick={()=>onSave(choices)}>Save choices</button></div></div>
  </>;
}

export function CookieSettingsButton({label="Cookie settings",className="cookie-settings-link"}:{label?:string;className?:string}) {
  const {open,ready}=useConsent();return <button type="button" className={className} onClick={open} disabled={!ready}>{label}</button>;
}

/** Children must be inert React elements: never preload an embed or fetch a third-party resource outside this boundary. */
export function ConsentGate({category,provider,children}:{category:"social"|"video";provider:string;children:React.ReactNode}) {
  const {allowed,allow,open}=useConsent(),ref=useRef<HTMLDivElement>(null),[near,setNear]=useState(false),[failure,setFailure]=useState(false),focusAfterAllow=useRef(false);
  useEffect(()=>{const node=ref.current;if(!node)return;if(!("IntersectionObserver" in window)){setNear(true);return;}const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setNear(true);observer.disconnect();}},{rootMargin:"200px"});observer.observe(node);return()=>observer.disconnect();},[]);
  const permitted=allowed(category);
  useEffect(()=>{if(permitted&&near&&focusAfterAllow.current){focusAfterAllow.current=false;ref.current?.focus({preventScroll:true});}},[permitted,near]);
  return <div ref={ref} tabIndex={-1} aria-label={provider+" content"} className="consent-gate" data-consent-category={category} data-consent-allowed={permitted}>
    {permitted&&near?children:<div className="consent-placeholder"><h3>{category==="video"&&!permitted?"Video content is hidden until you allow video cookies.":provider}</h3><p>{permitted?"Content will load as you reach this section.":category==="video"?"Playing this video connects to YouTube. You can change your choice at any time in Cookie settings.":`${provider} content is hidden until you allow social media cookies.`}</p>{!permitted&&<><div className="btn-row"><button type="button" className="btn btn-outline" onClick={()=>{focusAfterAllow.current=true;setFailure(!allow(category));setNear(true);}}>{category==="video"?"Allow and play":"Allow and load"}</button><button type="button" className="btn btn-outline" onClick={open}>Cookie settings</button></div>{failure&&<p role="alert">The choice could not be saved. Optional content stays off.</p>}</>}</div>}
  </div>;
}
