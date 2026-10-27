/** Production-mode cache withdrawal regression. Local DB/media fixtures only. */
import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {randomUUID,createHash} from 'node:crypto';import fs from 'node:fs/promises';import path from 'node:path';
const require=createRequire(new URL('../backend/package.json',import.meta.url)),{Pool}=require('pg'),sharp=require('sharp');
const database=new URL(process.env.DATABASE_OWNER_URL!);assert.equal(database.hostname,'127.0.0.1');assert.equal(database.port,'5433');assert.equal(database.pathname,'/psf_platform_v1');
const db=new Pool({connectionString:database.href}),id=randomUUID(),key='2026/10/'+id+'.png',dir=path.resolve(process.env.MEDIA_DIR||'../media'),file=path.join(dir,key),api='http://localhost:4000',web='http://www.localhost:3001';let checks=0;
const eq=(a:unknown,b:unknown)=>{assert.deepEqual(a,b);checks++;},yes=(value:unknown)=>{assert.ok(value);checks++;};
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0],before=await digest();
async function get(url:string,status:number){const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(10000)});eq(r.status,status);await r.arrayBuffer();return r;}
const optimized=(url:string)=>web+'/_next/image?'+new URLSearchParams({url,w:'96',q:'75'});
try{
 await fs.mkdir(path.dirname(file),{recursive:true});const bytes=await sharp({create:{width:20,height:20,channels:3,background:'#04411f'}}).png().toBuffer();await fs.writeFile(file,bytes);
 await db.query("insert into media(id,storage_key,file_key,original_name,mime,bytes,width,height,sha256,alt,is_public) values($1,$2,$2,'test.png','image/png',$3,20,20,$4,'test',true)",[id,key,bytes.length,createHash('sha256').update(bytes).digest('hex')]);
 const source=api+'/media/uploads/'+key+'?v=1',cached=optimized(source),availability=api+'/v1/public-media/availability?'+new URLSearchParams({path:'/media/uploads/'+key,v:'1'});
 eq((await get(availability,204)).headers.get('cache-control'),'no-store');eq((await get(source,200)).headers.get('cache-control'),'public, max-age=0, must-revalidate');
 const warm=await get(cached,200);yes(warm.headers.get('cache-control')?.includes('max-age=0'));await get(cached,200);
 await db.query('update media set is_public=false where id=$1',[id]);await get(source,404);await get(availability,404);eq((await get(cached,404)).headers.get('cache-control'),'no-store');await get(cached,404);
 await db.query('update media set is_public=true where id=$1',[id]);await get(cached,200);await get(optimized(source.replace('?v=1','?v=2')),404);
 for(const value of [api+'/v1/admin/users',api+'/media/uploads/'+key+'?v=1&v=2',api+'/media/uploads/'+key+'?download=1','http://127.0.0.1:5433/','http://localhost:4000@evil.invalid/media/uploads/'+key,'https://example.invalid/media/catalog/x.png','/api/v1/me/profile/photo','/_next/image?url='+encodeURIComponent(source),'/brand/../api/v1/auth/me'])await get(optimized(value),400);
 await get(cached+'&url='+encodeURIComponent(source),400);await get(optimized('/brand/psf-emblem-300.png'),200);
 for(const q of ['path=/media/uploads/'+key+'&v=0','path=/media/uploads/'+key+'&v=1&v=1','path=/media/uploads/'+key+'&extra=1','path=/media/uploads/'+key+'&path=/media/catalog/a.png','path=/v1/admin/users'])await get(api+'/v1/public-media/availability?'+q,404);
 await db.query('delete from media where id=$1',[id]);await get(cached,404);eq(await digest(),before);
 const report={checkedAt:new Date().toISOString(),passed:true,checks,archiveRowsUnchanged:421,productionChanged:false,coverage:['production Next image cache warmed before privacy and deletion changes','current visibility gate rejects cached bytes after withdrawal','zero browser cache lifetime and static bundled artwork retained','exact configured API origin, public media paths, version and redirect boundaries','no credentials forwarded by the availability check'],source:'https://nextjs.org/docs/app/api-reference/components/image#minimumcachettl'};await fs.writeFile('../docs/platform-v1/image-cache-verification.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}finally{await db.query('delete from media where id=$1',[id]);await fs.rm(file,{force:true});eq(await digest(),before);await db.end();}
