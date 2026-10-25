import {json,preflight,corsHeaders} from '@/lib/http';
import {clientIp,errorResponse} from '@/server/http';
import {signValue} from '@/server/crypto';
import {limit} from '@/server/rate-limit';
import {publicSearch} from '@/server/public-search';
import type {PublicSearchFeed} from '@psf/contracts';
export const dynamic='force-dynamic';
export function OPTIONS(req:Request){return preflight(req);}
export async function GET(req:Request){
 try{
  await limit('public-search:'+signValue('search-ip',clientIp(req)),60,60);
  const params=new URL(req.url).searchParams;
  if(!params.has('type')&&params.has('format'))params.set('type',params.get('format')!);
  const all=params.get('scope')==='all',overlay=params.get('mode')==='overlay';
  const result=await publicSearch(params,{includeNewsroom:all||overlay,overlay});
  if(overlay||all)return json(req,result,{maxAge:0});
  // Preserve the existing article response while older clients roll over.
  const data=result as PublicSearchFeed;
  return json(req,{...data,items:data.items.flatMap(item=>item.kind==='newsroom'?[]:[item.article])},{maxAge:0});
 }catch(error){const response=errorResponse(error);for(const [key,value] of Object.entries(corsHeaders(req)))response.headers.set(key,value);if(response.status===429)response.headers.set('Retry-After','60');return response;}
}
