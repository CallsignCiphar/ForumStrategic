import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg');
const url=new URL(process.env.DATABASE_URL!);assert.equal(url.pathname,'/psf_platform_v1');assert.ok(['localhost','127.0.0.1'].includes(url.hostname));assert.equal(url.port,'5433');
const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();
const marker='coverage-'+Date.now(),userId=randomUUID(),postIds:string[]=[],newsIds:string[]=[],subIds:string[]=[],slugs:string[]=[];let checks=0;
const token=randomBytes(32).toString('hex'),digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0],before=await digest();
async function req(path:string,status=200,method='GET',body?:unknown){const response=await fetch('http://localhost:4000/v1'+path,{method,headers:{Origin:'http://www.localhost:3001',...(method==='GET'?{}:{Authorization:'Bearer '+token,'Content-Type':'application/json'})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(60000)});const data=await response.json();assert.equal(response.status,status,JSON.stringify(data));checks++;return data;}
async function post(kind='article',status='published',publishedAt='2020-04-10T12:00:00Z',researchState='published'){
 const id=randomUUID(),slug=marker+'-'+postIds.length,title=marker+' '+kind+' '+postIds.length;postIds.push(id);slugs.push(slug);
 const doc={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'An isolated coverage fixture checks publication states and standard location filters without changing historical reporting. It includes enough context for the public content projection to produce a useful summary.'}]}]},publication={kind,version:1,type:kind==='research'?'Research paper':kind==='report'?'Report':'Analysis',abstract:'A disposable coverage fixture for permission and publication-date verification.',authors:[{name:'Local Coverage Reviewer'}],files:[],references:[],takeaways:[],receivedAt:null,acceptedAt:null,reviewerCount:0};
 const live={title,summary:publication.abstract,format:kind==='report'?'Report':'Analysis',topic:'defence',subtopic:'air',tags:[],byline:'Local Coverage Reviewer',doc,publication,featuredMediaId:null,seoTitle:null,seoDescription:null};
 await db.query("insert into posts(id,slug,source,status,title,summary,format,topic,subtopic,doc,publication,live,author_id,byline,published_at) values($1,$2,'studio',$3,$4,$5,$6,'defence','air',$7,$8,$9,$10,'Local Coverage Reviewer',$11)",[id,slug,status,title,live.summary,live.format,doc,publication,live,userId,publishedAt]);
 if(kind==='research'){const sid=randomUUID();subIds.push(sid);await db.query("insert into submissions(id,code,author_id,type,title,abstract,area_topic,status,published_post_id) values($1,$2,$3,'Research paper',$4,$5,'defence',$6,$7)",[sid,slug,userId,title,live.summary,researchState,id]);}
 return{id,slug,title,kind};
}
async function link(p:{slug:string;kind:string},id:string,confirmed=true,kind=p.kind){await db.query('insert into content_locations(content_kind,content_slug,location_id,is_primary,confirmed) values($1,$2,$3,true,$4)',[kind,p.slug,id,confirmed]);}
async function news(location:string,{status='published',expired=false,breaking=false,publishedAt=new Date().toISOString(),slug:sharedSlug}:{status?:string;expired?:boolean;breaking?:boolean;publishedAt?:string;slug?:string}={}){
 const id=randomUUID(),slug=sharedSlug||marker+'-news-'+newsIds.length;newsIds.push(id);
 await db.query('insert into newsroom_posts(id,slug,headline,summary,location_id,topic_slug,status,published_at,scheduled_at,expires_at,breaking_until,created_by) values($1,$2,$3,$4,$5,\'defence\',$6,$7,$8,$9,$10,$11)',[id,slug,marker+' News '+newsIds.length,'A local newsroom fixture verifies the public coverage feed and its expiry rule.',location,status,status==='scheduled'?null:publishedAt,status==='scheduled'?publishedAt:null,expired?new Date(Date.now()-1000):null,breaking?new Date(Date.now()+3600000):null,userId]);return{id,slug};
}
try{
 await db.query("insert into users(id,email,password_hash,name,mfa_enabled,email_verified_at) values($1,$2,'!','Local Coverage Reviewer',true,now())",[userId,marker+'@example.invalid']);await db.query("insert into user_roles(user_id,role) values($1,'super_admin')",[userId]);await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[userId,createHash('sha256').update(token).digest('hex')]);
 const pk=(await db.query("select id from locations where country_code='PK' and id like 'country-%' limit 1")).rows[0].id,city=(await db.query("select id from locations where country_code='PK' and name='Islamabad' and id like 'geonames-%' order by population desc limit 1")).rows[0].id,us=(await db.query("select id from locations where country_code='US' and id like 'country-%' limit 1")).rows[0].id;
 const adminInput={slug:marker+"-admin",headline:"Local newsroom publication verification",summary:"A local verification record checks newsroom permission gates and transactional history.",locationId:city,status:"draft"};
 await req('/admin/newsroom',401);
 const csrf=await fetch('http://localhost:4000/v1/admin/newsroom',{method:'POST',headers:{Origin:'https://invalid.example',Cookie:'psf_session='+token,'Content-Type':'application/json'},body:JSON.stringify(adminInput)});assert.equal(csrf.status,403);checks++;
 await db.query("delete from user_roles where user_id=$1",[userId]);await req('/admin/newsroom',403,'POST',adminInput);await db.query("insert into user_roles(user_id,role) values($1,'super_admin')",[userId]);
 await db.query('update users set mfa_enabled=false where id=$1',[userId]);await req('/admin/newsroom',403,'POST',adminInput);await db.query('update users set mfa_enabled=true where id=$1',[userId]);
 const made=await req('/admin/newsroom',201,'POST',adminInput);newsIds.push(made.item.id);assert.equal((await db.query("select count(*)::int n from audit_log where target_id=$1 and action='newsroom.created'",[made.item.id])).rows[0].n,1);checks++;
 const liveAdmin=await req('/admin/newsroom/'+made.item.id,200,'PATCH',{...adminInput,status:'published',version:made.item.version});await req('/newsroom/'+adminInput.slug);
 await req('/admin/newsroom/'+made.item.id,409,'PATCH',{...adminInput,status:'published',version:made.item.version});
 await req('/admin/newsroom/'+made.item.id,200,'PATCH',{...adminInput,status:'deleted',version:liveAdmin.item.version});await req('/newsroom/'+adminInput.slug,410);
 assert.equal((await db.query("select count(*)::int n from audit_log where target_id=$1 and action='newsroom.updated'",[made.item.id])).rows[0].n,1);checks++;
 assert.equal((await db.query("select count(*)::int n from audit_log where target_id=$1 and action='newsroom.deleted'",[made.item.id])).rows[0].n,1);checks++;
 const a=await post(),b=await post('report','published',new Date(Date.now()-2*86400000).toISOString()),c=await post('research'),secret=await post('research','published','2020-04-10T12:00:00Z','approved'),draft=await post('article','draft'),scheduled=await post('article','scheduled'),banned=await post('article','removed_ban'),future=await post('article','published',new Date(Date.now()+86400000).toISOString()),unconfirmed=await post(),wrong=await post();
 await link(a,pk);await link(a,city);await link(a,us);await link(b,city);await link(c,city);
 for(const item of [secret,draft,scheduled,banned,future])await link(item,pk);await link(unconfirmed,pk,false);await link(wrong,pk,true,'report');
 const n=await news(city,{breaking:true,slug:a.slug}),expired=await news(pk,{expired:true}),deleted=await news(pk,{status:'deleted'}),due=await news(pk,{status:'scheduled',publishedAt:new Date(Date.now()-60000).toISOString()});
 // The live projection detects fixture changes without an editorial write.

 await req('/newsroom/'+due.slug,404);assert.equal((await req('/newsroom/'+due.slug+'/availability')).state,'hidden');checks++;
 const map=await req('/globe?range=all'),points=map.points.filter((p:any)=>[pk,city,us].includes(p.id));assert.equal(map.totals.items,4);assert.equal(points.length,3);assert.equal(map.countries.find((p:any)=>p.code==='PK').count,4);assert.equal(map.countries.find((p:any)=>p.code==='US').count,1);checks+=4;
 const capital=points.find((p:any)=>p.id===city);assert.deepEqual(capital.counts,{article:1,report:1,research:1,newsroom:1});assert.equal(capital.recency,'breaking');assert.equal(capital.latest.href,'/newsroom/'+a.slug);checks+=3;
 const body=JSON.stringify(map);for(const item of [secret,draft,scheduled,banned,future,unconfirmed,wrong]){assert.ok(!body.includes(item.title));checks++;}assert.ok(!body.includes('password_hash'));assert.ok(Buffer.byteLength(body)<150000);checks+=2;
 // Older-card corrections change freshness even when a point's latest headline stays unchanged.
 assert.match(map.revision,/^[a-f0-9]{64}$/);checks++;
 assert.equal((await req('/globe?range=all')).revision,map.revision);checks++;
 await db.query("update posts set summary=$2,live=jsonb_set(live,'{summary}',to_jsonb($2::text)) where id=$1",[a.id,'An updated, already public summary for the older acceptance article.']);
 const corrected=await req('/globe?range=all');assert.notEqual(corrected.revision,map.revision);checks++;
 assert.deepEqual(corrected.points.map((p:any)=>p.latest.slug),map.points.map((p:any)=>p.latest.slug));checks++;
 const items=await req('/globe/items?range=all');assert.equal(items.items.length,4);assert.equal(items.items.find((i:any)=>i.id===a.id).locations.length,3);assert.ok(items.items.some((i:any)=>i.href==='/reports/'+b.slug));assert.ok(items.items.some((i:any)=>i.href==='/research/'+c.slug));checks+=4;
 // Reader chips expose only confirmed, active links for the current content family.
 const reader=await req('/articles/'+a.slug);assert.deepEqual(reader.locations.map((l:any)=>l.id).sort(),[pk,city,us].sort());assert.ok(reader.locations.every((l:any)=>l.countryName&&Number.isFinite(l.lon)&&Number.isFinite(l.lat)));checks+=2;
 for(const item of [b,c]){assert.deepEqual((await req('/articles/'+item.slug)).locations.map((l:any)=>l.id),[city]);checks++;}
 for(const item of [unconfirmed,wrong]){assert.deepEqual((await req('/articles/'+item.slug)).locations,[]);checks++;}
 for(const item of [draft,scheduled,banned,future])await req('/articles/'+item.slug,item===future?404:410);
 const recent=await req('/globe?range=7');assert.equal(recent.totals.items,2);checks++;
 const articles=await req('/globe?range=all&types=article');assert.equal(articles.totals.items,1);assert.equal(articles.points.find((p:any)=>p.id===pk).recency,'older');checks+=2;
 assert.equal((await req('/globe?range=all&types=')).totals.items,0);checks++;
 assert.equal((await req('/globe?range=all&country=US')).totals.items,1);checks++;
 assert.equal((await req('/globe?range=all&region=north-america')).points.length,1);checks++;
 assert.equal((await req('/globe?range=all&topic=geopolitics')).totals.items,0);checks++;
 assert.equal((await req('/globe?range=all&topic=defence&subtopic=air')).totals.items,3);checks++;
 assert.equal((await req('/globe/items?range=all&loc='+us)).total,1);checks++;
 const paged=await req('/globe/items?range=all&pageSize=1&page=2');assert.equal(paged.items.length,1);assert.equal(paged.total,4);assert.equal(paged.pageCount,4);checks+=3;
 for(const query of ['range=nope','types=private','topic=unknown','subtopic=air','range=custom&from=2026-02-30&to=2026-03-01','range=custom&from=2026-03-02&to=2026-03-01','country=../../etc','region=unknown'])await req('/globe?'+query,400);
 await req('/globe/items?loc=../../private',400);
 const day=await req('/globe?range=custom&from=2020-04-10&to=2020-04-10');assert.equal(day.totals.items,2);checks++;
 // Fresh DB state overrides any cached article projection.
 await db.query("update posts set status='draft' where id=$1",[a.id]);const hidden=await req('/globe?range=all');assert.equal(hidden.totals.items,3);assert.ok(!hidden.points.some((p:any)=>p.id===us));checks+=2;
 await db.query("update newsroom_posts set status='deleted',deleted_at=now() where id=$1",[n.id]);assert.equal((await req('/globe?range=all')).totals.items,2);checks++;await req('/newsroom/'+n.slug,410);assert.equal((await req('/newsroom/'+n.slug+'/availability')).state,'gone');checks++;
 const removed=await fetch('http://www.localhost:3001/newsroom/'+n.slug);assert.equal(removed.status,410);assert.ok(!(await removed.text()).includes(marker+' News'));checks+=2;
 await req('/newsroom/'+expired.slug);assert.equal((await fetch('http://localhost:4000/v1/newsroom/'+expired.slug)).headers.get('cache-control'),'no-store');checks++;
 const {publishNewsroomDue}=await import('../backend/src/server/newsroom');assert.equal(await publishNewsroomDue(),1);assert.equal(await publishNewsroomDue(),0);checks+=2;await req('/newsroom/'+due.slug);const dueMap=await req('/globe?range=all&types=newsroom');assert.equal(dueMap.totals.items,1);assert.equal(dueMap.points[0].latest.slug,due.slug);checks+=2;
 await db.query("update users set status='banned' where id=$1",[userId]);assert.equal((await req('/globe?range=all&types=newsroom')).totals.items,0);checks++;await req('/newsroom/'+due.slug,410);assert.ok(!(await req('/newsroom?pageSize=50')).items.some((i:any)=>i.slug===due.slug));checks++;await req('/newsroom/'+expired.slug,410);
 assert.deepEqual(await digest(),before);checks++;
 const receipt={passed:true,checks,archiveRowsUnchanged:before.n,archiveChecksumUnchanged:true,coverage:['all four publication families','confirmed standard locations and multi-location deduplication','public-only projection and research approval guard','date/topic/subtopic/region/country/type filters','PKT custom dates and input validation','paginated location content','breaking and recency states','immediate unpublish/ban/expiry exclusion','atomic due newsroom publication','newsroom CSRF/MFA/permission/version denials and atomic audit history','scheduled newsroom exclusion until committed publication','newsroom removal and banned-author exclusion with public410','expired newsroom remains readable until removed','compact payload below150KB with fixture data','reader geography: exact family, confirmed active links and hidden URL denial']};await writeFile('/tmp/psf-coverage-results.json',JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt));
}finally{
 await db.query('delete from content_locations where content_slug=any($1::text[])',[slugs]);await db.query('delete from newsroom_posts where id=any($1::uuid[])',[newsIds]);for(const id of subIds)await db.query('delete from submissions where id=$1',[id]);for(const id of postIds)await db.query('delete from posts where id=$1',[id]);await db.query('delete from users where id=$1',[userId]);await db.end();const {pool}=await import('../backend/src/db/client');await pool.end();
}
