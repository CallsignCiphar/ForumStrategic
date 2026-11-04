import 'server-only';
import {cache} from 'react';import {sitePage,pageImage} from './page-content';
import {pageImageKey,type ImageValue,type PageSnapshot} from '@psf/site-content';
export const sectionImages=cache(()=>sitePage('section-images').catch(()=>null));
export async function sectionImage(key:string){const page=await sectionImages();const image=page?pageImage(page,key):null;return image&&image.width&&image.height?{...image,width:image.width,height:image.height}:null;}
export async function publishedCollaborators(){const page=await sitePage('collaborators').catch(()=>null);if(!page)return null;const items=(page.content.fields.items as {name:string;href:string;logo:ImageValue|null;visible:boolean}[]).filter(item=>item.visible&&item.logo&&page.media[pageImageKey(item.logo)]).map(item=>({...item,asset:page.media[pageImageKey(item.logo!)]}));return{title:String(page.content.fields.title),items};}
export async function customPageSnapshot(slug:string):Promise<PageSnapshot>{
 const {headers}=await import('next/headers'),incoming=await headers(),preview=incoming.get('x-psf-cms-page');if(preview)return sitePage(preview);
 const response=await fetch((process.env.API_URL||'http://localhost:4000').replace(/\/$/,'')+'/v1/pages/custom/'+encodeURIComponent(slug),{cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(response.status===404){const {notFound}=await import('next/navigation');notFound();}if(!response.ok)throw Error('This page is temporarily unavailable. Please try again.');return response.json();
}
