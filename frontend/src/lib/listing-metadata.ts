import type {Metadata} from 'next';
import type {BrowseParams} from './browse-params';
import {publicPageMetadata,metadataTitle} from './public-metadata';
const FILTERS=new Set(['q','tag','kind','type','format','topic','subtopic','category','range','year','from','to','country','institution','author','sort','family','region','breaking','types','playlist']);
function listingState(params:BrowseParams,locked:Record<string,string>){
 const filters=Object.entries(params).filter(([key,value])=>FILTERS.has(key)&&!(key in locked)&&!!value&&value!=='all'&&value!=='false'&&!(key==='sort'&&['newest','date'].includes(String(value))));
 const raw=typeof params.page==='string'?params.page:'1',valid=/^[1-9]\d{0,4}$/.test(raw);
 return {filters,page:valid?Number(raw):1,invalid:!valid||Object.values(params).some(value=>Array.isArray(value))};
}
/** Filter views canonicalize to their base; unfiltered pagination retains its own address. */
export function listingCanonicalPath(path:string,params:BrowseParams,locked:Record<string,string>={}):string {
 const {filters,page}=listingState(params,locked);
 return path+(!filters.length&&page>1?'?page='+page:'');
}
export function listingMetadata(path:string,params:BrowseParams,base:Metadata={},locked:Record<string,string>={}):Metadata {
 const {filters,page,invalid}=listingState(params,locked),baseTitle=metadataTitle(base.title);
 let title=base.title;
 if(baseTitle&&page>1&&!/ \| page \d+$/.test(baseTitle)){const label=baseTitle+' | page '+page;title=typeof title==='string'?label:title&&'absolute' in title?{...title,absolute:label}:title&&'default' in title?{...title,default:label}:title;}
 const label=metadataTitle(title),metadata=publicPageMetadata(listingCanonicalPath(path,params,locked),{...base,...title?{title}:{},
  ...base.openGraph?{openGraph:{...base.openGraph,...label?{title:label}:{},...base.description?{description:base.description}:{}}}:{},
  ...base.twitter?{twitter:{...base.twitter,...label?{title:label}:{},...base.description?{description:base.description}:{}}}:{},
 });
 return {...metadata,...(filters.length>1||invalid?{robots:{index:false,follow:true}}:{})};
}
