import {revalidateSite} from '../backend/src/server/revalidate.ts';
import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg');
assertIsolatedPlatformTarget(process.env.DATABASE_URL);
const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();
const marker='featured-'+Date.now(),users:string[]=[],roles:string[]=[],posts:string[]=[],subs:string[]=[];let checks=0;
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
async function fixture(permissions:string[]=[],superAdmin=false,mfa=true){const id=randomUUID(),name=marker+' Person '+users.length,email=marker+'-'+users.length+'@example.invalid';users.push(id);await db.query("insert into users(id,email,password_hash,name,email_verified_at,mfa_enabled) values($1,$2,'!',$3,now(),$4)",[id,email,name,mfa]);if(superAdmin)await db.query("insert into user_roles(user_id,role) values($1,'super_admin')",[id]);if(permissions.length){const rid=randomUUID();roles.push(rid);await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)',[rid,marker+'-'+users.length,permissions]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,rid]);}const token=randomBytes(32).toString('hex');await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,sha(token)]);return {id,name,email,token};}
async function raw(p:string,token='',method='GET',body?:unknown){return fetch('http://localhost:4000/v1'+p,{method,headers:{Origin:'http://www.localhost:3001',...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(60000)});}
async function req(p:string,status:number,token='',method='GET',body?:unknown){const r=await raw(p,token,method,body),data=await r.json();assert.equal(r.status,status,`${method} ${p}: ${data.error?.message||r.status}`);checks++;return data;}
async function post(author:{id:string;name:string},kind='article',status='published',topic='defence'){
 const id=randomUUID();posts.push(id);const slug=marker+'-'+posts.length,title=marker+' '+kind+' '+posts.length,doc={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'A careful local assessment considers the available evidence, outlines the relevant limitations, and presents a clear conclusion. This disposable text verifies editorial placement rules without changing the historical publication or its dates.'}]}]},publication={kind,version:1,type:kind==='research'?'Research paper':kind==='report'?'Report':'Analysis',abstract:'A local fixture checks featured-slot timing and permissions without changing real articles.',authors:[{name:author.name}],files:[],references:[],takeaways:[],receivedAt:null,acceptedAt:null,reviewerCount:0};
 const live={title,summary:publication.abstract,format:kind==='report'?'Report':'Analysis',topic,subtopic:'air',tags:[],byline:author.name,doc,publication,featuredMediaId:null,seoTitle:null,seoDescription:null};
 await db.query('insert into posts(id,slug,source,status,title,summary,format,topic,subtopic,doc,publication,live,author_id,byline,published_at,scheduled_at) values($1,$2,\'studio\',$3,$4,$5,$6,$7,\'air\',$8,$9,$10,$11,$12,$13,$14)',[id,slug,status,title,live.summary,live.format,topic,doc,publication,live,author.id,author.name,status==='published'?'2020-04-10T12:00:00Z':null,status==='scheduled'?new Date(Date.now()+3600000):null]);
 if(kind==='research'){const sid=randomUUID();subs.push(sid);await db.query('insert into submissions(id,code,author_id,type,title,abstract,area_topic,status,published_post_id) values($1,$2,$3,\'Research paper\',$4,$5,$6,$7,$8)',[sid,marker+'-paper-'+posts.length,author.id,title,live.summary,topic,status==='published'?'published':'approved',id]);}
 return{id,slug,title};
}
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0],before=await digest();
const at=(ms:number)=>new Date(Date.now()+ms).toISOString();
const data=(postId:string,slotKey='home_hero_lead',position=1)=>({action:'save',slotKey,position,postId,startsAt:at(-10000),endsAt:null});
const originalModule=(await db.query("select * from platform_settings where key='modules'")).rows[0];
try{
 await db.query("insert into platform_settings(key,value) values('modules',$1) on conflict(key) do update set value=excluded.value",[{research:{enabled:true}}]);await revalidateSite(['articles','research','home']);
 const admin=await fixture([],true),manager=await fixture(['featured.manage','articles.view_all','articles.publish']),onlyFeatured=await fixture(['featured.manage']),noMfa=await fixture(['featured.manage'],false,false),outsider=await fixture(),author=await fixture(['articles.submit']);
 const a=await post(author),b=await post(author),c=await post(author),report=await post(author,'report'),paper=await post(author,'research'),future=await post(author,'article','scheduled'),draft=await post(author,'article','draft'),geo=await post(author,'article','published','geopolitics');
 await req('/admin/featured',401);await req('/admin/featured',403,outsider.token);await req('/admin/featured',403,noMfa.token);await req('/admin/featured?slot=invalid',404,manager.token);
 const overview=await req('/admin/featured',200,manager.token);assert.equal(overview.slots.find((s:any)=>s.key==='home_top_stories').positions.length,4);assert.ok(overview.slots.some((s:any)=>s.key==='subtopic_featured:defence/air'));checks+=2;
 await req('/featured?slots=invalid',400);
 const current=await req('/admin/featured',200,manager.token,'POST',data(a.id));
 const hero=await req('/featured?slots=home_hero_lead',200);assert.equal(hero.slots.home_hero_lead[0].slug,a.slug);assert.ok(!JSON.stringify(hero).includes('createdBy'));checks+=2;
 const home=await req('/home',200);assert.equal(home.lead.slug,a.slug);assert.equal(home.edition.kind,'live');assert.ok(!/recovered|preview/i.test(home.edition.note));checks+=3;
 const replacement={...data(b.id),startsAt:at(3600000),endsAt:at(7200000)};
 const totalBefore=(await db.query('select count(*)::int n from featured_placements')).rows[0].n;
 const preview=await req('/admin/featured',200,manager.token,'POST',{...replacement,action:'preview'});assert.equal(preview.conflicts.length,1);assert.equal(preview.conflicts[0].id,current.id);assert.equal((await db.query('select count(*)::int n from featured_placements')).rows[0].n,totalBefore);checks+=3;
 await req('/admin/featured',409,manager.token,'POST',replacement);await req('/admin/featured',409,manager.token,'POST',{...replacement,replace:[{id:current.id,version:999}]});
 const next=await req('/admin/featured',200,manager.token,'POST',{...replacement,replace:preview.conflicts});
 assert.equal((await req('/featured?slots=home_hero_lead',200)).slots.home_hero_lead[0].slug,a.slug);checks++;
 const old=(await db.query('select * from featured_placements where id=$1',[current.id])).rows[0];assert.equal(old.ends_at.toISOString(),replacement.startsAt);checks++;
 const {refreshFeatured}=await import('../backend/src/server/featured');
 await db.query("update featured_placements set starts_at=now()-interval '4 hours',ends_at=now()-interval '2 hours' where id=$1",[current.id]);
 await db.query("update featured_placements set starts_at=now()-interval '2 hours',ends_at=now()-interval '1 hour' where id=$1",[next.id]);await refreshFeatured();
 assert.equal((await req('/featured?slots=home_hero_lead',200)).slots.home_hero_lead[0].slug,b.slug);checks++;
 const hold=await req('/admin/featured?slot=home_hero_lead',200,manager.token);assert.equal(hold.slots[0].positions[0].state,'holding');checks++;
 assert.equal((await db.query('select state from featured_placements where id=$1',[current.id])).rows[0].state,'ended');checks++;
 const newer=await req('/admin/featured',200,manager.token,'POST',data(c.id));assert.equal((await db.query('select state from featured_placements where id=$1',[next.id])).rows[0].state,'ended');checks++;
 await req('/admin/featured',409,manager.token,'POST',{action:'remove',id:newer.id,version:999});await req('/admin/featured',200,manager.token,'POST',{action:'remove',id:newer.id,version:newer.version});
 const fallback=await req('/featured?slots=home_hero_lead',200);assert.notEqual(fallback.slots.home_hero_lead[0].slug,b.slug);checks++;
 // Explicit positions are reserved before automatic fill; duplicates use another fallback.
 const pos2=await req('/admin/featured',200,manager.token,'POST',data(a.id,'home_top_stories',2));await req('/admin/featured',200,manager.token,'POST',data(a.id,'home_top_stories',4));
 const top=await req('/featured?slots=home_top_stories',200);assert.equal(top.positions.home_top_stories[1].slug,a.slug);assert.notEqual(top.positions.home_top_stories[0].slug,a.slug);assert.notEqual(top.positions.home_top_stories[3].slug,a.slug);assert.equal(new Set(top.slots.home_top_stories.map((p:any)=>p.slug)).size,4);checks+=4;
 const duplicate=await req('/admin/featured',200,manager.token,'POST',{...data(a.id,'home_top_stories',3),action:'preview'});assert.equal(duplicate.duplicateInSection,true);checks++;
 const left=await req('/admin/featured',200,manager.token,'POST',{...data(b.id,'home_latest_featured',2),endsAt:at(7200000)});
 const right=await req('/admin/featured',200,manager.token,'POST',{...data(c.id,'home_latest_featured',3),endsAt:at(3600000)});
 const reorder={action:'reorder',slotKey:'home_latest_featured',order:[right,left]};
 await req('/admin/featured',401,'','POST',reorder);
 await req('/admin/featured',403,outsider.token,'POST',reorder);
 await req('/admin/featured',409,manager.token,'POST',{...reorder,order:[{...right,version:999},left]});
 const scheduled=await req('/admin/featured',200,manager.token,'POST',{...data(report.id,'home_latest_featured',3),startsAt:at(4500000),endsAt:at(6000000)});
 await req('/admin/featured',409,manager.token,'POST',reorder);
 const beforeOrder=await req('/featured?slots=home_latest_featured',200);
 assert.equal(beforeOrder.positions.home_latest_featured[1].slug,b.slug);
 assert.equal(beforeOrder.positions.home_latest_featured[2].slug,c.slug);
 await req('/admin/featured',200,manager.token,'POST',{action:'remove',...scheduled});
 await req('/admin/featured',200,manager.token,'POST',reorder);
 const reordered=await req('/featured?slots=home_latest_featured',200);
 assert.equal(reordered.positions.home_latest_featured[1].slug,c.slug);
 assert.equal(reordered.positions.home_latest_featured[2].slug,b.slug);
 assert.equal((await db.query("select count(*)::int n from audit_log where action='featured.reordered' and target_id=any($1::text[])",[[left.id,right.id]])).rows[0].n,2);
 checks+=5;

 for(const input of [{...data(a.id),position:2},{...data(a.id),slotKey:'invalid'},{...data(a.id),endsAt:at(-3600000)},{...data(a.id),startsAt:'invalid'},data(a.id,'reports_hub_featured'),data(geo.id,'topic_featured:defence'),data(draft.id)])await req('/admin/featured',400,manager.token,'POST',input);
 await req('/admin/featured',403,outsider.token,'POST',data(a.id));await req('/admin/featured',403,noMfa.token,'POST',data(a.id));
 const csrf=await fetch('http://localhost:4000/v1/admin/featured',{method:'POST',headers:{Cookie:'psf_session='+manager.token,Origin:'https://untrusted.invalid','Content-Type':'application/json'},body:JSON.stringify(data(a.id))});assert.equal(csrf.status,403);checks++;
 const candidates=await req('/admin/featured?candidates=true&slot=home_hero_lead&q='+marker,200,manager.token);assert.ok(candidates.items.some((p:any)=>p.id===future.id));assert.ok(!candidates.items.some((p:any)=>p.id===draft.id));checks+=2;
 const restricted=await req('/admin/featured?candidates=true&slot=home_hero_lead&q='+marker,200,onlyFeatured.token);assert.ok(!restricted.items.some((p:any)=>p.id===future.id));checks++;
 const selected=await req('/admin/featured?candidates=true&slot=home_hero_lead&selected='+a.id,200,manager.token);assert.equal(selected.items[0].id,a.id);checks++;
 await req('/admin/featured',400,manager.token,'POST',{...data(future.id),startsAt:at(1800000)});
 await req('/admin/featured',400,onlyFeatured.token,'POST',{...data(future.id),startsAt:at(7200000)});
 const futurePlacement=await req('/admin/featured',200,manager.token,'POST',{...data(future.id),startsAt:at(7200000)});
 assert.ok(!JSON.stringify(await req('/featured',200)).includes(future.title));checks++;
 const restrictedHistory=await req('/admin/featured?slot=home_hero_lead',200,onlyFeatured.token);assert.ok(!JSON.stringify(restrictedHistory).includes(future.title));assert.equal(restrictedHistory.slots[0].positions[0].next.editable,false);checks+=2;
 const allowedHistory=await req('/admin/featured?slot=home_hero_lead',200,manager.token);assert.equal(allowedHistory.slots[0].positions[0].next.title,future.title);checks++;
 const publicWithPhoto=(await req('/articles?pageSize=50',200)).items.find((p:any)=>p.image);
 if(publicWithPhoto){const photos=await req('/admin/featured?candidates=true&slot=home_hero_lead&q='+encodeURIComponent(publicWithPhoto.slug),200,onlyFeatured.token);assert.equal(photos.items.find((p:any)=>p.slug===publicWithPhoto.slug)?.image?.url,publicWithPhoto.image.url);checks++;}

 await db.query("update posts set status='draft' where id=$1",[future.id]);await refreshFeatured();assert.equal((await db.query('select state from featured_placements where id=$1',[futurePlacement.id])).rows[0].state,'cancelled');checks++;
 await db.query("update posts set status='published',published_at=now() where id=$1",[future.id]);await refreshFeatured();assert.equal((await db.query('select state from featured_placements where id=$1',[futurePlacement.id])).rows[0].state,'cancelled');checks++;
 // Two concurrent saves cannot occupy one position without explicit replacement.
 const parallel=await Promise.all([b,c].map(p=>raw('/admin/featured',manager.token,'POST',data(p.id,'home_latest_featured',1))));assert.deepEqual(parallel.map(r=>r.status).sort(),[200,409]);checks++;
 const reportPlacement=await req('/admin/featured',200,manager.token,'POST',data(report.id,'reports_hub_featured'));const researchPlacement=await req('/admin/featured',200,admin.token,'POST',data(paper.id,'research_hub_featured'));
 const section=await req('/featured?slots=reports_hub_featured,research_hub_featured',200);assert.equal(section.slots.reports_hub_featured[0].slug,report.slug);assert.equal(section.slots.research_hub_featured[0].slug,paper.slug);checks+=2;
 await req('/admin/featured',409,manager.token,'POST',{...data(report.id,'reports_hub_featured'),id:reportPlacement.id,version:999});
 const saved=(await db.query('select * from featured_placements where id=$1',[reportPlacement.id])).rows[0];await req('/admin/featured',200,manager.token,'POST',{...data(report.id,'reports_hub_featured'),startsAt:saved.starts_at.toISOString(),endsAt:at(3600000),id:saved.id,version:saved.version});
 // Unpublish ends active and future placements without waiting for cron.
 await req('/admin/publications/'+a.id,200,manager.token,'POST',{action:'unpublish',version:1,note:'Local featured removal verification.'});assert.equal((await db.query('select state from featured_placements where id=$1',[pos2.id])).rows[0].state,'ended');checks++;assert.ok(!(await req('/featured',200)).slots.home_top_stories.some((p:any)=>p.slug===a.slug));checks++;
 await req('/admin/posts/'+a.id+'/status',200,admin.token,'POST',{status:'deleted',version:2,note:'Local deleted-state verification.'});assert.equal((await raw('/admin/posts/'+a.id,admin.token,'DELETE')).status,405);checks++;
 const impact=await req('/admin/users/'+author.id+'/ban',200,admin.token);await req('/admin/users/'+author.id+'/ban',200,admin.token,'POST',{version:impact.version,impactToken:impact.impactToken,confirmEmail:author.email,reason:'policy',notify:false});
 const remaining=(await db.query('select count(*)::int n from featured_placements where post_id=any($1::uuid[]) and ended_at is null',[posts])).rows[0].n;assert.equal(remaining,0);checks++;
 assert.ok(!JSON.stringify(await req('/featured',200)).includes(marker));checks++;
 const hiddenOverview=await req('/admin/featured',200,manager.token);assert.ok(!JSON.stringify(hiddenOverview).includes(author.name));assert.ok(hiddenOverview.slots.some((s:any)=>s.positions.some((p:any)=>p.history.some((h:any)=>h.title==='Unavailable publication'))));checks+=2;
 assert.deepEqual(await digest(),before);checks++;
 const receipt={observedAt:new Date().toISOString(),passed:true,checks,archiveRowsUnchanged:before.n,archiveChecksumUnchanged:true,coverage:['permission/MFA/CSRF and private scheduled-content limits','position/type/topic/time validation','read-only conflict preview and exact-version replacement','no overlap under concurrent requests','active/holding/replacement/cancellation transitions','reserved positions and within-section deduplication','scheduled content stays private until publication','ended placements do not revive','live homepage, report, research and topic fallbacks','atomic unpublish/ban removal and restricted history titles','all421 archive rows unchanged']};await writeFile(new URL('../docs/platform-november-2026/FEATURED-API-REGRESSION.json',import.meta.url),JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt));
}finally{
 if(originalModule)await db.query("update platform_settings set value=$1,version=$2,updated_by=$3,updated_at=$4,locked=$5 where key='modules'",[originalModule.value,originalModule.version,originalModule.updated_by,originalModule.updated_at,originalModule.locked]);else await db.query("delete from platform_settings where key='modules'");await revalidateSite(['articles','research','home']);
 await db.query('delete from featured_placements where post_id=any($1::uuid[])',[posts]);for(const id of subs)await db.query('delete from submissions where id=$1',[id]);for(const id of posts)await db.query('delete from posts where id=$1',[id]);await db.query('delete from blocked_emails where blocked_by=any($1::uuid[])',[users]);for(const id of users)await db.query('delete from users where id=$1',[id]);for(const id of roles)await db.query('delete from platform_roles where id=$1',[id]);await db.end();const {pool}=await import('../backend/src/db/client');if(pool)await pool.end();
}
