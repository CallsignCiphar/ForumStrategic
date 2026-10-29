import assert from 'node:assert/strict';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import {EditorialFixture,cleanupTestNotifications} from './editorial-fixture.mts';
const require=createRequire(new URL('../backend/package.json',import.meta.url)),{Pool}=require('pg');
const address=new URL(process.env.DATABASE_URL!);
assert.equal(address.hostname,'127.0.0.1');assert.equal(address.port,'5433');assert.equal(address.pathname,'/psf_platform_v1');assert.ok(!process.env.RESEND_API_KEY);
const db=new Pool({connectionString:process.env.DATABASE_OWNER_URL}),file='/private/tmp/psf-coverage-lifecycle.local.json';
const mode=process.argv[2]||'run';
let state:any=await fs.readFile(file,'utf8').then(JSON.parse).catch(error=>{if(error.code==='ENOENT')return null;throw error;});
let checks=0,keep=false;
const before=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
const resources=new EditorialFixture(db,state?.marker||'coverage-lifecycle-'+Date.now());
if(state?.resources)resources.restore(state.resources);
const persist=()=>fs.writeFile(file,JSON.stringify({...state,resources:resources.snapshot()},null,2),{mode:0o600});
const eq=(a:unknown,b:unknown)=>{assert.deepEqual(a,b);checks++;};
async function api(path:string,status=200,user?:any,method='GET',body?:unknown,origin='http://www.localhost:3001'){
 const response=await fetch('http://localhost:4000/v1'+path,{method,headers:{Origin:origin,...user?(origin.includes('attacker')?{Cookie:'psf_session='+user.token}:{Authorization:'Bearer '+user.token}):{},...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(60000)});
 const result=await response.json();eq(response.status,status);return result;
}
async function actor(key:string,permissions:string[]){
 const actor={id:randomUUID(),role:randomUUID(),token:randomBytes(32).toString('base64url')};state.users[key]=actor;await persist();
 await db.query("insert into users(id,email,name,password_hash,email_verified_at,mfa_enabled) values($1,$2,$3,'!',now(),true)",[actor.id,state.marker+'-'+key+'@example.invalid','Local Coverage '+key]);
 await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)',[actor.role,state.marker+'-'+key,permissions]);
 await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[actor.id,actor.role]);
 await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '6 hours',now()+interval '6 hours',true)",[actor.id,createHash('sha256').update(actor.token).digest('hex')]);
 return actor;
}
const map=()=>api('/globe?range=all&types=article');
const present=(data:any)=>data.points.some((point:any)=>point.latest.slug===state.slug);
async function action(name:string,key:string,extra={}){
 const row=(await db.query('select edit_revision from submissions where id=$1',[state.submission])).rows[0];
 return api('/submissions/'+state.submission+'/actions',200,state.users[key],'POST',{action:name,editRevision:row.edit_revision,...extra});
}
async function setup(){
 assert.equal(state,null,'Clean the owned lifecycle fixture before setup.');
 state={marker:'coverage-lifecycle-'+Date.now(),users:{},archive:await before(),post:null,submission:null};await persist();
 await actor('author',['articles.submit']);await actor('desk',['articles.view_all','articles.edit_any','articles.decide']);await actor('publisher',['articles.view_all','articles.edit_any','articles.publish','articles.decide','articles.delete']);
 state.locations=(await db.query("select id from locations where active and country_code in('PK','US') and id like 'country-%' order by country_code")).rows.map((row:any)=>row.id);eq(state.locations.length,2);
 const input=await resources.input(state.users.author,'Analysis',{title:'Local coverage lifecycle: independently reviewed publication',details:{locationIds:[state.locations[0]],slug:state.marker}});state.resources=resources.snapshot();await persist();
 state.submission=(await api('/submissions',201,state.users.author,'POST',input)).submission.id;state.slug=state.marker;await persist();
 eq(present(await map()),false);
}
async function publish(){
 assert.ok(state.submission);await action('submit','author',{declaration:true});await action('claim','desk');await action('recommend','desk');await action('approve','publisher');
 eq(present(await map()),false);await action('publish','publisher');
 const row=(await db.query('select p.* from posts p join submissions s on s.published_post_id=p.id where s.id=$1',[state.submission])).rows[0];state.post=row.id;state.slug=row.slug;state.publishedAt=row.published_at.toISOString();await persist();
 const data=await map();eq(present(data),true);eq(data.points.find((p:any)=>p.latest.slug===state.slug).id,state.locations[0]);assert.match(data.revision,/^[a-f0-9]{64}$/);checks++;
 eq((await map()).revision,data.revision);state.revision=data.revision;await persist();
}
async function edit(){
 const path='/admin/publications/'+state.post+'/editor',post=(await api(path,200,state.users.publisher)).post;
 await api(path,403,state.users.author,'POST',{action:'publish',version:post.version,reason:'An author must not publish a working copy.'});
 await api(path,403,state.users.publisher,'POST',{action:'save',version:post.version,reason:'Reject the cross-origin editorial change.',title:'Disallowed'},'https://attacker.invalid');
 const saved=await api(path,200,state.users.publisher,'POST',{action:'save',version:post.version,reason:'Correct the confirmed place and public summary.',summary:'A corrected public summary demonstrates that confirmed coverage changes only after editorial publication.',details:{locationIds:[state.locations[1]]}});
 eq((await map()).revision,state.revision);eq((await api('/articles/'+state.slug)).locations[0].id,state.locations[0]);
 await api(path,200,state.users.publisher,'POST',{action:'publish',version:saved.post.version,reason:'Publish the checked coverage correction.'});
 const data=await map();assert.notEqual(data.revision,state.revision);checks++;eq(data.points.find((p:any)=>p.latest.slug===state.slug).id,state.locations[1]);eq((await api('/articles/'+state.slug)).publishedAt,state.publishedAt);state.revision=data.revision;await persist();
}
async function unpublish(){
 const version=(await db.query('select version from posts where id=$1',[state.post])).rows[0].version;
 await api('/admin/publications/'+state.post,200,state.users.publisher,'POST',{action:'unpublish',version,note:'Withdraw only the disposable local coverage fixture.'});
 eq(present(await map()),false);await api('/articles/'+state.slug,410);const items=await api('/globe/items?range=all&types=article');eq(items.items.some((item:any)=>item.id===state.post),false);
}
async function cleanup(){
 if(!state)return;
 await cleanupTestNotifications(db,[state.submission,state.post].filter(Boolean));
 await db.query('delete from content_locations where content_slug=$1',[state.slug||state.marker]);
 if(state.submission)await db.query('delete from submissions where id=$1',[state.submission]);
 if(state.post)await db.query('delete from posts where id=$1',[state.post]);
 await resources.cleanup();
 for(const person of Object.values(state.users) as any[]){await db.query('delete from email_outbox where recipient_id=$1',[person.id]);await db.query('delete from users where id=$1',[person.id]);await db.query('delete from platform_roles where id=$1',[person.role]);}
 eq(await before(),state.archive);await fs.unlink(file);state=null;
}
try{
 if(mode==='run'){await setup();await publish();await edit();await unpublish();}
 else if(mode==='setup')await setup();else if(mode==='publish')await publish();else if(mode==='edit')await edit();else if(mode==='unpublish')await unpublish();else if(mode!=='cleanup')throw Error('Unknown local lifecycle mode');
 eq(await before(),state.archive);
 keep=!['run','cleanup'].includes(mode);
 const receipt={observedAt:new Date().toISOString(),mode,checks,passed:true,archiveRows:state.archive.n,archiveChecksumUnchanged:true,productionChanged:false,...state.slug?{article:'/articles/'+state.slug}:{}};
 await fs.writeFile('/private/tmp/psf-coverage-lifecycle-'+mode+'-results.json',JSON.stringify(receipt,null,2),{mode:0o600});console.log(JSON.stringify(receipt));
}finally{if(!keep)await cleanup();await resources.close();await db.end();const {pool}=await import('../backend/src/db/client.ts');if(!pool.ended)await pool.end();}
