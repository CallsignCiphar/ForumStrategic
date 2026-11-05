import {cache} from 'react';
import type {Metadata} from 'next';
import type {ShareCardKind} from '@psf/contracts';
import {api} from './api';
import {siteUrl} from './site';
import {publicationBrand} from './page-content';
export const shareCard=cache((kind:ShareCardKind,slug:string)=>api.share(kind,slug));
export async function shareMetadata(kind:ShareCardKind,slug:string):Promise<Metadata>{
 const [card,brand,channels]=await Promise.all([shareCard(kind,slug),publicationBrand(),api.social().catch(()=>({channels:[]}))]);
 const x=channels.channels.find(c=>c.platform==='x');let handle:string|undefined;
 if(x){try{const name=new URL(x.url).pathname.split('/').filter(Boolean)[0];if(/^[a-zA-Z0-9_]{1,15}$/.test(name))handle='@'+name;}catch{}}
 const image={url:siteUrl('/share/'+kind+'/'+encodeURIComponent(card.slug)+'?v='+card.revision),width:1200,height:630,type:'image/jpeg',alt:card.title+' — '+brand.name};
 return {title:card.title,description:card.description,alternates:{canonical:card.canonicalPath},
  openGraph:{type:kind==='author'||kind==='photographer'?'website':'article',url:siteUrl(card.canonicalPath),siteName:brand.name,title:card.title,description:card.description,images:[image],...!['author','photographer'].includes(kind)?{publishedTime:card.publishedAt,modifiedTime:card.modifiedAt,authors:card.authors,section:card.section}:{}},
  twitter:{card:'summary_large_image',title:card.title,description:card.description,images:[image],...handle?{site:handle}:{}},
 };
}
