'use client';
import {useEffect} from 'react';
import {usePathname} from 'next/navigation';
import {useConsent} from './CookieConsent';
import {useSecurityNonce} from './SecurityNonce';
import dynamic from 'next/dynamic';
const AnalyticsFrame=dynamic(()=>import('./GoogleAnalyticsFrame').then(module=>module.GoogleAnalyticsFrame).catch(()=>()=>null),{ssr:false});
/** Removing the frame destroys its script realm on withdrawal, policy failure, disconnect or private navigation. */
export function GoogleAnalyticsGate(){
 const {ready,record,measurementDisabled,analyticsProviderId}=useConsent(),path=usePathname(),nonce=useSecurityNonce();
 const allowed=ready&&record?.analytics===true&&!measurementDisabled&&record.expiresAt>Date.now()&&!!analyticsProviderId;
 useEffect(()=>{if(allowed)return;try{for(const part of document.cookie.split(';')){const name=part.trim().split('=')[0];if(/^psf_ga(?:_[A-Za-z0-9]+)?$/.test(name))document.cookie=name+'=; Path=/; Max-Age=0; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'');}}catch{/* Cookie denial keeps optional tracking off. */}},[allowed]);
 // Keep optional provider code outside the initial article bundle. Withdrawal removes
 // the entire component, even if its chunk was still loading when consent changed.
 return allowed&&typeof window!=='undefined'?<AnalyticsFrame measurementId={analyticsProviderId!} nonce={nonce||''} origin={location.origin} path={path} expiresAt={record!.expiresAt}/>:null;
}
