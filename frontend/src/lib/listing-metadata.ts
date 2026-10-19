import type {Metadata} from 'next';
import type {BrowseParams} from './browse-params';
import {siteUrl} from './site';
const FILTERS=new Set(['q','tag','kind','type','format','topic','subtopic','category','range','year','from','to','country','institution','author','sort','family','region','breaking','types','playlist']);
/** Filter views canonicalize to their base; unfiltered pagination retains its own address. */
export function listingMetadata(path:string,params:BrowseParams,base:Metadata={},locked:Record<string,string>={}):Metadata{
 const filters=Object.entries(params).filter(([k,v])=>FILTERS.has(k)&&!(k in locked)&&!!v&&v!=='all'&&v!=='false'&&!(k==='sort'&&['newest','date'].includes(String(v)))),raw=typeof params.page==='string'?params.page:'1',valid=/^[1-9]\d{0,4}$/.test(raw),page=valid?Number(raw):1,canonical=siteUrl(path+(!filters.length&&page>1?'?page='+page:''));
 const invalid=!valid||Object.values(params).some(v=>Array.isArray(v));
 return {...base,alternates:{...base.alternates,canonical},...base.openGraph?{openGraph:{...base.openGraph,url:canonical}}:{},...(filters.length>1||invalid?{robots:{index:false,follow:true}}:{})};
}
