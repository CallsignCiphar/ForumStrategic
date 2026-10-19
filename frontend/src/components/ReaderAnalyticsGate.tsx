"use client";
import dynamic from 'next/dynamic';
import {useConsent} from './CookieConsent';
const Analytics=dynamic(()=>import('./ReaderAnalytics').then(module=>module.ReaderAnalytics),{ssr:false});
/** Do not download optional measurement code until consent allows it. */
export function ReaderAnalyticsGate(props:{initialViewId:string|null;initialPath:string|null}){
 const {ready,record,measurementDisabled}=useConsent();
 return ready&&record?.analytics&&!measurementDisabled?<Analytics {...props}/>:null;
}
