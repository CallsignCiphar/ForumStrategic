import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {writeFile,unlink} from 'node:fs/promises';
import path from 'node:path';
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg'),sharp=require('../backend/node_modules/sharp');
import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
assertIsolatedPlatformTarget(process.env.DATABASE_URL);
const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();
const marker='taxonomy-'+Date.now(),users:string[]=[],roles:string[]=[],categories:string[]=[],posts:string[]=[],media:string[]=[],subs:string[]=[],news:string[]=[];let checks=0;
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
async function fixture(permissions:string[]=[],superAdmin=false,mfa=true){const id=randomUUID(),name=marker+' Person '+users.length,email=marker+'-'+users.length+'@example.invalid';users.push(id);await db.query("insert into users(id,email,password_hash,name,email_verified_at,mfa_enabled) values($1,$2,'!',$3,now(),$4)",[id,email,name,mfa]);if(superAdmin)await db.query("insert into user_roles(user_id,role) values($1,'super_admin')",[id]);if(permissions.length){const rid=randomUUID();roles.push(rid);await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)',[rid,marker+'-'+users.length,permissions]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,rid]);}const token=randomBytes(32).toString('hex');await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,sha(token)]);return{id,name,email,token};}
async function raw(p:string,token='',method='GET',body?:unknown){return fetch('http://127.0.0.1:4000/v1'+p,{method,headers:{Origin:'http://www.localhost:3001',...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(90000)});}
async function req(p:string,status:number,token='',method='GET',body?:unknown){const r=await raw(p,token,method,body),data=await r.json();assert.equal(r.status,status,`${method} ${p}: ${data.error?.message||r.status}`);checks++;return data;}
const data=(name:string,kind='topic',extra:Record<string,unknown>={})=>({kind,name,slug:marker+'-'+name.toLowerCase().replaceAll(' ','-'),description:'Local category verification for editorial collections.',...extra});
let admin:Awaited<ReturnType<typeof fixture>>;
async function create(input:Record<string,unknown>){const {item}=await req('/admin/taxonomy',201,admin.token,'POST',input);categories.push(item.id);return item;}
async function patch(item:any,changes:Record<string,unknown>){return(await req('/admin/taxonomy/'+item.id,200,admin.token,'PATCH',{...item,...changes})).item;}
async function resolve(p:string){return req('/taxonomy/resolve?path='+encodeURIComponent(p),200);}
async function listItem(id:string){return(await req('/admin/taxonomy',200,admin.token)).items.find((r:any)=>r.id===id);}
async function upload(bytes:Buffer,kind='icon',status=201,name='icon.png',token=admin.token){const form=new FormData();form.set('kind',kind==='icon'?'topic-icon':kind==='hero'?'topic-hero':kind);form.set('alt','Local verification artwork');form.set('credit','Local test fixture');form.set('file',new File([new Uint8Array(bytes)],name));const r=await fetch('http://127.0.0.1:4000/v1/admin/taxonomy/media',{method:'POST',headers:{Origin:'http://www.localhost:3001',Authorization:'Bearer '+token},body:form,signal:AbortSignal.timeout(90000)}),value=await r.json();assert.equal(r.status,status,value.error?.message||'Upload status');checks++;if(value.media&&!media.includes(value.media.id))media.push(value.media.id);return value.media;}
async function article(topic:string,subtopic:string|null,category?:any){const id=randomUUID();posts.push(id);const slug=marker+'-article-'+posts.length,title='Local taxonomy verification '+posts.length,doc={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'This isolated publication verifies category changes without changing its original text, date or saved editorial history.'}]}]},publication={kind:category?'report':'article',version:1,type:category?'Report':'Analysis',abstract:'A disposable local publication.',authors:[{name:admin.name}],files:[],references:[],takeaways:[],receivedAt:null,acceptedAt:null,reviewerCount:0,...category?{category}:{}};const live={title,summary:publication.abstract,format:publication.type,topic,subtopic,tags:[],byline:admin.name,doc,publication,featuredMediaId:null,seoTitle:null,seoDescription:null};await db.query("insert into posts(id,slug,source,status,title,summary,format,topic,subtopic,doc,publication,live,author_id,byline,published_at) values($1,$2,'studio','published',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'2020-06-15T12:00:00Z')",[id,slug,title,live.summary,live.format,topic,subtopic,doc,publication,live,admin.id,admin.name]);return{id,slug};}
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0],before=await digest();
try{
 admin=await fixture([],true);const outsider=await fixture(),noMfa=await fixture(['taxonomy.manage'],false,false);
 await req('/admin/taxonomy',401);await req('/admin/taxonomy',403,outsider.token);await req('/admin/taxonomy',403,noMfa.token);
 await req('/admin/taxonomy',403,outsider.token,'POST',data('Denied'));await req('/admin/taxonomy',403,noMfa.token,'POST',data('Denied'));
 const csrf=await fetch('http://127.0.0.1:4000/v1/admin/taxonomy',{method:'POST',headers:{Cookie:'psf_session='+admin.token,Origin:'https://untrusted.invalid','Content-Type':'application/json'},body:JSON.stringify(data('Denied'))});assert.equal(csrf.status,403);checks++;
 for(const input of [data('A'),data('Invalid','wrong'),data('Bad slug','topic',{slug:'Wrong Slug'}),data('No artwork','topic',{active:true}),data('Child','subtopic'),data('Missing description','topic',{active:true,description:''})])await req('/admin/taxonomy',400,admin.token,'POST',input);
 let first=await create(data('Source'));
 await req('/admin/taxonomy',409,admin.token,'POST',data('SOURCE'));
 await req('/admin/taxonomy',409,admin.token,'POST',data('Another','topic',{slug:first.slug}));
 assert.ok(!(await req('/topics',200)).items.some((t:any)=>t.id===first.id));assert.equal((await resolve(first.path)).state,'gone');checks+=2;
 const png=await sharp({create:{width:96,height:96,channels:4,background:'#04411f'}}).png().withMetadata({exif:{IFD0:{Artist:'Private test metadata'}}}).toBuffer();
 await upload(png,'icon',403,'icon.png',outsider.token);
 const icon=await upload(png),iconRow=(await db.query('select * from media where id=$1',[icon.id])).rows[0];assert.equal(iconRow.purpose,'taxonomy');assert.equal(iconRow.is_public,true);checks+=2;
 const image=await fetch(icon.url);assert.equal(image.status,200);const imageMeta=await sharp(Buffer.from(await image.arrayBuffer())).metadata();assert.equal(imageMeta.exif,undefined);checks+=2;
 const svg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="currentColor" d="M2 2H22V22H2Z"/></svg>');const converted=await upload(svg,'icon',201,'icon.svg');assert.ok(new URL(converted.url).pathname.endsWith('.png'));assert.equal(converted.width,96);checks+=2;
 for(const text of ['<svg><script>alert(1)</script></svg>','<svg><image href="https://example.invalid/a"/></svg>','<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]><svg>&x;</svg>','<svg><path style="fill:red" d="M0 0H20"/></svg>'])await upload(Buffer.from(text),'icon',400,'bad.svg');
 await upload(await sharp({create:{width:47,height:48,channels:3,background:'#fff'}}).png().toBuffer(),'icon',400);
 await upload(Buffer.alloc(201*1024),'icon',400);
 await upload(Buffer.from('X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'),'icon',400,'eicar.txt');
 await upload(await sharp({create:{width:1600,height:900,channels:3,background:'#fff'}}).png().toBuffer(),'hero',400,'hero.png');
 const hero=await upload(await sharp({create:{width:2400,height:1000,channels:3,background:'#f5f1e8'}}).png().toBuffer(),'hero',201,'hero.png');
 first=await patch(first,{active:true,heroMediaId:hero.id,iconMediaId:icon.id,showQuickAccess:true,showHomeDesk:true});
 await req('/cms/media/'+hero.id,409,admin.token,'DELETE',{version:1,reason:'This category artwork must be retained.'});await req('/cms/media/'+icon.id,400,admin.token,'PATCH',{version:1,reason:'Empty alt text must be rejected.',alt:'',caption:'',credit:'Local test fixture'});
 const tax=await req('/taxonomy',200);assert.ok(tax.topics.some((t:any)=>t.id===first.id&&t.hero&&t.icon));assert.ok(!JSON.stringify(tax).includes('createdBy'));checks+=2;
 let child=await create(data('Child','subtopic',{slug:'child',parentId:first.id,active:true,iconMediaId:icon.id})),second=await create(data('Second','subtopic',{slug:'second',parentId:first.id,active:true,iconMediaId:icon.id}));
 await req('/admin/taxonomy/reorder',409,admin.token,'POST',{items:[{id:child.id,version:child.version}]});
 await req('/admin/taxonomy/reorder',200,admin.token,'POST',{items:[{id:second.id,version:second.version},{id:child.id,version:child.version}]});
 child=await listItem(child.id);second=await listItem(second.id);assert.equal(child.sortOrder,1);assert.equal(second.sortOrder,0);checks+=2;
 const story=await article(first.slug,child.slug);first=await patch(first,{description:'A retained publication lives in this local category.'});
 const storedBefore=(await db.query('select row_to_json(p) value from posts p where id=$1',[story.id])).rows[0].value;
 const live=await req('/articles/'+story.slug,200);assert.equal(live.publishedAt,'2020-06-15T12:00:00.000Z');checks++;
 let usage=await listItem(first.id);assert.equal(usage.contentCount,1);assert.equal(usage.publishedCount,1);checks+=2;
 await req('/admin/taxonomy/'+first.id,409,admin.token,'DELETE',{version:first.version});await req('/admin/taxonomy/'+first.id,409,admin.token,'PATCH',{...first,version:first.version-1});
 const oldPath=first.path,oldChildPath=child.path,oldSlug=first.slug;
 const placement=await req('/admin/featured',200,admin.token,'POST',{action:'save',slotKey:'topic_featured:'+first.slug,position:1,postId:story.id,startsAt:new Date(Date.now()-10000).toISOString(),endsAt:null});
 first=await patch(first,{name:'Renamed Source',slug:marker+'-renamed'});
 assert.deepEqual(await resolve(oldPath),{state:'redirect',path:first.path});assert.deepEqual(await resolve(oldChildPath),{state:'redirect',path:first.path+'/child'});checks+=2;
 const movedPlacement=(await db.query('select slot_key,version from featured_placements where id=$1',[placement.id])).rows[0];assert.equal(movedPlacement.slot_key,'topic_featured:'+first.slug);assert.equal(movedPlacement.version,placement.version+1);checks+=2;
 let redirect=await fetch('http://www.localhost:3001'+oldPath+'?page=2',{redirect:'manual',signal:AbortSignal.timeout(90000)});assert.equal(redirect.status,301);assert.equal(new URL(redirect.headers.get('location')!,'http://www.localhost:3001').pathname,first.path);assert.equal(new URL(redirect.headers.get('location')!,'http://www.localhost:3001').search,'?page=2');checks+=3;
 assert.equal((await req('/articles?topic='+oldSlug,200)).items[0].topic.slug,first.slug);checks++;
 child=await listItem(child.id);child=await patch(child,{slug:'renamed-child'});assert.equal((await resolve(oldChildPath)).path,first.path+'/renamed-child');checks++;
 first=await patch(first,{active:false});assert.ok(!(await req('/topics',200)).items.some((t:any)=>t.id===first.id));assert.equal((await resolve(first.path)).state,'available');assert.equal((await resolve(child.path)).state,'available');assert.ok(!(await req('/admin/featured',200,admin.token)).slots.some((s:any)=>s.key==='topic_featured:'+first.slug));checks+=4;
 first=await patch(first,{active:true});
 const openPlacement=(await db.query('select version,ended_at from featured_placements where id=$1',[placement.id])).rows[0];if(!openPlacement.ended_at)await req('/admin/featured',200,admin.token,'POST',{action:'remove',id:placement.id,version:openPlacement.version});
 const mergePlacement=await req('/admin/featured',200,admin.token,'POST',{action:'save',slotKey:'topic_featured:'+first.slug,position:1,postId:story.id,startsAt:new Date(Date.now()-5000).toISOString(),endsAt:null});
 let target=await create(data('Destination','topic',{active:true,iconMediaId:icon.id,heroMediaId:hero.id}));
 let matching=await create(data('Matching child','subtopic',{slug:child.slug,parentId:target.id,active:true,iconMediaId:icon.id}));
 let plan=await req('/admin/taxonomy/'+first.id+'/merge?target='+target.id,200,admin.token);assert.equal(plan.contentCount,1);assert.equal(plan.placementsEnding,1);checks++;assert.equal(plan.children.find((c:any)=>c.id===child.id).mergeInto,matching.id);checks+=2;
 await req('/admin/taxonomy/'+first.id+'/merge',409,admin.token,'POST',{targetId:target.id,token:'0'.repeat(64)});
 matching=await patch(matching,{description:'The destination changed after review.'});await req('/admin/taxonomy/'+first.id+'/merge',409,admin.token,'POST',{targetId:target.id,token:plan.token});
 plan=await req('/admin/taxonomy/'+first.id+'/merge?target='+target.id,200,admin.token);const secondStory=await article(first.slug,child.slug);
 await req('/admin/taxonomy/'+first.id+'/merge',409,admin.token,'POST',{targetId:target.id,token:plan.token});
 plan=await req('/admin/taxonomy/'+first.id+'/merge?target='+target.id,200,admin.token);await req('/admin/taxonomy/'+first.id+'/merge',200,admin.token,'POST',{targetId:target.id,token:plan.token});
 assert.deepEqual(await resolve(oldPath),{state:'redirect',path:target.path});assert.deepEqual(await resolve(oldChildPath),{state:'redirect',path:matching.path});checks+=2;
 const afterMerge=await req('/articles/'+story.slug,200);assert.equal(afterMerge.topic.slug,target.slug);assert.equal(afterMerge.topic.subtopic.slug,matching.slug);assert.equal(afterMerge.publishedAt,'2020-06-15T12:00:00.000Z');assert.deepEqual((await db.query('select row_to_json(p) value from posts p where id=$1',[story.id])).rows[0].value,storedBefore);checks+=4;
 assert.equal((await listItem(target.id)).contentCount,2);checks++;
 const ended=(await db.query('select state,end_reason from featured_placements where id=$1',[placement.id])).rows[0];assert.ok(['ended','cancelled'].includes(ended.state));checks++;const mergedPlacement=(await db.query('select state,end_reason,version from featured_placements where id=$1',[mergePlacement.id])).rows[0];assert.equal(mergedPlacement.state,'ended');assert.equal(mergedPlacement.end_reason,'taxonomy_merged');assert.equal(mergedPlacement.version,mergePlacement.version+1);checks+=3;
 const parallel=await Promise.all([1,2].map(i=>raw('/admin/taxonomy/'+target.id,admin.token,'PATCH',{...target,version:(plan.target.version),description:'Concurrent change '+i})));assert.deepEqual(parallel.map(r=>r.status),[409,409]);checks++;
 target=await listItem(target.id);const writes=await Promise.all([1,2].map(i=>raw('/admin/taxonomy/'+target.id,admin.token,'PATCH',{...target,description:'Concurrent safe update '+i})));assert.deepEqual(writes.map(r=>r.status).sort(),[200,409]);checks++;
 let reports=await create(data('Reports','report_category',{active:true,iconMediaId:icon.id,heroMediaId:hero.id}));let reportChild=await create(data('Reports child','report_category',{slug:'reports-child',parentId:reports.id,active:true,iconMediaId:icon.id,heroMediaId:hero.id}));
 await req('/admin/taxonomy',400,admin.token,'POST',data('Too deep','report_category',{parentId:reportChild.id}));
 const report=await article(target.slug,matching.slug,{id:reportChild.id,kind:'report',slug:reports.slug+'/'+reportChild.slug,name:reportChild.name});reports=await patch(reports,{description:'Reports now contain a retained publication.'});
 assert.equal((await req('/articles?family=report&category='+reports.slug,200)).total,1);assert.equal((await req('/articles?family=report&category='+reports.slug+'/'+reportChild.slug,200)).total,1);checks+=2;
 assert.ok((await req('/admin/featured',200,admin.token)).slots.some((s:any)=>s.key==='report_category_featured:'+reports.slug+'/'+reportChild.slug));checks++;
 const research=await create(data('Research','research_category',{active:true,iconMediaId:icon.id}));assert.equal((await req('/taxonomy',200)).researchCategories.some((c:any)=>c.id===research.id),(await req('/platform/config',200)).modules.research.enabled);checks++;
 await req('/admin/taxonomy',400,admin.token,'POST',data('Research child','research_category',{parentId:research.id}));
 // Long slugs, saved manuscripts and private queues use the same canonical classification.
 let longTopic=await create(data('Long topic','topic',{slug:marker+'-'+('t'.repeat(79-marker.length)),active:true,iconMediaId:icon.id,heroMediaId:hero.id}));
 let longChild=await create(data('Long child','subtopic',{slug:'s'.repeat(80),parentId:longTopic.id,active:true,iconMediaId:icon.id}));
 const draft=await req('/submissions',201,admin.token,'POST',{type:'Analysis',title:'Local category manuscript test',areaTopic:longTopic.slug,areaSub:longChild.slug,body:'Original retained manuscript text.'});subs.push(draft.submission.id);
 const draftRow=(await db.query('select row_to_json(s) value from submissions s where id=$1',[draft.submission.id])).rows[0].value;
 const versionRow=(await db.query('select row_to_json(v) value from submission_versions v where submission_id=$1',[draft.submission.id])).rows[0].value;
 longTopic=await patch(longTopic,{slug:marker+'-renamed-long'});
 let view=await req('/submissions/'+draft.submission.id,200,admin.token);assert.equal(view.submission.areaTopic,longTopic.slug);assert.equal(view.submission.versions[0].metadata.areaTopic,draftRow.area_topic);checks+=2;
 assert.ok((await req('/submissions?scope=all&family=articles&topic='+longTopic.slug,200,admin.token)).submissions.some((r:any)=>r.id===draft.submission.id));
 assert.ok((await req('/admin/content?family=articles&topic='+longTopic.slug,200,admin.token)).items.some((r:any)=>r.id===draft.submission.id));checks+=2;
 longChild=await listItem(longChild.id);longChild=await patch(longChild,{parentId:target.id});
 view=await req('/submissions/'+draft.submission.id,200,admin.token);assert.equal(view.submission.areaTopic,target.slug);checks++;
 assert.ok((await req('/submissions?scope=all&family=articles&topic='+target.slug,200,admin.token)).submissions.some((r:any)=>r.id===draft.submission.id));
 assert.ok(!(await req('/submissions?scope=all&family=articles&topic='+longTopic.slug,200,admin.token)).submissions.some((r:any)=>r.id===draft.submission.id));
 assert.ok((await req('/admin/content?family=articles&topic='+target.slug,200,admin.token)).items.some((r:any)=>r.id===draft.submission.id));checks+=3;
 assert.deepEqual((await db.query('select row_to_json(s) value from submissions s where id=$1',[draft.submission.id])).rows[0].value,draftRow);assert.deepEqual((await db.query('select row_to_json(v) value from submission_versions v where submission_id=$1',[draft.submission.id])).rows[0].value,versionRow);checks+=2;
 // Name-only child collisions are reported before any merge is committed.
 const collision=await create(data('Collision topic','topic',{active:true,heroMediaId:hero.id,iconMediaId:icon.id}));await create(data(matching.name,'subtopic',{slug:'different-child',parentId:collision.id,active:true,iconMediaId:icon.id}));await req('/admin/taxonomy/'+collision.id+'/merge?target='+target.id,409,admin.token);
 // A category containing only a published newsroom update keeps its public page.
 const location=(await db.query('select id from locations where active=true limit 1')).rows[0].id;
 const n=await req('/admin/newsroom',201,admin.token,'POST',{headline:'Local taxonomy newsroom publication',slug:marker+'-news',summary:'A local newsroom update verifies retained category pages.',topicSlug:longTopic.slug,locationId:location,status:'published'});news.push(n.item.id);
 const oldNewsTopic=longTopic.slug;longTopic=await patch(longTopic,{slug:marker+'-news-renamed',active:false});
 assert.equal((await resolve(longTopic.path)).state,'available');assert.equal((await resolve(longTopic.path)).publishedCount,1);checks+=2;
 const publicNews=await req('/newsroom?topic='+longTopic.slug,200);assert.equal(publicNews.total,1);assert.equal(publicNews.items[0].topic.slug,longTopic.slug);checks+=2;
 const managedNews=await req('/admin/newsroom?topic='+longTopic.slug,200,admin.token);assert.ok(managedNews.items.some((r:any)=>r.id===n.item.id&&r.topicSlug===longTopic.slug));checks++;
 await req('/admin/newsroom',400,admin.token,'POST',{headline:'An inactive topic must be rejected',slug:marker+'-denied-news',topicSlug:oldNewsTopic,status:'draft'});
 const newsPage=await fetch('http://www.localhost:3001'+longTopic.path,{signal:AbortSignal.timeout(90000)});assert.equal(newsPage.status,200);assert.match(await newsPage.text(),/Local taxonomy newsroom publication/);checks+=2;
 const retained=await create(data('Retained revision','report_category'));
 await db.query("insert into post_revisions(post_id,version,reason,title,publication) values($1,1,'publish','Saved original version',$2)",[report.id,{kind:'report',category:{id:retained.id,kind:'report',slug:retained.slug,name:retained.name}}]);
 await req('/admin/taxonomy/'+retained.id,409,admin.token,'DELETE',{version:retained.version});
 const empty=await create(data('Empty'));await req('/admin/taxonomy/'+empty.id,200,admin.token,'DELETE',{version:empty.version});assert.equal((await resolve(empty.path)).state,'gone');checks++;await req('/admin/taxonomy',409,admin.token,'POST',data('Empty replacement','topic',{slug:empty.slug}));
 const gone=await fetch('http://www.localhost:3001'+empty.path,{signal:AbortSignal.timeout(90000)});assert.equal(gone.status,410);assert.match(gone.headers.get('x-robots-tag')||'',/noindex/);checks+=2;
 assert.equal((await db.query("select count(*)::int n from audit_log where actor_id=$1 and action='taxonomy.merged'",[admin.id])).rows[0].n,1);checks++;
 assert.deepEqual(await digest(),before);checks++;
 const receipt={observedAt:new Date().toISOString(),environment:'owned-loopback-QA',passed:true,checks,archiveRowsUnchanged:before.n,archiveChecksumUnchanged:true,coverage:['permission/MFA/CSRF','type, hierarchy, uniqueness, activation and artwork validation','real ClamAV clean/infected files and inert SVG-to-PNG conversion','metadata stripping and shared artwork deletion protection','all-sibling versioned reordering','parent/child URL aliases and 301 query retention','inactive categories retain published pages and disappear from navigation/forms/slots','merge previews reject stale content and destination edits','concurrent changes are version guarded','canonical classification leaves original post rows/dates/text unchanged','dynamic report/research categories and featured slots','80-character slugs, canonical contributor drafts and staff queue filters','newsroom-only inactive categories remain readable','retained manuscript/revision data and deletion guards','empty deletion reserves URLs and responds 410/noindex']};await writeFile(new URL('../docs/platform-november-2026/TAXONOMY-API-REGRESSION.json',import.meta.url),JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{
 await db.query('delete from newsroom_posts where id=any($1::uuid[])',[news]);await db.query('delete from submissions where id=any($1::uuid[])',[subs]);
 await db.query('delete from featured_placements where post_id=any($1::uuid[])',[posts]);await db.query('delete from posts where id=any($1::uuid[])',[posts]);await db.query('delete from taxonomy_aliases where category_id=any($1::uuid[])',[categories]);await db.query('delete from taxonomy_categories where id=any($1::uuid[])',[categories]);
 const files=(await db.query('delete from media where id=any($1::uuid[]) returning storage_key',[media])).rows;for(const f of files)await unlink(path.resolve(process.env.MEDIA_DIR||'../media',f.storage_key)).catch(()=>{});
 for(const id of users)await db.query('delete from users where id=$1',[id]);for(const id of roles)await db.query('delete from platform_roles where id=$1',[id]);await db.end();
}
