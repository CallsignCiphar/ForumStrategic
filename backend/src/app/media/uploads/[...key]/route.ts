import {and,eq} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import fs from 'node:fs/promises';
import path from 'node:path';
import {MEDIA_DIR,mediaVersion} from '@/server/media';
/** The path is a stable alias. Versioned URLs identify retained bytes; every request still checks current public access. */
export async function GET(req:Request,ctx:{params:Promise<{key:string[]}>}){
 const missing=()=>new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}}),key=(await ctx.params).key.join('/'),query=new URL(req.url).searchParams,raw=query.get('v');
 if(!/^\d{4}\/\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp|gif|svg)$/.test(key)||raw!==null&&!/^[1-9][0-9]{0,8}$/.test(raw))return missing();
 try{const [m]=await db.select({id:schema.media.id}).from(schema.media).where(and(eq(schema.media.storageKey,key),eq(schema.media.isPublic,true)));if(!m)return missing();const version=await mediaVersion(m.id,raw?Number(raw):undefined);if(!version?.isPublic)return missing();
 const full=path.join(MEDIA_DIR,version.fileKey);if(!full.startsWith(MEDIA_DIR+path.sep))return missing();const bytes=await fs.readFile(full);
 return new Response(new Uint8Array(bytes),{headers:{'Content-Type':version.mime,...query.get('download')==='1'?{'Content-Disposition':'attachment; filename="psf-infographic.'+key.split('.').pop()+'"'}:{},'Content-Length':String(bytes.length),'Content-Security-Policy':"default-src 'none'; sandbox",'Cache-Control':'public, max-age=0, must-revalidate','ETag':'"'+version.sha256+'"','X-Content-Type-Options':'nosniff','Access-Control-Allow-Origin':'*','Referrer-Policy':'no-referrer'}});
 }catch{return missing();}
}
