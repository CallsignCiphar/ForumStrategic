import {notFound} from 'next/navigation';
import {site,siteUrl} from './site';
import {publicPageMetadata} from './public-metadata';
import {pageImageKey} from '@psf/site-content';
import 'server-only';
import {cache} from 'react';
import {headers,cookies} from 'next/headers';
import type {Metadata} from 'next';
import {pageTemplate,copyDocument,richTextToBlocks,publicPolicySections,publicPolicyText,type PageSnapshot} from '@psf/site-content';
import {getPolicy,type Policy} from '@/lib/policies';
import {publicPlatformConfig} from '@/lib/platform-config';
/** The site never shows the long dash, even in text an editor typed in the CMS. */
function withoutLongDashes<T>(value:T):T{if(typeof value==='string')return value.replace(/\s*\u2014\s*/g,', ') as T;if(Array.isArray(value))return value.map(withoutLongDashes) as T;if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,withoutLongDashes(v)])) as T;return value;}
export const sitePage=cache(async(key:string):Promise<PageSnapshot>=>{
 const incoming=await headers(),preview=incoming.get('x-psf-cms-page')===key?incoming.get('x-psf-cms-preview'):null;
 const forward:Record<string,string>={};for(const name of ['x-forwarded-for','x-real-ip',...(process.env.CLIENT_IP_HEADER?[process.env.CLIENT_IP_HEADER]:[])]){const value=incoming.get(name);if(value)forward[name]=value;}
 if(preview){const jar=await cookies();forward.cookie=jar.getAll().filter(c=>['psf_session','__Secure-psf_session','__Host-psf_session'].includes(c.name)).map(c=>c.name+'='+c.value).join('; ');}
 const response=await fetch((process.env.API_URL||'http://localhost:4000').replace(/\/$/,'')+'/v1/'+(preview?'cms/preview?token='+encodeURIComponent(preview):'pages/'+encodeURIComponent(key)),{headers:forward,cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(response.status===404&&!preview)notFound();
 if(!response.ok)throw Error(preview?'This preview is no longer available. Open a new preview from the CMS.':'This page is temporarily unavailable. Please try again.');return withoutLongDashes(await response.json());
});
export async function pageMetadata(key:string):Promise<Metadata>{
 const {content,preview,version}=await sitePage(key),template=pageTemplate(key)!,brand=await publicationBrand();
 const title=content.seo.title,description=content.seo.description.slice(0,160),image={url:siteUrl('/share/page/'+encodeURIComponent(key)+'?v='+version),alt:title+' | '+brand.name,width:1200,height:630,type:'image/jpeg'};
 const homeTitle=key==='home'&&/^home$/i.test(title.trim())?brand.name+' | '+brand.tagline:null;
 return publicPageMetadata(template.path||'/',{title:homeTitle?{absolute:homeTitle}:title,description,...(preview?{robots:{index:false,follow:false}}:{}),openGraph:{type:'website',title:homeTitle||title,description,siteName:brand.name,images:[image]},twitter:{card:'summary_large_image',title:homeTitle||title,description,images:[image]}});
}
export async function currentPolicy(slug:string):Promise<Policy>{
 const baseline=getPolicy(slug);if(!baseline)throw Error('Unknown policy');
 const [snapshot,config]=await Promise.all([sitePage(slug),publicPlatformConfig(await headers()).catch(()=>null)]),f=snapshot.content.fields,research=config?.modules.research.enabled===true;
 const sections=publicPolicySections((f.sections as {id:string;title:string;body:string}[]).map(s=>({...s,body:richTextToBlocks(s.body)})),research);
 return{...baseline,title:f.title as string,kicker:f.kicker as string,summary:publicPolicyText(f.summary as string,research)||(f.summary as string),inShort:(f.inShort as {text:string}[]).map(v=>publicPolicyText(v.text,research)).filter(Boolean),sections,updated:snapshot.publishedAt?new Date(Date.parse(snapshot.publishedAt)+5*3600000).toISOString().slice(0,10):baseline.updated};
}

/** Only failure screens may use embedded emergency copy when their content service is unavailable. */
export async function statePage(key:'not-found'|'gone'|'server-error'|'verification'|'maintenance'):Promise<PageSnapshot>{try{return await sitePage(key);}catch(error){if((await headers()).get('x-psf-cms-page')===key)throw error;return{key,version:0,content:copyDocument(key),publishedAt:null,preview:false,media:{}};}}

export function pageImage(page:PageSnapshot,key:string){const value=page.content.fields[key] as import('@psf/site-content').ImageValue|null;return value&&page.media[pageImageKey(value)]?{...page.media[pageImageKey(value)],alt:value.alt}:null;}

/** Keep sign-in and failure screens usable when the content service is unavailable. */
export const publicationBrand=cache(async()=>{const [page,config]=await Promise.all([sitePage('branding').catch(()=>null),publicPlatformConfig(await headers()).catch(()=>null)]);return{name:config?.general.siteName||'Pakistan Strategic Forum',tagline:config?.general.tagline||site.descriptor,logo:page&&pageImage(page,'logoLight')?.url||'/brand/psf-emblem-300.png'};});
