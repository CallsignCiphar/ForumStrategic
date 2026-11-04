/** Read-only contract from the real public policy API to optimized HTML, anchors and reachable policy navigation. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {richTextToBlocks} from '../packages/site-content/src/index.ts';
import {POLICIES} from '../packages/site-content/src/policies.ts';
import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
assertIsolatedPlatformTarget(process.env.DATABASE_URL);assert.equal(new URL(process.env.DATABASE_URL!).port,'15433');assert.equal(process.env.ALLOW_INDEXING,'false');assert.equal(process.env.QA_WEB_MODE,'production');assert.equal(process.env.QA_WEB_BASE,'http://www.localhost:3001');assert.ok(!process.env.RESEND_API_KEY);
const require=createRequire(new URL('../backend/package.json',import.meta.url)),{Client}=require('pg'),db=new Client({connectionString:process.env.DATABASE_OWNER_URL});await db.connect();
const output=new URL('../docs/platform-november-2026/POLICY-READER-HTTP-VERIFICATION.json',import.meta.url);await fs.writeFile(output,JSON.stringify({observedAt:new Date().toISOString(),passed:false,reason:'Current policy-reader verification not completed'})+'\n');
let checks=0,passed=false;const observations:any[]=[],destinations=new Set<string>(),documents=new Map<string,string>();
const eq=(a:unknown,b:unknown)=>{assert.deepEqual(a,b);checks++;},yes=(v:unknown,m:string)=>{assert.ok(v,m);checks++;};
const decode=(v:string)=>v.replace(/&#x([0-9a-f]+);|&#(\d+);|&(amp|quot|apos|lt|gt|nbsp);/gi,(_a,h,d,n)=>h?String.fromCodePoint(parseInt(h,16)):d?String.fromCodePoint(Number(d)):({amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' '}[n.toLowerCase()]!));
const normalized=(v:string)=>decode(v.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<[^>]*>/g,'')).replace(/\s+/g,' ').trim();
const inline=(v:string)=>v.replace(/\*\*([^*]+)\*\*/g,'$1').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/\s+/g,' ').trim();
const escape=(v:string)=>v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
async function fingerprints(){return(await db.query("select (select count(*)::int from posts where source='archive') archive,(select md5(coalesce(string_agg(row_to_json(p)::text,'' order by id),'')) from posts p) posts,(select md5(coalesce(string_agg(row_to_json(c)::text,'' order by id),'')) from id_cards c) cards,(select md5(coalesce(string_agg(row_to_json(p)::text,'' order by key),'')) from site_pages p) pages,(select md5(coalesce(string_agg(row_to_json(v)::text,'' order by id),'')) from site_page_revisions v) revisions,(select md5(row_to_json(s)::text) from platform_settings s where key='modules') modules")).rows[0];}
async function read(path:string,method='GET'){const response=await fetch(process.env.QA_WEB_BASE+path,{method,redirect:'manual',signal:AbortSignal.timeout(15000)});return{response,body:await response.text()};}
const before=await fingerprints();
try{
 eq(before.archive,421);const configResponse=await fetch('http://127.0.0.1:4000/v1/platform/config');eq(configResponse.status,200);const config=await configResponse.json();
 for(const baseline of POLICIES){
  const path=baseline.slug==='corrections'?'/corrections-policy':'/'+baseline.slug,api=await fetch('http://127.0.0.1:4000/v1/pages/'+baseline.slug);eq(api.status,200);const snapshot=await api.json(),fields=snapshot.content.fields;eq(snapshot.preview,false);
  const {response,body}=await read(path);eq(response.status,200);yes(response.headers.get('x-robots-tag')?.includes('noindex'),'Indexing stays disabled: '+path);eq(response.headers.get('set-cookie'),null);
  eq((body.match(/<main\b/g)||[]).length,1);eq((body.match(/<h1\b/g)||[]).length,1);documents.set(path,body);const main=body.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];yes(main,'One real reader landmark');const text=normalized(main!);
  eq(normalized(main!.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1]||''),fields.title);yes(text.includes(inline(fields.summary)),'Actual public summary is rendered');
  yes(main!.includes('dateTime="'+baseline.effective+'"'),'Original effective date retained');const updated=snapshot.publishedAt?new Date(Date.parse(snapshot.publishedAt)+5*3600000).toISOString().slice(0,10):baseline.updated;yes(main!.includes('dateTime="'+updated+'"'),'Actual public update date retained');
  for(const item of fields.inShort)yes(text.includes(inline(item.text)),'Public In-short item preserved');
  const ids=[...main!.matchAll(/\bid="([^"]+)"/g)].map(m=>decode(m[1]));eq(new Set(ids).size,ids.length);
  let tables=0,blocks=0;
  for(const section of fields.sections){yes(ids.includes(section.id),'Actual section anchor exists');yes(new RegExp('<h2[^>]*id="'+escape(section.id)+'-h"').test(main!),'Section has a named heading');yes(text.includes(inline(section.title)),'Public section title retained');
   for(const block of richTextToBlocks(section.body)){blocks++;const values=typeof block==='string'?[block]:'list'in block?block.list:'note'in block?[block.note]:[...block.table.head,...block.table.rows.flat()];for(const value of values)yes(text.includes(inline(value)),'Public policy block text retained in real markup');if(typeof block!=='string'&&'table'in block){tables++;yes(new RegExp('<table[^>]*aria-labelledby="'+escape(section.id)+'-h"').test(main!),'Table has section context');}}
  }
  const links=[...main!.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(m=>decode(m[1]));for(const href of links){if(href.startsWith('#')){yes(ids.includes(href.slice(1))||href==='#main','Every reader contents link resolves: '+href);}else if(href.startsWith('/')&&!href.startsWith('//'))destinations.add(href);}
  const aside=main!.match(/<aside\b[^>]*class="pol-side"[\s\S]*?<\/aside>/)?.[0]||'';if(!config.modules.research.enabled)yes(!aside.includes('href="/research/'),'Disabled module is absent from related policies');
  yes(main!.includes('Use your browser to print or save as PDF'),'Print guidance retained');if(tables)yes(main!.includes('class="pol-cell-label" aria-hidden="true"'),'Visual column labels excluded from accessible names');
  const head=await read(path,'HEAD');eq(head.response.status,200);eq(head.body,'');
  observations.push({path,status:200,sections:fields.sections.length,blocks,tables,publishedAt:snapshot.publishedAt,effective:baseline.effective,updated});
 }
 for(const href of [...destinations].sort()){const destination=new URL(href,process.env.QA_WEB_BASE);const {response}=await read(destination.pathname+destination.search,'HEAD');eq(response.status,200);if(destination.hash){let html=documents.get(destination.pathname);if(!html){const value=await read(destination.pathname+destination.search);eq(value.response.status,200);html=value.body;documents.set(destination.pathname,html);}const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>decode(m[1]));yes(ids.includes(decodeURIComponent(destination.hash.slice(1))),'Cross-document anchor resolves: '+href);}observations.push({linkedDestination:destination.pathname+destination.search,status:200,fragment:destination.hash||null});}
 eq(await fingerprints(),before);passed=true;
}finally{eq(await fingerprints(),before);await db.end();const receipt={observedAt:new Date().toISOString(),passed,checks,authority:'Actual optimized local frontend and public API, independently preserved PostgreSQL fingerprints; no fixture, policy publication or database mutation',observations,originalDataPreserved:true,indexing:false,productionChanged:false,stagingChanged:false,limits:['Responsive, keyboard, source artwork and cookie dialog checks have separate native evidence.','This does not prove assistive technology, physical device, legal approval, exact-source CI or staging release acceptance.']};await fs.writeFile(output,JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));}
