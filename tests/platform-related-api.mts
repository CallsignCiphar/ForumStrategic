import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg');
const u=new URL(process.env.DATABASE_URL!);assert.equal(u.hostname,'127.0.0.1');assert.equal(u.port,'5433');assert.equal(u.pathname,'/psf_platform_v1');
const db=new Client({connectionString:process.env.DATABASE_OWNER_URL});await db.connect();const marker='related-'+Date.now(),posts:string[]=[],cats:string[]=[];let checks=0;
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0],before=await digest();
async function category(name:string,parent:string|null=null){const id=randomUUID();cats.push(id);await db.query('insert into taxonomy_categories(id,kind,name,slug,parent_id,active) values($1,$2,$3,$4,$5,true)',[id,parent?'subtopic':'topic',name,name,parent]);await db.query('insert into taxonomy_aliases(path,category_id) values($1,$2)',['/topics/'+(parent?marker+'/':'')+name,id]);return id;}
async function post(topic=marker,subtopic:string|null=null,status='published',at='2023-01-01T12:00:00Z'){const id=randomUUID(),slug=marker+'-'+posts.length;posts.push(id);const doc={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Local related-publication verification preserves the original archive.'}]}]},live={title:slug,summary:'Local related-coverage verification.',format:'Analysis',topic,subtopic,tags:[],byline:'Local QA',doc,featuredMediaId:null,seoTitle:null,seoDescription:null};await db.query("insert into posts(id,slug,source,status,title,summary,format,topic,subtopic,doc,live,published_at) values($1,$2,'studio',$3,$4,$5,'Analysis',$6,$7,$8,$9,$10)",[id,slug,status,slug,live.summary,topic,subtopic,doc,live,at]);return {id,slug};}
async function link(p:{slug:string},kind='article',confirmed=true){await db.query('insert into content_locations(content_kind,content_slug,location_id,confirmed) values($1,$2,\'country-pk\',$3)',[kind,p.slug,confirmed]);}
async function get(slug:string,status=200){const r=await fetch('http://localhost:4000/v1/articles/'+slug+'/related'),d=await r.json();assert.equal(r.status,status);checks++;return d;}
try{
 const topic=await category(marker);await category(marker+'-sub',topic);
 const source=await post(marker,marker+'-sub'),sameSub=await post(marker,marker+'-sub','published','2020-01-01T00:00:00Z'),sameTopic=await post(marker,null,'published','2024-01-01T00:00:00Z'),sameCountry=await post('geopolitics',null,'published','2026-01-01T00:00:00Z');
 await post(marker,marker+'-sub','draft');await post(marker,marker+'-sub','published','2099-01-01T00:00:00Z');
 await link(source);await link(sameCountry);
 let feed=await get(source.slug);assert.deepEqual(feed.items.map((i:any)=>i.slug),[sameSub.slug,sameTopic.slug,sameCountry.slug]);checks++;
 await db.query('update content_locations set confirmed=false where content_slug=$1',[sameCountry.slug]);feed=await get(source.slug);assert.deepEqual(feed.items.map((i:any)=>i.slug),[sameSub.slug,sameTopic.slug]);checks++;
 await db.query("update content_locations set confirmed=true,content_kind='report' where content_slug=$1",[sameCountry.slug]);assert.equal((await get(source.slug)).items.length,2);checks++;
 await db.query("update content_locations set content_kind='article' where content_slug=$1",[sameCountry.slug]);await db.query('update posts set retraction=$2 where id=$1',[sameSub.id,{at:new Date().toISOString(),text:'Local exclusion test'}]);assert.deepEqual((await get(source.slug)).items.map((i:any)=>i.slug),[sameTopic.slug,sameCountry.slug]);checks++;
 await db.query("update posts set status='draft' where id=$1",[sameTopic.id]);assert.deepEqual((await get(source.slug)).items.map((i:any)=>i.slug),[sameCountry.slug]);checks++;
 await db.query("update posts set status='draft' where id=$1",[source.id]);await get(source.slug,404);await get(marker+'-unknown',404);
 assert.deepEqual(await digest(),before);checks++;const receipt={passed:checks,archiveRows:before.n,archiveChecksumUnchanged:true,productionChanged:false,scope:'Subtopic precedes topic and country regardless of dates; confirmed exact-family geography; hidden/future/retracted/source URL exclusions.'};await fs.writeFile('../docs/platform-v1/reader-related-api-verification.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{await db.query('delete from content_locations where content_slug like $1',[marker+'%']);await db.query('delete from posts where id=any($1::uuid[])',[posts]);await db.query('delete from taxonomy_aliases where category_id=any($1::uuid[])',[cats]);for(const id of cats.reverse())await db.query('delete from taxonomy_categories where id=$1',[id]);assert.deepEqual(await digest(),before);await db.end();}
