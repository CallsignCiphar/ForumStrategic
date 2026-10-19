import {api} from '@/server/route';
import {publicImageAvailable} from '@/server/public-image';
export const GET=api(async req=>{
 const query=new URL(req.url).searchParams,path=query.get('path'),version=query.get('v');
 const valid=query.getAll('path').length===1&&query.getAll('v').length<=1&&[...query.keys()].every(key=>key==='path'||key==='v')&&path&&path.length<=500&&(version===null||/^[1-9][0-9]{0,8}$/.test(version));
 const available=valid&&await publicImageAvailable(path,version?Number(version):undefined);
 return new Response(null,{status:available?204:404,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
});
