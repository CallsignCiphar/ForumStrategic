'use client';
import {useEffect,useState} from 'react';
type State={ready:boolean;siteKey:string|null;configured:boolean};
let cached:State={ready:false,siteKey:null,configured:false},expires=0,pending:Promise<void>|null=null;
const subscribers=new Set<(value:State)=>void>();
function refresh(){if(pending)return pending;pending=(async()=>{try{const response=await fetch('/api/v1/platform/config',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(8000)});if(!response.ok)throw Error();const value=await response.json(),key=value.turnstileSiteKey;if(key!==null&&(typeof key!=='string'||!/^[A-Za-z0-9_-]{10,100}$/.test(key)))throw Error();cached={ready:true,siteKey:key||process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY||null,configured:value.turnstileSecretConfigured===true};expires=Date.now()+30000;}catch{cached={ready:false,siteKey:null,configured:false};expires=0;}finally{pending=null;for(const listener of subscribers)listener(cached);}})();return pending;}
/** Runtime key rotation takes effect without rebuilding the browser bundle. Failure never bypasses protection. */
export function useChallengeConfiguration(){const [state,setState]=useState<State>({ready:false,siteKey:null,configured:false});useEffect(()=>{subscribers.add(setState);if(Date.now()>=expires)void refresh();else setState(cached);const focus=()=>{if(Date.now()>=expires)void refresh();};window.addEventListener('focus',focus);const timer=window.setInterval(focus,30000);return()=>{subscribers.delete(setState);window.removeEventListener('focus',focus);window.clearInterval(timer);};},[]);return state;}
export function useChallengeAvailability(){const value=useChallengeConfiguration();return !value.ready||process.env.NODE_ENV==='production'&&(!value.siteKey||!value.configured);}
