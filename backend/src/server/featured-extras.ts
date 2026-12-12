import {and,inArray} from 'drizzle-orm';
import type {ArticleSummary,Image} from '@psf/contracts';
import {db,schema} from '@/db/client';
import {galleryVisible,publicGalleryPhotos} from './gallery-domain';
import {factCheckCardsById} from './fact-checks';

/** Photographs and fact checks that can share Top stories with articles and reports. */
export type ExtraKind='gallery'|'fact_check';
export type ExtraRef={kind:ExtraKind;id:string};
export type Extra={kind:ExtraKind;id:string;slug:string;title:string;summary:string;href:string;publishedAt:string;image:Image|null;label:string;topic:{slug:string;name:string};byline:string};
export const extraKey=(kind:string,id:string)=>kind+':'+id;

/** Only items that are public right now are returned. */
export async function loadExtras(refs:ExtraRef[]):Promise<Map<string,Extra>>{
 const out=new Map<string,Extra>();
 const photoIds=[...new Set(refs.filter(r=>r.kind==='gallery').map(r=>r.id))],factIds=[...new Set(refs.filter(r=>r.kind==='fact_check').map(r=>r.id))];
 if(photoIds.length){
  const g=schema.galleryPhotos,rows=await db.select().from(g).where(and(galleryVisible(),inArray(g.id,photoIds))),cards=await publicGalleryPhotos(rows);
  rows.forEach(row=>{const card=cards.find(c=>c.slug===row.slug);if(!card)return;
   const url=card.images.thumb1200||card.images.display;
   out.set(extraKey('gallery',row.id),{kind:'gallery',id:row.id,slug:'photo:'+card.slug,title:card.title,summary:card.caption,href:'/gallery/'+card.slug,publishedAt:card.publishedAt,image:{url,width:card.width,height:card.height,alt:card.alt},label:'Photograph',topic:{slug:'gallery',name:card.category.name},byline:card.photographer.name});});
 }
 if(factIds.length){
  const cards=await factCheckCardsById(factIds);
  for(const [id,card] of cards){const picture=card.truthImage||card.mythImage;
   out.set(extraKey('fact_check',id),{kind:'fact_check',id,slug:'fact-check:'+card.slug,title:card.title,summary:card.summary,href:'/fact-check/'+card.slug,publishedAt:card.publishedAt,image:picture?{url:picture.url,width:picture.width,height:picture.height,alt:picture.alt}:null,label:'Fact check',topic:card.topic||{slug:'fact-check',name:'Fact check'},byline:card.byline});}
 }
 return out;
}

/** The shape every Home card already understands, with its own link. */
export function extraSummary(e:Extra):ArticleSummary{
 return {href:e.href,itemKind:e.kind,slug:e.slug,title:e.title,summary:e.summary,format:e.label,publicationLabel:e.label,topic:e.topic,tags:[],author:{slug:'psf-desk',name:e.byline,kind:'desk'},
  publishedAt:e.publishedAt,modifiedAt:e.publishedAt,readingMinutes:0,wordCount:0,image:e.image,status:'full',provenance:{legacyUrl:'',archiveUrl:'',source:'psf'}} as ArticleSummary;
}
