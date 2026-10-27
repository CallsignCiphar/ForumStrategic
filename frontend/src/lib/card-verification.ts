import {NextResponse,type NextRequest} from "next/server";
import type {CardVerification} from "@psf/contracts";
export type VerificationView=CardVerification|{state:"limited"}|{state:"unavailable"};
export const CARD_RESULT_HEADER="x-psf-card-result";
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
 const requestHeaders=new Headers(trustedHeaders);requestHeaders.delete("x-psf-cms-preview");requestHeaders.delete("x-psf-cms-page");requestHeaders.delete(CARD_RESULT_HEADER);requestHeaders.delete("x-psf-return-path");requestHeaders.set(CARD_RESULT_HEADER,encodeURIComponent(JSON.stringify(result)));
 const target=req.nextUrl.clone();target.pathname="/verify/"+(token||"invalid");target.search="";
 return NextResponse.rewrite(target,{status,request:{headers:requestHeaders},headers:{...headers,...(status===429?{"Retry-After":"60"}:status===503?{"Retry-After":"30"}:{})}});
}
export function readVerificationView(encoded:string|null):VerificationView{
 try{if(!encoded||encoded.length>1500)return {state:"unavailable"};const v=JSON.parse(decodeURIComponent(encoded));if(v.state==="limited"||v.state==="unavailable")return {state:v.state};return safeResult(v)||{state:"unavailable"};}catch{return {state:"unavailable"};}
}
