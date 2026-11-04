"use client";
import {useSecurityNonce} from "../SecurityNonce";
import Script from "next/script";
import { useEffect,useRef,useState } from "react";
type Turnstile={render:(element:HTMLElement,options:Record<string,unknown>)=>string;remove:(id:string)=>void};
declare global{interface Window{turnstile?:Turnstile}}
import {useChallengeConfiguration} from './challenge-config';
export {useChallengeAvailability} from './challenge-config';
export function Challenge({attempt=0,action="signup",siteKeyOverride}:{siteKeyOverride?:string;attempt?:number;action?:"signup"|"login"|"forgot-password"|"form-contact"|"form-corrections"|"form-advertise"|"form-copyright"|"integration-test"}){
 const nonce=useSecurityNonce();
 const ref=useRef<HTMLDivElement>(null),[ready,setReady]=useState(false);const [error,setError]=useState(false);
 const [size,setSize]=useState<"compact"|"flexible"|null>(null);
 const runtime=useChallengeConfiguration(),key=siteKeyOverride??runtime.siteKey;
 const unavailable=siteKeyOverride?false:!runtime.ready||process.env.NODE_ENV==="production"&&(!key||!runtime.configured);
 useEffect(()=>{
  const element=ref.current;if(!key||!element)return;
  // The flexible widget has a 300px minimum; padded mobile forms can be narrower.
  const measure=()=>{const width=element.getBoundingClientRect().width;if(width>0)setSize(width<300?"compact":"flexible");};
  measure();const observer=new ResizeObserver(measure);observer.observe(element);return()=>observer.disconnect();
 },[key]);
 useEffect(()=>{if(!ready||!key||!size||!ref.current||!window.turnstile)return;const id=window.turnstile.render(ref.current,{sitekey:key,action,theme:"light",size,"error-callback":()=>setError(true),"expired-callback":()=>setError(true),callback:()=>setError(false)});return()=>window.turnstile?.remove(id);},[ready,key,size,attempt,action]);
 if(!key||unavailable)return unavailable?<p className="field-error" role="status">Verification is temporarily unavailable. Please try again later.</p>:null;
 return <><Script nonce={nonce} src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={()=>setReady(true)} onError={()=>setError(true)}/><div ref={ref} data-size={size||undefined} style={{minWidth:0,width:"100%"}}/>{error&&<p className="field-error" role="alert">The verification check couldn’t load. Check your connection and try again.</p>}</>;
}
