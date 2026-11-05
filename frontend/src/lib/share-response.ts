import type {ShareCardKind} from '@psf/contracts';
import {api,ApiRequestError} from './api';
import {renderOg} from './og';
import {publicationBrand,sitePage,pageImage} from './page-content';
import {pageTemplate,pageImageKey} from '@psf/site-content';
export async function publicationShareResponse(kind:ShareCardKind,slug:string){
 try{
  const [card,brand]=await Promise.all([api.share(kind,slug),publicationBrand()]);
  const image=await renderOg({kind,title:card.title,kicker:card.kicker,meta:card.meta,imageUrl:card.image?.url,overrideUrl:card.override?.url,badge:card.badge,revision:card.revision,brandName:brand.name,logoUrl:brand.logo});
  // Rendering may take seconds. Removal, privacy change or approved edits during that interval win.
  const current=await api.share(kind,slug);
  if(current.revision!==card.revision)return new Response('The share preview changed. Please try again.',{status:409,headers:{'Cache-Control':'no-store'}});
  return image;
 }catch(e){return new Response(e instanceof ApiRequestError&&[404,410].includes(e.status)?'Preview unavailable.':'Share preview is temporarily unavailable.',{status:e instanceof ApiRequestError&&[404,410].includes(e.status)?e.status:503,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex','Retry-After':'5'}});}
}

export async function pageShareResponse(key:string){
 const template=pageTemplate(key);if(!template?.path)return new Response('Preview unavailable.',{status:404,headers:{'Cache-Control':'no-store'}});
 try{
  const [page,branding,brand]=await Promise.all([sitePage(key),sitePage('branding'),publicationBrand()]);
  if(page.preview||branding.preview)return new Response('Preview unavailable.',{status:404,headers:{'Cache-Control':'private, no-store'}});
  const chosen=page.content.seo.shareImage,asset=chosen?page.media[pageImageKey(chosen)]:null;
  return renderOg({kind:'page',title:page.content.seo.title||template.name,kicker:template.policy?'PSF POLICIES':'PAKISTAN STRATEGIC FORUM',meta:page.content.seo.description,brandName:brand.name,logoUrl:brand.logo,overrideUrl:asset?.url||pageImage(branding,'defaultShare')?.url,revision:`${page.version}:${branding.version}`});
 }catch{return new Response('Share preview is temporarily unavailable.',{status:503,headers:{'Cache-Control':'no-store','Retry-After':'5'}});}
}
