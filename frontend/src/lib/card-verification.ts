import {publicStateCopy,escapeDocumentText as escape} from './public-state-response';
import {CARD_VERIFICATION_CSS} from './card-verification-style';
import {CARD_VERIFICATION_FONTS} from './card-verification-fonts';
import {site} from './site';
import {cardVerificationPresentation,CARD_VERIFICATION_INTRO,VERIFICATION_SCAN_PATHS} from './card-verification-presentation';
import {NextResponse,type NextRequest} from "next/server";
import type {CardVerification} from "@psf/contracts";
export type VerificationView=CardVerification|{state:"limited"}|{state:"unavailable"};
const headers={"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow, noarchive","Referrer-Policy":"no-referrer","X-Frame-Options":"DENY"};
function safeResult(value:unknown):CardVerification|null{
 if(!value||typeof value!=="object")return null;
 const v=value as Record<string,unknown>;
 if(v.state==="unknown")return {state:"unknown"};
 if((v.state!=="active"&&v.state!=="inactive")||typeof v.cardId!=="string"||!v.cardId||v.cardId.length>40||typeof v.verifiedAt!=="string"||!Number.isFinite(Date.parse(v.verifiedAt)))return null;
 if(v.state==="inactive")return {state:"inactive",cardId:v.cardId,verifiedAt:v.verifiedAt};
 if(typeof v.designation!=="string"||!v.designation||v.designation.length>80)return null;
 return {state:"active",cardId:v.cardId,designation:v.designation,verifiedAt:v.verifiedAt};
}
/** One backend lookup before streaming, preserving HTTP404/429/503 and counting a scan only once. */
export async function verificationResponse(req:NextRequest,trustedHeaders:Headers=new Headers(req.headers)){
 if(req.method!=="GET"&&req.method!=="HEAD")return new NextResponse(null,{status:405,headers:{...headers,Allow:"GET, HEAD"}});
 let result:VerificationView={state:"unavailable"},status=503;
 const token=req.nextUrl.pathname.match(/^\/verify\/([A-Za-z0-9_-]{24})$/)?.[1];
 // Invalid paths use the same rate-limited API without revealing why verification failed.
 try{
  const forwarding=new Headers();const ipHeader=process.env.CLIENT_IP_HEADER?.trim().toLowerCase()||"x-forwarded-for";
  const ip=req.headers.get(ipHeader)?.split(",")[0].trim()||req.headers.get("x-real-ip");if(ip)forwarding.set(ipHeader,ip.slice(0,64));
  const api=(process.env.API_URL||"http://localhost:4000").replace(/\/$/,"");
  const response=await fetch(api+"/v1/cards/verify/"+(token||"invalid"),{method:req.method==="HEAD"?"HEAD":"GET",headers:forwarding,cache:"no-store",signal:AbortSignal.timeout(6000)});
  if(response.status===429){result={state:"limited"};status=429;}
  else if(response.status===404){result={state:"unknown"};status=404;}
  else if(response.ok){if(req.method==="HEAD"){result={state:"unknown"};status=200;}else{const parsed=safeResult(await response.json());if(parsed){result=parsed;status=parsed.state==="unknown"?404:200;}}}
 }catch{/* A service failure must never assert that a real card is invalid. */}
 const page=await publicStateCopy('verification'),view=cardVerificationPresentation(result,page.fields),card=view.card;
 const scanIcon=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">${VERIFICATION_SCAN_PATHS.map(d=>`<path d="${d}"/>`).join('')}</svg>`;
 const stateIcon=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/>${view.paths.map(d=>`<path d="${d}"/>`).join('')}</svg>`;
 const html=`<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><title>${escape(view.title)} — ${escape(site.name)}</title>${CARD_VERIFICATION_FONTS.map(url=>`<link rel="preload" href="${url}" as="font" type="font/woff2" crossorigin="anonymous">`).join('')}<style nonce="${escape(trustedHeaders.get('x-nonce')||'')}">${CARD_VERIFICATION_CSS}</style></head><body class="card-verification-document"><main class="card-verification"><header class="verification-intro"><span class="verification-scan" aria-hidden="true">${scanIcon}</span><h1>${escape(CARD_VERIFICATION_INTRO.title)}</h1><p>${escape(CARD_VERIFICATION_INTRO.description)}</p></header><section class="verification-panel verification-state-${view.state}" aria-labelledby="verification-title"><div class="verification-status"><span class="verification-mark" aria-hidden="true">${stateIcon}</span><div><h2 id="verification-title">${escape(view.title)}</h2>${view.message?`<p>${escape(view.message)}</p>`:''}</div></div>${card?`<dl class="verification-details"><div><dt>Card ID</dt><dd>${escape(card.cardId)}</dd></div>${card.state==='active'?`<div><dt>Designation</dt><dd>${escape(card.designation)}</dd></div>`:''}<div class="verification-time"><dt>Checked</dt><dd><time datetime="${escape(card.verifiedAt)}">${escape(view.checked)}</time></dd></div></dl>`:''}<div class="verification-issuer"><img src="/brand/psf-emblem-64.png" width="28" height="28" alt=""><p>${card?'Issued by ':''}${escape(site.name)}. Questions?</p></div><nav class="verification-support" aria-label="PSF support"><a href="/">Visit PSF</a><a href="/contact">Contact PSF</a></nav></section></main></body></html>`;
 return new NextResponse(req.method==='HEAD'?null:html,{status,headers:{...headers,'Content-Type':'text/html; charset=utf-8',...(status===429?{'Retry-After':'60'}:status===503?{'Retry-After':'30'}:{})}});
}
