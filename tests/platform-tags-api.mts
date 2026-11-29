import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg');
const url=new URL(process.env.DATABASE_URL!);assert.ok(['localhost','127.0.0.1'].includes(url.hostname)&&url.port==='5433'&&url.pathname==='/psf_platform_v1');
const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();
const marker='tags-'+Date.now(),users:string[]=[],roles:string[]=[],posts:string[]=[],subs:string[]=[];let checks=0;
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
async function fixture(permissions:string[]=[],superAdmin=false,mfa=true){const id=randomUUID(),name=marker+' Person '+users.length,email=marker+'-'+users.length+'@example.invalid';users.push(id);await db.query("insert into users(id,email,password_hash,name,email_verified_at,mfa_enabled) values($1,$2,'!',$3,now(),$4)",[id,email,name,mfa]);if(superAdmin)await db.query("insert into user_roles(user_id,role) values($1,'super_admin')",[id]);if(permissions.length){const rid=randomUUID();roles.push(rid);await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)',[rid,marker+'-'+users.length,permissions]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,rid]);}const token=randomBytes(32).toString('hex');await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,sha(token)]);return {id,name,email,token};}
async function raw(p:string,token='',method='GET',body?:unknown){return fetch('http://localhost:4000/v1'+p,{method,headers:{Origin:'http://www.localhost:3001',...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(60000)});}
async function req(p:string,status:number,token='',method='GET',body?:unknown){const r=await raw(p,token,method,body),data=await r.json();assert.equal(r.status,status,`${method} ${p}: ${data.error?.message||r.status}`);checks++;return data;}

const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0],before=await digest();
let actor:Awaited<ReturnType<typeof fixture>>;
async function post(tags:string[]){const id=randomUUID();posts.push(id);const slug=marker+'-'+posts.length,title='Local tag verification '+posts.length,doc={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'This local publication retains its original text while its visible tags follow editorial changes.'}]}]},live={title,summary:'A disposable local test of tag management.',format:'Analysis',topic:'defence',subtopic:'air',tags,byline:actor.name,doc,featuredMediaId:null,seoTitle:null,seoDescription:null};await db.query("insert into posts(id,slug,source,status,title,summary,format,topic,subtopic,tags,doc,live,author_id,byline,published_at) values($1,$2,'studio','published',$3,$4,'Analysis','defence','air',$5,$6,$7,$8,$9,'2020-04-10T12:00:00Z')",[id,slug,title,live.summary,tags,doc,live,actor.id,actor.name]);return{id,slug};}
const inventory=async()=>req('/admin/taxonomy/tags?q='+marker,200,actor.token);
const find=async(id:string)=>(await inventory()).items.find((t:any)=>t.id===id);
try{
 actor=await fixture([],true);const outsider=await fixture(),noMfa=await fixture(['taxonomy.manage'],false,false);
 const alpha=marker+' Alpha',beta=marker+' Beta',gamma=marker+' Gamma';const a=await post([alpha,beta]),b=await post([alpha,gamma]);
 const draft=await req('/submissions',201,actor.token,'POST',{type:'Analysis',title:'Local original tagged manuscript',areaTopic:'defence',areaSub:'air',keywords:[alpha],body:'Original manuscript contents.'});subs.push(draft.submission.id);
 const savedPosts=(await db.query('select row_to_json(p) value from posts p where id=any($1::uuid[]) order by id',[posts])).rows;
 const savedDraft=(await db.query('select row_to_json(s) value from submissions s where id=$1',[draft.submission.id])).rows[0].value;
 const savedVersion=(await db.query('select row_to_json(v) value from submission_versions v where submission_id=$1',[draft.submission.id])).rows[0].value;
 await req('/admin/taxonomy/tags',401);await req('/admin/taxonomy/tags',403,outsider.token);await req('/admin/taxonomy/tags',403,noMfa.token);
 const listed=await inventory();assert.equal(listed.total,3);assert.ok(!JSON.stringify(listed).includes(actor.email));assert.ok(!JSON.stringify(listed).includes('manuscript'));checks+=3;
 let source=listed.items.find((t:any)=>t.name===alpha),destination=listed.items.find((t:any)=>t.name===beta),other=listed.items.find((t:any)=>t.name===gamma);assert.equal(source.version,0);assert.equal(source.contentCount,3);assert.equal(source.publishedCount,2);checks+=3;
 await req('/admin/taxonomy/tags/not-a-uuid',400,actor.token);await req('/admin/taxonomy/tags/'+randomUUID(),404,actor.token);
 await req('/admin/taxonomy/tags/'+source.id,403,outsider.token,'PATCH',{name:'Denied',version:0});await req('/admin/taxonomy/tags/'+source.id,403,noMfa.token,'DELETE',{token:'0'.repeat(64)});
 const csrf=await fetch('http://localhost:4000/v1/admin/taxonomy/tags/'+source.id,{method:'PATCH',headers:{Cookie:'psf_session='+actor.token,Origin:'https://untrusted.invalid','Content-Type':'application/json'},body:JSON.stringify({name:'Denied',version:0})});assert.equal(csrf.status,403);checks++;
 await req('/admin/taxonomy/tags/'+source.id,409,actor.token,'PATCH',{name:beta,version:0});for(const name of ['', 'x'.repeat(41)])await req('/admin/taxonomy/tags/'+source.id,400,actor.token,'PATCH',{name,version:0});
 await req('/admin/taxonomy/tags/'+source.id,200,actor.token,'PATCH',{name:marker+' Renamed',version:0});
 let publicPost=await req('/articles/'+a.slug,200);assert.deepEqual(publicPost.tags,[marker+' Renamed',beta]);assert.equal(publicPost.publishedAt,'2020-04-10T12:00:00.000Z');checks+=2;
 const currentDraft=(await req('/submissions/'+draft.submission.id,200,actor.token)).submission;assert.deepEqual(currentDraft.keywords,[marker+' Renamed']);assert.deepEqual(currentDraft.versions[0].metadata.keywords,[alpha]);checks+=2;
 await req('/admin/taxonomy/tags/'+source.id,409,actor.token,'PATCH',{name:marker+' Stale',version:0});source=await find(source.id);assert.equal(source.contentCount,3);checks++;
 const writes=await Promise.all([1,2].map(n=>raw('/admin/taxonomy/tags/'+source.id,actor.token,'PATCH',{name:marker+' Rename '+n,version:source.version})));assert.deepEqual(writes.map(r=>r.status).sort(),[200,409]);checks++;source=await find(source.id);
 let plan=await req('/admin/taxonomy/tags/'+destination.id+'?target='+source.id,200,actor.token);assert.equal(plan.source.contentCount,1);assert.equal(plan.target.contentCount,3);checks+=2;
 await req('/admin/taxonomy/tags/'+destination.id,409,actor.token,'POST',{targetId:source.id,token:'0'.repeat(64)});
 await req('/admin/taxonomy/tags/'+source.id+'?target='+source.id,400,actor.token);
 await req('/admin/taxonomy/tags/'+source.id,200,actor.token,'PATCH',{name:marker+' Final',version:source.version});await req('/admin/taxonomy/tags/'+destination.id,409,actor.token,'POST',{targetId:source.id,token:plan.token});
 plan=await req('/admin/taxonomy/tags/'+destination.id+'?target='+source.id,200,actor.token);await req('/admin/taxonomy/tags/'+destination.id,200,actor.token,'POST',{targetId:source.id,token:plan.token});
 publicPost=await req('/articles/'+a.slug,200);assert.deepEqual(publicPost.tags,[marker+' Final']);checks++;source=await find(source.id);assert.equal(source.contentCount,3);assert.equal(source.publishedCount,2);assert.equal((await inventory()).total,2);checks+=3;
 assert.deepEqual((await db.query('select row_to_json(p) value from posts p where id=any($1::uuid[]) order by id',[posts])).rows,savedPosts);assert.deepEqual((await db.query('select row_to_json(s) value from submissions s where id=$1',[draft.submission.id])).rows[0].value,savedDraft);assert.deepEqual((await db.query('select row_to_json(v) value from submission_versions v where submission_id=$1',[draft.submission.id])).rows[0].value,savedVersion);checks+=3;
 await req('/admin/taxonomy/tags/'+source.id,409,actor.token,'PATCH',{name:beta,version:source.version});
 plan=await req('/admin/taxonomy/tags/'+source.id,200,actor.token);const c=await post([marker+' Final']);await req('/admin/taxonomy/tags/'+source.id,409,actor.token,'DELETE',{token:plan.token});
 plan=await req('/admin/taxonomy/tags/'+source.id,200,actor.token);assert.equal(plan.source.contentCount,4);checks++;await req('/admin/taxonomy/tags/'+source.id,200,actor.token,'DELETE',{token:plan.token});
 assert.deepEqual((await req('/articles/'+a.slug,200)).tags,[]);assert.deepEqual((await req('/articles/'+b.slug,200)).tags,[gamma]);assert.deepEqual((await req('/articles/'+c.slug,200)).tags,[]);assert.deepEqual((await req('/submissions/'+draft.submission.id,200,actor.token)).submission.keywords,[]);checks+=4;
 await req('/admin/taxonomy/tags/'+source.id,404,actor.token);assert.equal((await inventory()).total,1);checks++;
 const first=await req('/admin/taxonomy/tags',201,actor.token,'POST',{name:marker+' First alias'});
 const second=await req('/admin/taxonomy/tags',201,actor.token,'POST',{name:marker+' Second alias'});
 assert.equal((await req('/admin/taxonomy/tags?q='+marker+'&usage=unused',200,actor.token)).total,2);checks++;
 const bulkRoute='/admin/taxonomy/tags/bulk-merge',bulk={action:'review',sourceIds:[first.id,second.id],targetId:other.id};
 await req(bulkRoute,403,outsider.token,'POST',bulk);
 await req(bulkRoute,400,actor.token,'POST',{...bulk,targetId:first.id});
 const bulkPlan=await req(bulkRoute,200,actor.token,'POST',bulk);
 assert.equal(bulkPlan.sources.length,2);checks++;
 await req(bulkRoute,409,actor.token,'POST',{...bulk,action:'merge',token:'0'.repeat(64)});
 assert.equal((await inventory()).total,3);checks++;
 assert.equal((await req(bulkRoute,200,actor.token,'POST',{...bulk,action:'merge',token:bulkPlan.token})).merged,2);checks++;
 assert.equal((await inventory()).total,1);checks++;
 assert.equal((await req('/admin/taxonomy/tags?q='+encodeURIComponent('%_'),200,actor.token)).total,0);checks++;
 const page=await req('/admin/taxonomy/tags?sort=name&page=99999',200,actor.token);assert.equal(page.page,page.pageCount);assert.ok(page.items.length<=50);checks+=2;
 const audit=(await db.query("select action from audit_log where actor_id=$1 and action like 'taxonomy.tag_%'",[actor.id])).rows.map((r:any)=>r.action);assert.ok(audit.includes('taxonomy.tag_renamed')&&audit.includes('taxonomy.tag_merged')&&audit.includes('taxonomy.tag_deleted'));checks++;
 assert.deepEqual(await digest(),before);checks++;
 const receipt={passed:true,checks,archiveRowsUnchanged:before.n,archiveChecksumUnchanged:true,coverage:['permission, MFA and CSRF','read-only inventory, counts, literal search and bounded pagination','versioned rename and concurrent edit protection','previewed merge with stale-destination rejection and deduplicated counts','previewed removal rejects changed usage','live public and current-draft labels without editing retained manuscripts','original article text, dates and all421 archive rows unchanged','append-only actor audit']};await writeFile('/tmp/psf-tags-results.json',JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt));
}finally{
 await db.query('delete from taxonomy_tag_aliases where tag_id in (select id from taxonomy_tags where created_by=any($1::uuid[]))',[users]);await db.query('delete from taxonomy_tags where created_by=any($1::uuid[])',[users]);for(const id of subs)await db.query('delete from submissions where id=$1',[id]);for(const id of posts)await db.query('delete from posts where id=$1',[id]);for(const id of users)await db.query('delete from users where id=$1',[id]);for(const id of roles)await db.query('delete from platform_roles where id=$1',[id]);await db.end();
}
