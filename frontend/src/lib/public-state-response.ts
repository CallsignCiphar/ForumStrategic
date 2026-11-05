import {copyDocument,type PageDocument} from '@psf/site-content';
import {NextResponse,type NextRequest} from 'next/server';
export type PublicFailureState='gone'|'unknown'|'hidden'|'temporary'|'maintenance';
export const escapeDocumentText=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export const localStateDestination=(v:unknown,fallback:string)=>typeof v==='string'&&v.length<=2048&&v.startsWith('/')&&!v.startsWith('//')&&!/[\\\s<>\x00-\x1f]/.test(v)?v:fallback;
export async function publicStateCopy(key:'maintenance'|'server-error'|'gone'|'not-found'|'verification'):Promise<PageDocument>{
 let content=copyDocument(key);
 try{const response=await fetch((process.env.API_URL||'http://localhost:4000').replace(/\/$/,'')+'/v1/pages/'+key,{cache:'no-store',signal:AbortSignal.timeout(1500)});if(response.ok){const value=await response.json();if(value.content?.fields)content=value.content;}}catch{/* The failure view must work while its content API is unavailable. */}
 return content;
}
/** Resolve status before streaming while letting Next preserve its HTML/Flight protocol. */
export async function publicStateResponse(req:NextRequest,headers:Headers,state:PublicFailureState,status:404|410|503,maintenance?:{title:string;message:string;retryAfterMinutes:number}){
 const forwarded=new Headers(headers);
 forwarded.set('x-psf-public-state',state);
 forwarded.set('x-psf-public-status',String(status));
 forwarded.set('x-psf-state-return',localStateDestination(req.nextUrl.pathname+req.nextUrl.search,'/'));
 forwarded.delete('x-psf-state-maintenance');
 forwarded.delete('x-psf-analytics-view');forwarded.delete('x-psf-analytics-path');
 const target=new URL('/content-unavailable',req.url);
 return NextResponse.rewrite(target,{status,request:{headers:forwarded},headers:{'Cache-Control':'private, no-store, max-age=0','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer',...(status===503?{'Retry-After':String(state==='maintenance'?(maintenance?.retryAfterMinutes||1)*60:30)}:{})}});
}
