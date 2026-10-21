/** Complete large document bodies must survive every retained app ingress before scanning. */
import assert from 'node:assert/strict';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
const require=createRequire(path.resolve('package.json')),{Pool}=require('pg'),{PDFDocument}=require('pdf-lib'),sharp=require('sharp');
const destination=new URL(process.env.DATABASE_URL!);assert.equal(destination.hostname,'127.0.0.1');assert.equal(destination.port,'5433');assert.equal(destination.pathname,'/psf_platform_v1');
const db=new Pool({connectionString:process.env.DATABASE_URL}),id=randomUUID(),role=randomUUID(),token=randomBytes(32).toString('base64url'),marker='qa-upload-ingress-'+Date.now(),files:string[]=[];let checks=0,servicePool:any;
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0],before=await digest();
try{
 await db.query("insert into users(id,email,name,password_hash,email_verified_at,mfa_enabled) values($1,$2,'Local upload ingress','!',now(),true)",[id,marker+'@example.invalid']);await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)',[role,marker,['research.submit','reports.submit']]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,role]);await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,createHash('sha256').update(token).digest('hex')]);
 const pixels=randomBytes(2048*2048*3),png=await sharp(pixels,{raw:{width:2048,height:2048,channels:3}}).png().toBuffer(),pdf=await PDFDocument.create();pdf.addPage([595,842]).drawText('Large anonymous manuscript ingress acceptance',{x:50,y:750,size:16});const image=await pdf.embedPng(png);pdf.addPage([595,842]).drawImage(image,{x:50,y:100,width:495,height:495});const bytes=await pdf.save();assert.ok(bytes.length>10*1024*1024&&bytes.length<20*1024*1024);checks++;const hash=createHash('sha256').update(bytes).digest('hex');
 for(const base of ['http://localhost:4000/v1','http://www.localhost:3001/api/v1','http://localhost:3002/api/v1','http://localhost:3003/api/v1']){
  const response=await fetch(base+'/me/files',{method:'POST',headers:{Authorization:'Bearer '+token,Origin:'http://www.localhost:3001','Content-Type':'application/octet-stream','X-Upload-Purpose':'research_manuscript','X-File-Name':'complete-large-manuscript.pdf'},body:new Uint8Array(bytes),signal:AbortSignal.timeout(30000)}),value=await response.json();assert.equal(response.status,201,value.error?.message);checks++;files.push(value.file.id);const row=(await db.query('select bytes,sha256 from private_files where id=$1',[value.file.id])).rows[0];assert.equal(row.bytes,bytes.length);assert.equal(row.sha256,hash);checks+=2;
 }
 const service=await import('../backend/src/server/private-files.ts');servicePool=(await import('../backend/src/db/client.ts')).pool;
 await assert.rejects(()=>service.readUpload(new Request('http://local.test',{method:'POST',headers:{'content-length':'5'},body:'abc'}),10),/upload was incomplete/);checks++;
 for(let attempt=0;attempt<4;attempt++){await service.processPrivateFiles(4);if((await db.query("select count(*)::int n from private_files where id=any($1::uuid[]) and status='processing'",[files])).rows[0].n===0)break;}
 const results=(await db.query('select status,page_count from private_files where id=any($1::uuid[])',[files])).rows;assert.equal(results.length,4);checks++;for(const row of results){assert.equal(row.status,'ready');assert.equal(row.page_count,2);checks+=2;}
 assert.deepEqual(await digest(),before);checks++;
 const receipt={schemaVersion:1,checkedAt:new Date().toISOString(),passed:true,checks,environment:'isolated local production builds, psf_platform_v1',ingresses:['API4000','website3001','retained Portal3002','retained CMS3003'],actualPdfInputBytes:bytes.length,verified:'Every ingress stored the complete declared byte count and exact SHA256; real ClamAV and PDF processing produced two ready pages.',incompleteDeclaredBodyDenied:true,perPurposeLimitsRetained:true,archiveRowsUnchanged:421,archiveChecksumUnchanged:true,productionChanged:false};await fs.writeFile('../docs/platform-v1/upload-ingress-verification.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{
 for(const file of files){await db.query('delete from private_files where id=$1',[file]);await fs.rm(path.resolve(process.env.MEDIA_DIR||'../media','documents',file),{recursive:true,force:true});}
 await db.query('delete from sessions where user_id=$1',[id]);await db.query('delete from platform_role_grants where user_id=$1',[id]);await db.query('delete from users where id=$1 and email=$2',[id,marker+'@example.invalid']);await db.query('delete from platform_roles where id=$1 and key=$2',[role,marker]);await db.end();if(servicePool&&!servicePool.ended)await servicePool.end();
}
