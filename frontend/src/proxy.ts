import {publicStateResponse} from '@/lib/public-state-response';
import {customPageAvailability} from '@/lib/custom-page-availability';
import {prelaunchPageAllowed,prelaunchFeed} from '../../shared/launch';
import {optimizedImageResponse} from '@/lib/image-availability';
import {documentPolicy,HSTS,secureTransport} from '../../shared/security-headers';
import {PRIVATE_ROUTE,redirectPath,LEGACY_PATHS} from '../../shared/public-paths';
import {publicPlatformConfig,type PublicPlatformConfig} from "@/lib/platform-config";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import {consentFromCookies} from "@/lib/consent";
import {verificationResponse} from "@/lib/card-verification";
import {articleHref} from "@/lib/site";
import {archiveLookupSlugs} from '../../shared/archive-permalinks';

const RESEARCH = (process.env.NEXT_PUBLIC_RESEARCH_URL || "").replace(/\/+$/, "");
const SITE = (process.env.SITE_URL || "").replace(/\/+$/, "");
const SHARED = /^\/(_next|api|brand|images|icon\.png|favicon\.ico|apple-icon)(\/|$)/;

/** One public publication. Old research-host URLs retain permanent redirects. */
export async function proxy(req:NextRequest,event:NextFetchEvent){
 if(req.nextUrl.pathname==='/_next/image')return optimizedImageResponse(req);
 const nonce=Buffer.from(crypto.randomUUID()).toString('base64'),requestHeaders=new Headers(req.headers);
 const preview=req.nextUrl.pathname.startsWith('/publication-preview/')||req.nextUrl.searchParams.has('cmsPreview');
 const policy=documentPolicy(nonce,{preview});
 requestHeaders.set('x-nonce',nonce);requestHeaders.set('Content-Security-Policy',policy);
 const response=await routeRequest(req,event,requestHeaders);
 if(!req.nextUrl.pathname.startsWith('/api/')){
  response.headers.set('Content-Security-Policy',policy);response.headers.set('X-Frame-Options',preview?'SAMEORIGIN':'DENY');
  if(!/^\/(?:_next|brand|images|media)(?:\/|$)/.test(req.nextUrl.pathname)&&! /\.(?:png|jpe?g|webp|gif|svg|ico|woff2?|css|js|xml|txt|pdf)$/.test(req.nextUrl.pathname))response.headers.set('Cache-Control','private, no-store, max-age=0');
 }
 if(secureTransport())response.headers.set('Strict-Transport-Security',HSTS);
 return response;
}
async function routeRequest(req: NextRequest,event:NextFetchEvent,requestHeaders:Headers) {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  const { pathname, search } = req.nextUrl;
  requestHeaders.set('x-psf-current-path',pathname);
  requestHeaders.delete('x-psf-cms-preview');requestHeaders.delete('x-psf-cms-page');
  for(const key of ['x-psf-public-state','x-psf-public-status','x-psf-state-return','x-psf-state-maintenance'])requestHeaders.delete(key);
  const previewToken=req.nextUrl.searchParams.get('cmsPreview');
  if(req.nextUrl.searchParams.has('cmsPreview')){
    const secureHeaders={'Cache-Control':'private, no-store, max-age=0','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer'};
    let preview:{key:string;path:string}|null=null,status=400;
    if(req.method==='GET'&&req.nextUrl.searchParams.getAll('cmsPreview').length===1&&previewToken&&previewToken.length<=600){
      const forward=new Headers();for(const key of ['cookie','x-forwarded-for','x-real-ip',...(process.env.CLIENT_IP_HEADER?[process.env.CLIENT_IP_HEADER]:[])]){const value=req.headers.get(key);if(value)forward.set(key,value);}
      status=503;try{const response=await fetch((process.env.API_URL||'http://localhost:4000').replace(/\/$/,'')+'/v1/cms/preview?token='+encodeURIComponent(previewToken),{headers:forward,cache:'no-store',signal:AbortSignal.timeout(8000)});status=response.status;if(response.ok)preview=await response.json();}catch{}
    }
    if(!previewToken||!preview||preview.path!==pathname)return new NextResponse('This preview is unavailable. Sign in with the authorized staff account and open a new preview from the CMS.',{status:preview?404:status>=400?status:403,headers:{...secureHeaders,'Content-Type':'text/plain; charset=utf-8'}});
    requestHeaders.set('x-psf-cms-preview',previewToken);requestHeaders.set('x-psf-cms-page',preview.key);
    requestHeaders.delete('x-psf-analytics-view');requestHeaders.delete('x-psf-analytics-path');
    return NextResponse.next({request:{headers:requestHeaders},headers:secureHeaders});
  }
  if(pathname.startsWith('/publication-preview/')){
    const secureHeaders={'Cache-Control':'private, no-store, max-age=0','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer'};
    const match=pathname.match(/^\/publication-preview\/([0-9a-f-]{36})(?:\/share)?$/),revisions=req.nextUrl.searchParams.getAll('revision'),kinds=req.nextUrl.searchParams.getAll('kind');
    if(!match||revisions.length!==1||!/^\d{1,10}$/.test(revisions[0])||kinds.length>1||kinds.length===1&&!['submission','publication'].includes(kinds[0]))return new NextResponse('Open a saved manuscript preview from your workspace.',{status:400,headers:secureHeaders});
    const forward=new Headers();for(const key of ['cookie','x-forwarded-for','x-real-ip',...(process.env.CLIENT_IP_HEADER?[process.env.CLIENT_IP_HEADER]:[])]){const value=req.headers.get(key);if(value)forward.set(key,value);}
    let status=503;try{const r=await fetch((process.env.API_URL||'http://localhost:4000').replace(/\/$/,'')+(kinds[0]==='publication'?'/v1/admin/publications/':'/v1/submissions/')+match[1]+'/preview?revision='+revisions[0],{headers:forward,cache:'no-store',signal:AbortSignal.timeout(12000)});status=r.status;await r.body?.cancel();}catch{}
    if(status!==200)return new NextResponse(status===409?'The saved record changed. Reopen its preview from the editor.':'This preview is unavailable. Sign in with the authorized account and reopen it from your workspace.',{status,headers:{...secureHeaders,'Content-Type':'text/plain; charset=utf-8'}});
    requestHeaders.delete('x-psf-analytics-view');requestHeaders.delete('x-psf-analytics-path');requestHeaders.delete('x-psf-return-path');
    return NextResponse.next({request:{headers:requestHeaders},headers:secureHeaders});
  }
  // Internal API calls must retain their Authorization header, including on the bare host.
  if (pathname.startsWith("/api/")) return NextResponse.next({request:{headers:requestHeaders}});
  if (SITE) {
    const siteHost = new URL(SITE).host;
    if (siteHost.startsWith("www.") && host === siteHost.slice(4)) return NextResponse.redirect(new URL(pathname + search, SITE), 308);
  }
  if (SITE && RESEARCH && new URL(RESEARCH).host !== new URL(SITE).host && host === new URL(RESEARCH).host && !SHARED.test(pathname)) {
    let path = pathname.startsWith("/research") ? pathname : "/research" + (pathname === "/" ? "" : pathname);
    if (pathname === "/robots.txt" || pathname === "/sitemap.xml") path = pathname;
    if (/^\/(articles|topics|authors|global-watch|about|privacy|terms|contact)(\/|$)/.test(pathname)) path = pathname;
    return NextResponse.redirect(new URL(path + search, SITE), 301);
  }
  let platform:PublicPlatformConfig|null=null;
  const operationalBypass=pathname==='/verify-email'||pathname==='/.well-known/security.txt'||/^\/(?:_next|api|brand|images|icon\.png|favicon\.ico|apple-icon|media|admin|portal|sign-in|join|set-password|reset-password|forgot-password|account-export|application-status|verify)(?:\/|$)/.test(pathname);
  if(!operationalBypass||pathname==='/join'||/^\/portal\/(?:research|reviews)(?:\/|$)/.test(pathname)){
    try{platform=await publicPlatformConfig(req.headers);}catch{/* Do not serve a cached publication when operational state is unknown. */}
    if(!operationalBypass&&(!platform||platform.maintenance.enabled))return publicStateResponse(req,requestHeaders,'maintenance',503,platform?.maintenance);
  }
  if(platform?.launch?.mode==='coming_soon'&&!prelaunchPageAllowed(pathname)){
    const headers={'Cache-Control':'private, no-store, max-age=0','X-Robots-Tag':'noindex, nofollow, noarchive'};
    if(prelaunchFeed(pathname))return new NextResponse(null,{status:503,headers});
    if(pathname==='/'){
      requestHeaders.delete('x-psf-analytics-view');requestHeaders.delete('x-psf-analytics-path');
      return NextResponse.next({request:{headers:requestHeaders},headers});
    }
    return NextResponse.redirect(new URL('/',SITE||req.nextUrl.origin),{status:307,headers});
  }
  // Decide disabled-module status before streaming; keep its saved content private.
  if(platform?.modules?.research.enabled!==true&&(/^\/(?:research|portal\/(?:research|reviews))(?:\/|$)/.test(pathname)||pathname==='/policies/peer-review'))return publicStateResponse(req,requestHeaders,'unknown',404);
  // These internal state routes are not public pages; authorised CMS previews were handled above.
  // Resolve its 404 before rendering; a late notFound() here produced an empty Next error document.
  if(pathname==='/maintenance'||pathname==='/content-unavailable'||/^\/cms-state(?:\/|$)/.test(pathname))return publicStateResponse(req,requestHeaders,'unknown',404);
  if(/^\/verify(?:\/|$)/.test(pathname))return verificationResponse(req,requestHeaders);
  // Fixed retirements precede editable redirects and resolve before any page starts streaming.
  if(LEGACY_PATHS[pathname])return NextResponse.redirect(new URL(LEGACY_PATHS[pathname]+search,req.url),301);
  // Read managed public redirects before a route starts streaming. No cookies are forwarded.
  if((req.method==='GET'||req.method==='HEAD')&&!PRIVATE_ROUTE.test(pathname)&&redirectPath(pathname)){
    try{const response=await fetch((process.env.API_URL||'http://localhost:4000').replace(/\/$/,'')+'/v1/redirects/resolve?'+new URLSearchParams({path:pathname}),{cache:'no-store',signal:AbortSignal.timeout(4000)});
      if(response.ok){const result=await response.json(),destination=typeof result.path==='string'?redirectPath(result.path):null;if(destination&&destination!==pathname){const target=new URL(destination,SITE||req.nextUrl.origin);target.search=search;return NextResponse.redirect(target,{status:301,headers:{'Cache-Control':'no-store'}});}}
    }catch{/* Existing publication availability checks still fail closed below. */}
  }
  const legacyPaper = pathname.match(/^\/research\/papers\/([a-z0-9-]+)$/);
  if (legacyPaper) return NextResponse.redirect(new URL("/research/" + legacyPaper[1] + search, req.url), 301);
  const legacyScholar = pathname.match(/^\/research\/scholars\/([a-z0-9-]+)$/);
  if (legacyScholar) return NextResponse.redirect(new URL("/authors/" + legacyScholar[1] + search, req.url), 301);
  if (pathname === "/atlas") {
    const target = new URL('/global-watch'+search,SITE||req.url);
    if (!target.searchParams.has("range")) target.searchParams.set("range", "all");
    return NextResponse.redirect(target, 301);
  }
  if(/^\/(?:topics|reports\/category|research\/category)\/[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(pathname)) {
    let state="temporary",destination:string|undefined;
    try{const api=(process.env.API_URL||"http://localhost:4000").replace(/\/$/,"");const result=await fetch(api+"/v1/taxonomy/resolve?"+new URLSearchParams({path:pathname}),{cache:"no-store",signal:AbortSignal.timeout(4000)});if(result.ok){const data=await result.json();state=data.state;destination=data.path;}}catch{}
    if(state==="redirect"&&destination&&/^\/(?:topics|reports\/category|research\/category)\//.test(destination))return NextResponse.redirect(new URL(destination+search,req.url),301);
    if(state==="gone"||state==="temporary")return publicStateResponse(req,requestHeaders,state,state==="gone"?410:503);
  }
  const publication = pathname.match(/^\/(?:articles|reports|newsroom|research(?:\/papers)?)\/([a-z0-9-]+)(?:\/(?:markdown|opengraph-image))?$/);
  const researchPages=new Set(["peer-review","guidelines","library","submit","calls","saved","scholars","papers"]);
  if(publication&&!(pathname.startsWith("/research/")&&researchPages.has(publication[1]))){
    let state="temporary";
    try {
      const api=(process.env.API_URL||"http://localhost:4000").replace(/\/$/,"");
      const candidates=pathname.startsWith("/articles/")?archiveLookupSlugs(publication[1]):[publication[1]];
      for(const lookup of candidates){
        const response=await fetch(api+"/v1/"+(pathname.startsWith("/newsroom/")?"newsroom":"articles")+"/"+encodeURIComponent(lookup)+"/availability",{cache:"no-store",signal:AbortSignal.timeout(4000)});
        state=response.ok?(await response.json()).state:"temporary";
        if(state!=="unknown")break;
      }
    } catch { /* Do not serve a cached article when its publication state cannot be verified. */ }
    if(["gone","hidden","unknown","temporary"].includes(state)){
      return publicStateResponse(req,requestHeaders,state as 'gone'|'hidden'|'unknown'|'temporary',state==="gone"?410:state==="temporary"?503:404);
    }
    if(state==="available"&&pathname==="/articles/"+publication[1]&&articleHref(publication[1])!==pathname){
      return NextResponse.redirect(new URL(articleHref(publication[1])+search,req.url),301);
    }
  }
  if(pathname === "/authors/https-pakstrategic-com-author-pkadmin-author") return NextResponse.redirect(new URL("/authors/psf-desk"+search,req.url),301);
  const authorPath=pathname.match(/^\/authors\/([a-z0-9-]+)$/);
  if(authorPath){
    let status=503,author:{redirect?:string}|null=null;
    try{const r=await fetch((process.env.API_URL||'http://localhost:4000').replace(/\/$/,'')+'/v1/authors/'+authorPath[1],{cache:'no-store',signal:AbortSignal.timeout(8000)});status=r.status;if(r.ok)author=await r.json();}catch{}
    if(author?.redirect&&/^[a-z0-9-]+$/.test(author.redirect))return NextResponse.redirect(new URL('/authors/'+author.redirect+search,req.url),301);
    if(status!==200)return publicStateResponse(req,requestHeaders,status===410?'gone':status===404?'unknown':'temporary',status===410?410:status===404?404:503);
  }
  const customUnavailable=await customPageAvailability(req,requestHeaders);if(customUnavailable)return customUnavailable;
  // The server auth guard uses the actual workspace destination, never a client-supplied header.
  requestHeaders.delete("x-psf-return-path");
  requestHeaders.delete("x-psf-analytics-view");requestHeaders.delete("x-psf-analytics-path");
  const documentRequest=req.method==="GET"&&(req.headers.get("accept")||"").includes("text/html")&&!req.headers.has("rsc")&&!req.headers.has("next-router-prefetch")&&!/prefetch|prerender/i.test((req.headers.get("purpose")||"")+" "+(req.headers.get("sec-purpose")||""));
  const publicPath=!PRIVATE_ROUTE.test(pathname)&&!/^\/(?:admin|portal|verify|sign-in|join|set-password|reset-password|forgot-password|account-export|content-unavailable|api|_next)(?:\/|$)/.test(pathname)&&/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/.test(pathname);
  if(documentRequest&&publicPath&&platform&&consentFromCookies(req.headers.get("cookie")||"",platform.consentVersion)?.analytics){
    const id=crypto.randomUUID();requestHeaders.set("x-psf-analytics-view",id);requestHeaders.set("x-psf-analytics-path",pathname);
    const api=(process.env.API_URL||"http://localhost:4000").replace(/\/$/,""),forward=new Headers({'Content-Type':'application/json',Origin:SITE||req.nextUrl.origin});
    for(const name of ['cookie','user-agent','x-forwarded-for','x-real-ip',...(process.env.CLIENT_IP_HEADER?[process.env.CLIENT_IP_HEADER]:[])]){const value=req.headers.get(name);if(value)forward.set(name,value);}
    event.waitUntil(fetch(api+'/v1/track/view',{method:'POST',headers:forward,body:JSON.stringify({viewId:id,path:pathname,referrer:req.headers.get('referer')||'',utmSource:req.nextUrl.searchParams.get('utm_source')||'',utmMedium:req.nextUrl.searchParams.get('utm_medium')||'',utmCampaign:req.nextUrl.searchParams.get('utm_campaign')||''}),cache:'no-store',signal:AbortSignal.timeout(3000)}).then(r=>r.body?.cancel()).catch(()=>{}));
  }
  if(/^\/(admin|portal)(\/|$)/.test(pathname))requestHeaders.set("x-psf-return-path",pathname+search);
  return NextResponse.next({request:{headers:requestHeaders},...(pathname.startsWith('/account-export/')||pathname==='/verify-email')?{headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow, noarchive'}}:{}});
}
export const config = { matcher: ["/((?!_next/static).*)"] };
