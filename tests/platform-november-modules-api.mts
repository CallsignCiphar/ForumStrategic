import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
assertIsolatedPlatformTarget(process.env.DATABASE_URL);assertIsolatedPlatformTarget(process.env.DATABASE_OWNER_URL);
assert.equal(process.env.ALLOW_INDEXING,'false');assert.ok(!process.env.RESEND_API_KEY);
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg');
const db=new Client({connectionString:process.env.DATABASE_OWNER_URL}),lock=new Client({connectionString:process.env.DATABASE_OWNER_URL});await db.connect();await lock.connect();
const marker='nov-module-'+Date.now(),actors:{id:string;token:string}[]=[],roleIds:string[]=[],postIds:string[]=[],submissionIds:string[]=[];let checks=0,locked=false;
const original=(await db.query("select * from platform_settings where key='modules'")).rows[0]||null;
const protectedState=async()=>(await db.query("select (select count(*)::int from posts where source='archive') count,(select md5(string_agg(row_to_json(p)::text,'' order by id)) from posts p where source='archive') archive,(select md5(coalesce(string_agg(row_to_json(c)::text,'' order by id),'')) from id_cards c) cards,(select md5(row_to_json(g)::text) from globe_settings g where id='global') globe")).rows[0];
const before=await protectedState();assert.equal(before.count,421);
const eq=(actual:unknown,expected:unknown)=>{assert.deepEqual(actual,expected);checks++;};
async function actor(kind:'owner'|'custom'|'reader',mfa=true){const value={id:randomUUID(),token:randomBytes(32).toString('hex')};actors.push(value);await db.query("insert into users(id,email,name,password_hash,mfa_enabled,email_verified_at) values($1,$2,'Local module verifier','!',$3,now())",[value.id,marker+'-'+actors.length+'@example.invalid',mfa]);if(kind==='owner')await db.query("insert into user_roles(user_id,role) values($1,'super_admin')",[value.id]);if(kind==='custom'){const role=randomUUID();roleIds.push(role);await db.query("insert into platform_roles(id,key,name,permissions,rank) values($1,$2,'Local settings-only role',ARRAY['settings.manage'],3)",[role,marker+'-'+actors.length]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[value.id,role]);}await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[value.id,createHash('sha256').update(value.token).digest('hex')]);return value;}
async function request(status:number,person?:typeof actors[number],method='GET',body?:unknown,extra:Record<string,string>={}){const r=await fetch('http://127.0.0.1:4000/v1/admin/settings/modules',{method,headers:{Origin:'http://www.localhost:3001',...person?{Authorization:'Bearer '+person.token}:{},...body?{'Content-Type':'application/json'}:{},...extra},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(30000)});const data=await r.json();eq(r.status,status);return data;}
const change=(version:number,enabled:boolean)=>({version,value:{research:{enabled}},reason:marker+' controlled module acceptance.'});
try{
 const owner=await actor('owner'),custom=await actor('custom'),reader=await actor('reader'),noMfa=await actor('owner',false);
 await request(401);for(const person of [custom,reader,noMfa]){await request(403,person);await request(403,person,'PUT',change(original?.version||1,true));}
 const csrf=await fetch('http://127.0.0.1:4000/v1/admin/settings/modules',{method:'PUT',headers:{Origin:'https://invalid.example',Cookie:'psf_session='+owner.token,'Content-Type':'application/json'},body:JSON.stringify(change(original?.version||1,true))});eq(csrf.status,403);
 const initial=await request(200,owner);eq(initial.value,original?.value||{research:{enabled:false}});eq(Object.keys(initial).sort(),['locked','updatedAt','value','version']);eq(initial.locked,false);
 for(const patch of [{reason:'short'},{version:0},{value:{research:{enabled:'yes'}}},{value:{research:{enabled:true,credential:'rejected'}}},{value:{research:{enabled:true},security:{}}},{unexpected:true}])await request(400,owner,'PUT',{...change(initial.version,true),...patch});
 const on=await request(200,owner,'PUT',change(initial.version,true));eq(on.version,initial.version+1);eq(on.value.research.enabled,true);
 const publicOn=await(await fetch('http://127.0.0.1:4000/v1/platform/config')).json();eq(publicOn.modules.research.enabled,true);
 // Own readership must follow the same publication workflow and legacy module rules as public discovery.
 const published=randomUUID(),unapproved=randomUUID(),legacy=randomUUID();postIds.push(published,unapproved,legacy);
 for(const [index,id] of postIds.entries()){
  const sid=randomUUID();submissionIds.push(sid);await db.query("insert into posts(id,slug,source,status,title,summary,format,topic,author_id,published_at,publication) values($1,$2,'studio','published',$2,'Owned local module readership fixture.','Research paper','defence',$3,now()-interval '2 days',$4)",[id,marker+'-research-'+index,owner.id,index===2?null:JSON.stringify({kind:'research'})]);
  await db.query("insert into submissions(id,code,author_id,type,title,abstract,area_topic,status,published_post_id) values($1,$2,$3,'Research paper',$2,'Owned local module readership fixture.','defence',$4,$5)",[sid,marker+'-research-'+index,owner.id,index===1?'approved':'published',id]);
 }
 async function readershipIds(){const r=await fetch('http://127.0.0.1:4000/v1/portal/readership',{headers:{Authorization:'Bearer '+owner.token},signal:AbortSignal.timeout(30000)});eq(r.status,200);const result=await r.json();assert.ok(!JSON.stringify(result).includes('@example.invalid'));checks++;return result.items.map((item:any)=>item.id).sort();}
 eq(await readershipIds(),[published,legacy].sort());
 const legacyResponse=await fetch('http://127.0.0.1:4000/v1/portal/readership',{headers:{Authorization:'Bearer '+owner.token}});eq(legacyResponse.status,200);eq((await legacyResponse.json()).items.find((item:any)=>item.id===legacy).kind,'research');

 const onPage=await fetch('http://www.localhost:3001/research');eq(onPage.status,200);assert.ok(onPage.headers.get('x-robots-tag')?.includes('noindex'));checks++;
 await request(409,owner,'PUT',change(initial.version,false));eq((await request(200,owner)).value.research.enabled,true);
 const races=await Promise.all([1,2].map(()=>fetch('http://127.0.0.1:4000/v1/admin/settings/modules',{method:'PUT',headers:{Authorization:'Bearer '+owner.token,Origin:'http://www.localhost:3001','Content-Type':'application/json'},body:JSON.stringify(change(on.version,false)),signal:AbortSignal.timeout(30000)})));eq(races.map(r=>r.status).sort(),[200,409]);
 const off=await request(200,owner);eq(off.version,on.version+1);eq(off.value.research.enabled,false);eq((await(await fetch('http://127.0.0.1:4000/v1/platform/config')).json()).modules.research.enabled,false);
 eq(await readershipIds(),[]);
 const offPage=await fetch('http://www.localhost:3001/research');eq(offPage.status,404);assert.ok(offPage.headers.get('x-robots-tag')?.includes('noindex'));checks++;
 const revokee=await actor('owner');await lock.query('begin');locked=true;await lock.query("select pg_advisory_xact_lock(hashtext('psf-role-management'))");const pending=request(403,revokee,'PUT',change(off.version,true));
 let waiting=false;for(let i=0;i<150;i++){waiting=!!(await db.query("select 1 from pg_stat_activity where datname=current_database() and wait_event_type='Lock' and query like '%psf-role-management%'")).rowCount;if(waiting)break;await new Promise(r=>setTimeout(r,20));}assert.ok(waiting);checks++;await db.query('delete from user_roles where user_id=$1',[revokee.id]);await lock.query('commit');locked=false;await pending;
 const final=await request(200,owner);eq(final.version,off.version);eq(final.value.research.enabled,false);
 const audits=(await db.query("select action,\"after\" from audit_log where actor_id=$1 and action='settings.modules_updated' order by id",[owner.id])).rows;eq(audits.length,2);eq(audits.map((row:any)=>row.after.value.research.enabled),[true,false]);assert.ok(audits.every((row:any)=>row.after.reason===change(1,true).reason));checks++;
 eq(await protectedState(),before);
 const receipt={observedAt:new Date().toISOString(),environment:'owned isolated local QA with exact original module setting restored',passed:true,checks,archiveRowsUnchanged:before.count,archiveAndCardsUnchanged:true,coverage:['owner-only module GET/PUT including settings.manage-only custom role denial','MFA, anonymous, cookie CSRF and strict payload/reason/version boundaries','real on/off module projection and public200/404 with indexing off','stale version and one-winner concurrent saves','fresh role revocation while the actual transaction lock is held','exactly two successful audit records with recorded reasons','own readership excludes unapproved linked research and all legacy-format research while disabled','original archive/card/globe settings preserved'],limits:['Native/UI scope is recorded separately; not real-provider, current-source CI, staging or production acceptance.'],productionChanged:false,stagingChanged:false,indexing:false};await writeFile(new URL('../docs/platform-november-2026/RESEARCH-MODULE-API-VERIFICATION.json',import.meta.url),JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{
 if(locked)await lock.query('rollback');
 const current=(await db.query("select * from platform_settings where key='modules'")).rows[0]||null;if(JSON.stringify(current)!==JSON.stringify(original)){assert.ok(actors.some(actor=>actor.id===current?.updated_by),'Refuse to restore a setting modified by another actor');await db.query("delete from platform_settings where key='modules'");if(original)await db.query('insert into platform_settings select * from json_populate_record(null::platform_settings,$1::json)',[JSON.stringify(original)]);}
 for(const id of submissionIds)await db.query('delete from submissions where id=$1',[id]);for(const id of postIds)await db.query('delete from posts where id=$1',[id]);
 for(const person of actors)await db.query('delete from users where id=$1',[person.id]);for(const id of roleIds)await db.query('delete from platform_roles where id=$1',[id]);eq(await protectedState(),before);await lock.end();await db.end();const {revalidateSite}=await import('../backend/src/server/revalidate');await revalidateSite(['home','research','atlas']);
}
