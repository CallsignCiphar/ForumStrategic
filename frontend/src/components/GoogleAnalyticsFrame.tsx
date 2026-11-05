"use client";
import {googleAnalyticsDocument} from '@/lib/google-analytics-frame';
/** Loaded only inside the current consent/configuration gate; no optional provider work before it. */
export function GoogleAnalyticsFrame(input:{measurementId:string;nonce:string;origin:string;path:string;expiresAt:number}){
 const documentText=googleAnalyticsDocument(input);
 return documentText?<iframe title="Optional PSF analytics" aria-hidden tabIndex={-1} hidden sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer" srcDoc={documentText}/>:null;
}
