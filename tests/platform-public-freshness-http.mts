/** Regression for cached public listings after an editorial record is hidden or removed. */
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg');
const database=new URL(process.env.DATABASE_URL!);
assert.ok(['localhost','127.0.0.1'].includes(database.hostname)&&database.port==='5433'&&database.pathname==='/psf_platform_v1');
const web=process.env.QA_WEB_BASE||'http://www.localhost:3011',webUrl=new URL(web);
assert.ok(['www.localhost','localhost','127.0.0.1'].includes(webUrl.hostname)&&['3001','3011'].includes(webUrl.port));
const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();
const id=randomUUID(),marker='qa-freshness-'+Date.now(),author='Local Freshness QA',authorSlug='local-freshness-qa';let checks=0;
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
const before=await digest();
const apiPaths=['/v1/articles?author='+authorSlug,'/v1/articles?author=local-coauthor-qa','/v1/browse?q='+marker,'/v1/home','/v1/featured?slots=topic_featured:defence'];
const webPaths=['/?freshness='+marker,'/latest?q='+marker,'/topics/defence?q='+marker];
async function read(url:string){const r=await fetch(url,{signal:AbortSignal.timeout(60000)});assert.equal(r.status,200,url);checks++;return {response:r,text:await r.text()};}
async function visibility(visible:boolean){
 for(const path of apiPaths){const r=await read('http://localhost:4000'+path);assert.equal(r.text.includes(marker),visible,path);assert.equal(r.response.headers.get('cache-control'),'no-store');checks+=2;}
 for(const path of webPaths){const r=await read(web+path);assert.equal(r.text.includes('href="/articles/'+marker+'"'),visible,path);assert.match(r.response.headers.get('x-robots-tag')||'',/noindex/);checks+=2;}
 const profile=await fetch(web+'/authors/local-coauthor-qa',{signal:AbortSignal.timeout(60000)}),profileHtml=await profile.text();assert.ok([200,404].includes(profile.status));assert.equal(/<h1[^>]*>Local Coauthor QA/.test(profileHtml),visible);assert.equal(profileHtml.includes('href="/articles/'+marker+'"'),visible);checks+=3;
}
async function publicationGate(state:string,status:number) {
 const result=await read('http://localhost:4000/v1/articles/'+marker+'/availability');
 assert.equal(JSON.parse(result.text).state,state);assert.equal(result.response.headers.get('cache-control'),'no-store');checks+=2;
 const response=await fetch(web+'/articles/'+marker,{signal:AbortSignal.timeout(60000)}),html=await response.text();
 assert.equal(response.status,status);assert.match(response.headers.get('x-robots-tag')||'',/noindex/);checks+=2;
 if(status!==200){assert.ok(!html.includes('Temporary local publication used to verify immediate removal'));checks++;}
}
async function waitForPublication(){const r=await fetch('http://localhost:4000/v1/browse?q='+marker),d=await r.json();assert.equal(r.status,200);assert.ok(d.items?.some((x:any)=>x.article?.slug===marker),'A commit by another process must be visible immediately');checks+=2;}
try{
 await publicationGate('unknown',404);
 const doc={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Temporary local publication used to verify immediate removal from public pages.'}]}]},title=marker+' local test article',summary='A temporary local test of public listing freshness. Removed automatically after verification.';
 const publication={kind:'article',version:1,type:'Analysis',authors:[{name:author,profileSlug:authorSlug},{name:'Local Coauthor QA',profileSlug:'local-coauthor-qa'}],takeaways:[],references:[],files:[],receivedAt:null,acceptedAt:null,reviewerCount:0};
 const live={publication,title,summary,format:'Analysis',topic:'defence',subtopic:'air',tags:[marker],byline:author,doc,featuredMediaId:null,seoTitle:null,seoDescription:null};
 await db.query("insert into posts(id,slug,source,status,title,summary,format,topic,subtopic,tags,byline,doc,live,published_at) values($1,$2,'studio','published',$3,$4,'Analysis','defence','air',$5,$6,$7,$8,now())",[id,marker,title,summary,[marker],author,doc,live]);
 await waitForPublication();await visibility(true);await publicationGate('available',200);
 const warmed=await read('http://localhost:4000/v1/articles/'+marker);assert.equal(JSON.parse(warmed.text).title,title);checks++;
 // This writer is a separate process from the API. No local bustLive or webhook runs.
 await db.query("update posts set live=jsonb_set(live,'{title}',to_jsonb($2::text)) where id=$1",[id,title+' — revised']);
 const changed=await read('http://localhost:4000/v1/articles/'+marker);assert.equal(JSON.parse(changed.text).title,title+' — revised');checks++;
 await db.query("update posts set live=jsonb_set(live,'{title}',to_jsonb($2::text)) where id=$1",[id,title]);

 await db.query("update posts set published_at='2099-01-01T00:00:00Z' where id=$1",[id]);await visibility(false);await publicationGate('hidden',404);
 await db.query("update posts set published_at=created_at where id=$1",[id]);await visibility(true);
 // Deliberately bypass the invalidation webhook: stale caches must still not disclose this record.
 await db.query("update posts set status='draft' where id=$1",[id]);await visibility(false);await publicationGate('gone',410);
 const hidden=await fetch(web+'/articles/'+marker,{signal:AbortSignal.timeout(60000)});assert.ok([404,410].includes(hidden.status));checks++;
 await db.query("update posts set status='published' where id=$1",[id]);await waitForPublication();await visibility(true);await publicationGate('available',200);
 await db.query('delete from posts where id=$1',[id]);await visibility(false);await publicationGate('unknown',404);
 assert.deepEqual(await digest(),before);checks++;
 const receipt={passed:true,checks,checkedAt:new Date().toISOString(),mode:process.env.QA_WEB_MODE||'local website (mode not declared)',archiveRowsUnchanged:before.n,archiveChecksumUnchanged:true,coverage:['cross-process insertion and published title updates without TTL waits', 'warmed homepage and filtered topic/latest listings','immediate unpublication without revalidation webhook','deleted studio row cannot survive cached manuscript','future publication is excluded even with a cached manuscript','coauthor directory shows the correct identity and publication','API feeds send no-store','hidden article denied and noindex retained','unknown URLs return HTTP404 before streaming','future-dated article detail cannot pass the publication gate'],productionChanged:false};
 await writeFile('/tmp/psf-public-freshness-results.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{await db.query('delete from posts where id=$1',[id]);await db.end();}
