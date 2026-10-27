"use client";
import {useSecurityNonce} from "../SecurityNonce";
import Script from "next/script";
import { useEffect,useRef,useState } from "react";
type Turnstile={render:(element:HTMLElement,options:Record<string,unknown>)=>string;remove:(id:string)=>void};
declare global{interface Window{turnstile?:Turnstile}}
export const challengeUnavailable=process.env.NODE_ENV==="production"&&!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
export function Challenge({attempt=0,action="signup"}:{attempt?:number;action?:"signup"|"login"|"forgot-password"|"form-contact"|"form-corrections"|"form-advertise"|"form-copyright"}){
 const nonce=useSecurityNonce();
 const ref=useRef<HTMLDivElement>(null),[ready,setReady]=useState(false);const [error,setError]=useState(false);
 const key=process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
 useEffect(()=>{if(!ready||!key||!ref.current||!window.turnstile)return;const id=window.turnstile.render(ref.current,{sitekey:key,action,theme:"light",size:"flexible","error-callback":()=>setError(true),callback:()=>setError(false)});return()=>window.turnstile?.remove(id);},[ready,key,attempt,action]);
 if(!key)return challengeUnavailable?<p className="field-error" role="status">Verification is temporarily unavailable. Please try again later.</p>:null;
 return <><Script nonce={nonce} src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={()=>setReady(true)} onError={()=>setError(true)}/><div ref={ref}/>{error&&<p className="field-error" role="alert">The verification check couldn’t load. Check your connection and try again.</p>}</>;
}
