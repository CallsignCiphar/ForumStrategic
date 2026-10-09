/** Disposable fixtures ONLY against the existing local development database/API. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {Client}=require('../backend/node_modules/pg');
const base='http://localhost:4000/v1';
const url=new URL(process.env.DATABASE_URL!);
assert.ok(['localhost','127.0.0.1'].includes(url.hostname)&&url.port==='5433'&&url.pathname==='/psf','Local database guard');
const db=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000});await db.connect();
let checks=0;const postIds:string[]=[];const mediaIds:string[]=[];const subIds:string[]=[];const cookies:string[]=[];
async function call(path:string, expected:number, cookie='',method='GET',body?:unknown,origin='http://localhost:3003'){
 const r=await fetch(base+path,{signal:AbortSignal.timeout(15000),method,headers:{Origin:origin,...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
 const data=await r.json();assert.equal(r.status,expected,`${method} ${path}: ${JSON.stringify(data).slice(0,150)}`);checks++;return{data,r};
}
async function login(key:string){const line=(await readFile('backend/dev-accounts.local.md','utf8')).split('\n').find(l=>l.startsWith(`| ${key} |`))!;const cells=line.split('|').map(s=>s.trim().replace(/^`|`$/g,''));const{r}=await call('/auth/login',200,'','POST',{email:cells[2],password:cells[3]});const cookie=r.headers.get('set-cookie')!.split(';')[0];cookies.push(cookie);return cookie;}
const marker='ui-release-'+Date.now();
try {
 await call('/cms/posts',401);await call('/cms/media',401);
 const admin=await login('super_admin');const reader=await login('reader');const contributor=await login('contributor');
 await call('/cms/posts',403,reader);await call('/cms/media',403,reader);
 await call('/cms/posts',403,admin,'POST',{title:'blocked'},'https://hostile.invalid');
 for(let i=0;i<55;i++){const r=await db.query("insert into posts(slug,source,title,topic) values($1,'studio',$2,'defence') returning id",[`${marker}-${i}`,`${marker} article ${i}`]);postIds.push(r.rows[0].id);}
 for(let i=0;i<49;i++){const r=await db.query("insert into media(storage_key,original_name,mime,bytes,width,height,sha256) values($1,$2,'image/png',1,1,1,'fixture') returning id",[`${marker}-${i}.png`,`${marker} image ${i}`]);mediaIds.push(r.rows[0].id);}
 for(const[k,size,total]of [['posts',50,55],['media',48,49]] as const){
  const a=(await call(`/cms/${k}?q=${marker}`,200,admin)).data;const b=(await call(`/cms/${k}?q=${marker}&page=2`,200,admin)).data;
  assert.equal(a.total,total);assert.equal(a[k].length,size);assert.equal(b[k].length,total-size);assert.equal(a.pageCount,2);assert.equal(new Set([...a[k],...b[k]].map((r:any)=>r.id)).size,total);
  const c=(await call(`/cms/${k}?q=${marker}&page=500`,200,admin)).data;assert.equal(c.page,2);
  const empty=(await call(`/cms/${k}?q=nonexistent-${marker}`,200,admin)).data;assert.equal(empty.total,0);assert.equal(empty.pageCount,1);checks+=7;
 }
 const created=(await call('/cms/posts',201,admin,'POST',{title:marker+' workflow',topic:'defence'})).data.post;postIds.push(created.id);
 await call(`/cms/posts/${created.id}/publish`,422,admin,'POST',{version:created.version});
 const saved=(await call(`/cms/posts/${created.id}`,200,admin,'PATCH',{version:created.version,summary:'A local regression fixture that verifies safe editing and publication.',doc:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'A local test sentence for publication verification. '.repeat(12)}]}]}})).data.post;
 await call(`/cms/posts/${created.id}`,409,admin,'PATCH',{version:created.version,title:'stale'});
 await call(`/cms/posts/${created.id}/publish`,409,admin,'POST',{version:created.version});
 const published=(await call(`/cms/posts/${created.id}/publish`,200,admin,'POST',{version:saved.version})).data.post;assert.equal(published.status,'published');
 await call(`/cms/posts/${created.id}/unpublish`,200,admin,'POST',{version:published.version});
 const draft={type:'Policy brief',title:marker+' submission',abstract:'word '.repeat(251),areaTopic:'defence',keywords:['security'],body:''};
 await call('/submissions',400,contributor,'POST',draft);
 draft.abstract='word '.repeat(250);const sub=(await call('/submissions',201,contributor,'POST',draft)).data.submission;subIds.push(sub.id);
 await call(`/submissions/${sub.id}/actions`,400,contributor,'POST',{action:'submit',declaration:true});
 await call(`/submissions/${sub.id}`,200,contributor,'PATCH',{abstract:'An abstract describing the local submission workflow and its retry safeguards.',body:'Local draft text. '.repeat(30),keywords:['security']});
 const remaining=(await call(`/submissions/${sub.id}`,200,contributor)).data;assert.equal(remaining.submission.id,sub.id);checks++;
 console.log(JSON.stringify({passed:true,checks,coverage:['anonymous and role denial','CSRF','filtered article/media paging and clamping','save/stale conflict/publish/unpublish','250-word abstract limit','failed submission preserves retryable draft']}));
} finally {
 for(const c of cookies)await call('/auth/logout',200,c,'POST',{}).catch(()=>{});
 if(subIds.length)await db.query('delete from submissions where id=any($1::uuid[])',[subIds]);
 if(postIds.length)await db.query('delete from posts where id=any($1::uuid[])',[postIds]);
 if(mediaIds.length)await db.query('delete from media where id=any($1::uuid[])',[mediaIds]);
 await db.end();
}
