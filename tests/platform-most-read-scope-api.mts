/** Scoped public rankings; disposable local fixtures, never production. */
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg');
const url=new URL(process.env.DATABASE_URL!);assert.equal(url.hostname,'127.0.0.1');assert.equal(url.port,'5433');assert.equal(url.pathname,'/psf_platform_v1');
const db=new Client({connectionString:process.env.DATABASE_OWNER_URL});await db.connect();
let checks=0;const eq=(a:unknown,b:unknown)=>{assert.deepEqual(a,b);checks++;},yes=(v:unknown)=>{assert.ok(v);checks++;};
const marker='ranking-scope-'+Date.now(),ids=Array.from({length:106},()=>randomUUID()),eventIds=[randomUUID(),randomUUID()],collectionIds=Array.from({length:4},()=>randomUUID()),categoryIds=[randomUUID(),randomUUID()];
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) checksum from posts p where source='archive'")).rows[0],archive=await digest();
const {mostRead}=await import('../backend/src/server/readership.ts'),{bustLive}=await import('../backend/src/lib/live.ts'),{GET,OPTIONS}=await import('../backend/src/app/v1/most-read/route.ts');
try{
 for(let i=0;i<ids.length;i++){
  const topic=i===103?'geopolitics':'defence',subtopic=i===103?'south-asia':i<101?'land':'sea',status=i===104?'draft':'published';
  await db.query("insert into posts(id,slug,source,status,title,topic,subtopic,published_at,body_html,byline,retraction) values($1,$2,'studio',$3,$2,$4,$5,now()-interval '2 days','<p>Disposable ranking acceptance.</p>','Local ranking fixture',$6)",[ids[i],marker+'-'+i,status,topic,subtopic,i===105?{at:new Date().toISOString(),reason:'Local retraction fixture'}:null]);
  await db.query("insert into daily_item_stats(item_id,item_kind,day,reads,shares,downloads,views,first_week_reads,duration) values($1,'article',(now() at time zone 'Asia/Karachi')::date-1,$2,0,0,0,0,0)",[ids[i],i<101?10000:i===101?4:i===102?2:i===103?20:20000]);
 }
 for(let i=0;i<collectionIds.length;i++){
  const kind=i===3?'report':'research',category=i===2?'parent/methods':'regional-security',record={kind,version:1,type:kind==='research'?'Research paper':'Report',abstract:'Local family/category ranking acceptance.',authors:[{name:'Local ranking fixture'}],category:{id:categoryIds[i===2?1:0],kind,slug:category,name:category},takeaways:[],references:[],files:[],receivedAt:null,acceptedAt:null,reviewerCount:kind==='research'?2:0};
  await db.query("insert into posts(id,slug,source,status,title,topic,subtopic,published_at,body_html,byline,publication) values($1,$2,'studio','published',$2,'defence','sea',now()-interval '2 days','<p>Disposable collection ranking acceptance.</p>','Local ranking fixture',$3)",[collectionIds[i],marker+'-collection-'+i,record]);
  await db.query("insert into daily_item_stats(item_id,item_kind,day,reads,shares,downloads,views,first_week_reads,duration) values($1,$2,(now() at time zone 'Asia/Karachi')::date-1,$3,0,0,0,0,0)",[collectionIds[i],kind,[3,1,5,6][i]]);
 }
 for(const id of eventIds)await db.query("insert into analytics_events(id,kind,item_id,item_kind,path,topic,visitor_hash,device,page_view_id,session_id) values($1,'read',$2,'article',$3,'defence',$4,'desktop',$1,$1)",[id,ids[101],'/articles/'+marker+'-101',id]);
 bustLive();const global=await mostRead(5);yes(!global.some(p=>p.slug===marker+'-101'));
 const sea=await mostRead(5,{topic:'defence',subtopic:'sea',kind:'article'});eq(sea.slice(0,2).map(p=>p.slug),[marker+'-101',marker+'-102']);yes(sea.every(p=>p.topic.slug==='defence'&&p.topic.subtopic?.slug==='sea'));yes(sea.every(p=>!('reads' in p)&&!('visitorHash' in p)));yes(!sea.some(p=>[marker+'-104',marker+'-105'].includes(p.slug)));
 const geo=await mostRead(5,{topic:'geopolitics'});yes(geo.some(p=>p.slug===marker+'-103'));yes(geo.every(p=>p.topic.slug==='geopolitics'));
 eq(await mostRead(5,{topic:'missing-local-topic'}),[]);eq(await mostRead(5,{topic:'geopolitics',subtopic:'sea'}),[]);eq((await mostRead(1,{topic:'defence',subtopic:'sea'})).length,1);
 const invoke=async(query:string,status=200)=>{const r=await GET(new Request('http://localhost:4000/v1/most-read'+query));eq(r.status,status);eq(r.headers.get('cache-control'),'no-store');eq(r.headers.get('access-control-allow-origin'),'*');return r.json();};
 eq((await invoke('?topic=defence&subtopic=sea&kind=article')).items.slice(0,2).map((p:any)=>p.slug),[marker+'-101',marker+'-102']);
 const research=await mostRead(5,{kind:'research'});yes(research.every(p=>p.publicationKind==='research'));eq(research.filter(p=>p.slug.startsWith(marker+'-collection-')).map(p=>p.slug),[2,0,1].map(i=>marker+'-collection-'+i));
 eq((await mostRead(5,{kind:'research',category:'regional-security'})).map(p=>p.slug),[0,1].map(i=>marker+'-collection-'+i));eq((await mostRead(5,{kind:'research',category:'parent/methods'})).map(p=>p.slug),[marker+'-collection-2']);eq((await mostRead(5,{kind:'report',category:'regional-security'})).map(p=>p.slug),[marker+'-collection-3']);
 yes(research.every(p=>!('reads' in p)&&!('visitorHash' in p)));
 eq((await invoke('?kind=research&category=regional-security')).items.map((p:any)=>p.slug),[0,1].map(i=>marker+'-collection-'+i));eq((await invoke('?kind=report&category=regional-security')).items.map((p:any)=>p.slug),[marker+'-collection-3']);eq((await invoke('?kind=research&category=parent%2Fmethods')).items.map((p:any)=>p.slug),[marker+'-collection-2']);
 for(const query of ['?kind=private','?kind=research&kind=report','?category=regional-security','?kind=article&category=regional-security','?kind=research&category=../admin','?kind=research&category=a/b/c','?kind=research&category=a&category=b'])await invoke(query,400);
 await db.query("update posts set status='draft' where id=$1",[collectionIds[0]]);yes(!(await mostRead(5,{kind:'research',category:'regional-security'})).some(p=>p.slug===marker+'-collection-0'));

 for(const q of ['?subtopic=sea','?topic=defence&topic=geopolitics','?topic=../admin','?topic='+('a'.repeat(101)),'?topic=defence&subtopic=sea&subtopic=land'])await invoke(q,400);
 eq((await invoke('?topic=missing-local-topic')).items,[]);eq(OPTIONS(new Request('http://localhost:4000/v1/most-read',{method:'OPTIONS'})).status,204);
 await db.query("update posts set status='draft' where id=$1",[ids[101]]);yes(!(await mostRead(5,{topic:'defence',subtopic:'sea'})).some(p=>p.slug===marker+'-101'));
 await db.query("update posts set status='published',published_at=now()+interval '1 day' where id=$1",[ids[101]]);yes(!(await mostRead(5,{topic:'defence',subtopic:'sea'})).some(p=>p.slug===marker+'-101'));eq(await digest(),archive);
 const receipt={checkedAt:new Date().toISOString(),passed:true,checks,scope:'Local API route boundary and server functions',archiveRows:archive.n,archiveChecksumUnchanged:true,productionChanged:false,coverage:['scoping before top100 limit','measured raw and retained reads','no private counts','draft/retracted/future/current removal exclusions','query validation CORS no-store','global ranking compatibility','family and canonical hierarchical category before ranking limits','kind/category query validation and current removal recheck'],remaining:['Rendered sidebar and production-build HTTP acceptance']};await writeFile('../docs/platform-v1/most-read-scope-verification.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{
 await db.query('delete from analytics_events where id=any($1::uuid[])',[eventIds]);await db.query('delete from daily_item_stats where item_id=any($1::uuid[])',[[...ids,...collectionIds]]);await db.query('delete from posts where id=any($1::uuid[])',[[...ids,...collectionIds]]);eq(await digest(),archive);bustLive();await db.end();await (await import('../backend/src/db/client.ts')).pool.end();
}
