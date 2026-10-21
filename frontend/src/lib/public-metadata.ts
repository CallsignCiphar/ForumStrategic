import type {Metadata} from 'next';
import {site,siteUrl} from './site';

export function metadataTitle(title:Metadata['title']):string|undefined {
 return typeof title==='string'?title:title&&'absolute' in title?title.absolute:title&&'default' in title?title.default:undefined;
}

/** Next replaces nested social metadata rather than merging it with the parent layout. */
export function publicPageMetadata(path:string,base:Metadata):Metadata {
 const canonical=siteUrl(path),title=metadataTitle(base.title)||site.name,description=base.description||site.description;
 const fallbackImage={url:siteUrl('/opengraph-image'),width:1200,height:630,alt:site.name};
 return {...base,description,alternates:{...base.alternates,canonical},
  openGraph:{type:'website',siteName:site.name,locale:site.locale,images:[fallbackImage],...base.openGraph,title:base.openGraph?.title||title,description:base.openGraph?.description||description,url:canonical},
  twitter:{card:'summary_large_image',images:base.openGraph?.images||[fallbackImage],...base.twitter,title:base.twitter?.title||title,description:base.twitter?.description||description},
 };
}
