import "server-only";
import {api,ApiRequestError} from "./api";
import type {PublicBrowseFeed} from "@psf/contracts";
import {browseValues,type BrowseParams} from "./browse-params";
export {browseHref,hasBrowseFilters,type BrowseParams} from "./browse-params";
export async function loadBrowse(params:BrowseParams,locked:Record<string,string>={}){const values=browseValues(params,locked);try{return {data:await api.browse({...values,pageSize:12}),values,error:'',errorField:''};}catch(e){if(!(e instanceof ApiRequestError)||e.status!==400)throw e;const fallback=await api.browse({...locked,pageSize:12});return {data:{...fallback,items:[],total:0,page:1,pageCount:1} as PublicBrowseFeed,values,error:e.message,errorField:e.field||''};}}
