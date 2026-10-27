import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg');
const url=new URL(process.env.DATABASE_URL!);assert.ok(['localhost','127.0.0.1'].includes(url.hostname)&&url.port==='5433'&&url.pathname==='/psf_platform_v1');
const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();
const marker='psfbenchmark'+Date.now().toString(36),prefix='benchmark:'+marker+':';
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) checksum from posts p where source='archive'")).rows[0],before=await digest();
let request=0;
async function search(params:Record<string,string>){const started=performance.now(),r=await fetch('http://localhost:4000/v1/search?'+new URLSearchParams({scope:'all',...params}),{headers:{'x-forwarded-for':'198.18.0.'+(1+Math.floor(request++/40))},signal:AbortSignal.timeout(60000)}),data=await r.json();assert.equal(r.status,200,data.error?.message);return {ms:performance.now()-started,data};}
try{
 await search({q:'Pakistan'});
 const template=(await db.query("select payload from public_search_documents where kind='article' limit 1")).rows[0].payload;
 await db.query('begin');
 await db.query("select * from public_search_state where id=1 for update");
 await db.query(`insert into public_search_documents(key,kind,slug,title,summary,meta,body,topic,subtopic,label,published_at,authors,tags,countries,payload)
  select $1||g,'article',$2||'-'||g,$2||' maritime policy unit'||g,'Naval security and international research', 'maritime naval security benchmark author'||(g%8),
  repeat('Maritime security research studies national policy, regional trade and naval capabilities. This benchmark assesses indexing of detailed public documents with regional analysis and source evidence. ',15),
  'defence',case when g%2=0 then 'sea' else 'air' end,'Analysis',make_timestamptz(2020+(g%5),1,1,12,0,0,'UTC'),array['Benchmark Author '||(g%8)],array[$2],case when g%3=0 then '[{"code":"PK","name":"Pakistan"}]'::jsonb else '[]'::jsonb end,
  jsonb_set(jsonb_set($3::jsonb,'{article,slug}',to_jsonb($2||'-'||g)),'{article,title}',to_jsonb('Benchmark publication '||g))
  from generate_series(1,50000) g`,[prefix,marker,JSON.stringify(template)]);
 await db.query("update public_search_state set refresh_after=now()+interval '15 minutes' where id=1");await db.query('commit');console.log('50,000 local search documents prepared.');
 const cases:[string,Record<string,string>,number?][]=[
  ['broad relevance',{q:marker},50000],['multi-term relevance',{q:marker+' maritime'},50000],['newest',{q:marker,sort:'newest'},50000],['most-read',{q:marker,sort:'most-read'},50000],
  ['filtered year',{q:marker,year:'2021'},10000],['filtered author',{q:marker,author:'Benchmark Author 3'},6250],['single match',{q:marker+' unit49999'},1],['zero results',{q:marker+' nonexistentword'},0],['spelling recovery',{q:marker+' maritme'},50000],['grouped overlay',{q:marker,mode:'overlay'},50000],
 ];
 const samples:{scenario:string;ms:number}[]=[];
 for(let round=0;round<Number(process.env.SEARCH_BENCH_ROUNDS||11);round++)for(const [scenario,params,total] of cases){const result=await search(params);assert.equal(result.data.total,total,scenario);if(round)samples.push({scenario,ms:result.ms});}
 const values=samples.map(s=>s.ms).sort((a,b)=>a-b),percentile=(v:number[],p:number)=>Math.round(v[Math.ceil(v.length*p)-1]*100)/100;
 const byScenario=cases.map(([scenario])=>{const v=samples.filter(s=>s.scenario===scenario).map(s=>s.ms).sort((a,b)=>a-b);return {scenario,p50:percentile(v,.5),p95:percentile(v,.95),max:percentile(v,1)};});
 const receipt={passed:percentile(values,.95)<300,indexDocuments:50000,measured:'Full localhost API response including SQL ranking/facets and JSON; warm query index, 450-word synthetic public documents; excludes rebuilding the projection.',samples:samples.length,p50Ms:percentile(values,.5),p95Ms:percentile(values,.95),maxMs:percentile(values,1),byScenario,archiveUnchanged:JSON.stringify(await digest())===JSON.stringify(before),productionChanged:false};
 await writeFile('/tmp/psf-search-performance.json',JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt));assert.ok(receipt.archiveUnchanged);assert.ok(receipt.passed,'Search p95 must stay below300ms');
}finally{
 await db.query('rollback');await db.query('delete from public_search_documents where key like $1',[prefix+'%']);await db.query("update public_search_state set refresh_after=now() where id=1");await search({q:'Pakistan'});assert.deepEqual(await digest(),before);await db.end();
}
