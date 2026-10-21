import {cleanupTestMailpit} from './test-mailpit-cleanup.mts';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import path from 'node:path';
import fs from 'node:fs/promises';
const require=createRequire(path.resolve('package.json')),{Pool}=require('pg'),{hash}=require('@node-rs/argon2'),{generateSecret}=require('otplib');
const url=new URL(process.env.DATABASE_URL!);assert.equal(url.hostname,'127.0.0.1');assert.equal(url.port,'5433');assert.equal(url.pathname,'/psf_platform_v1');assert.match(process.env.SMTP_URL||'',/localhost:1025|127\.0\.0\.1:1025/);assert.ok(!process.env.RESEND_API_KEY);
const db=new Pool({connectionString:process.env.DATABASE_URL}),file=path.resolve('dev-accounts.local.md'),begin='<!-- PSF-NOTIFICATIONS-BROWSER-START -->',end='<!-- PSF-NOTIFICATIONS-BROWSER-END -->';
const {encrypt}=await import(path.resolve('src/server/crypto.ts')),service=await import(path.resolve('src/server/notifications.ts')),storage=await import(path.resolve('src/db/client.ts'));
const previous=await fs.readFile(file,'utf8').catch(()=>''),saved=previous.includes(begin)?JSON.parse(previous.split(begin)[1].split(end)[0].trim().slice(8,-3).trim()):null;let state:any=saved;
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
async function persist(){const old=await fs.readFile(file,'utf8').catch(()=>''),clean=old.includes(begin)?old.slice(0,old.indexOf(begin))+old.slice(old.indexOf(end)+end.length):old;await fs.writeFile(file,clean.trimEnd()+'\n\n'+begin+'\n```json\n'+JSON.stringify(state,null,2)+'\n```\n'+end+'\n',{mode:0o600});}
try{
 if(process.argv[2]==='setup'){
  assert.equal(saved,null);state={marker:'notifications-browser-'+Date.now(),users:{},archive:await digest(),settings:(await db.query("select * from platform_settings where key='research'")).rows[0]||null};await persist();
  for(const [key,permissions] of Object.entries({author:['articles.submit'],editor:['dashboard.view','research.view_all','research.screen','research.assign','settings.manage']})){
   const id=randomUUID(),role=randomUUID(),password=randomBytes(24).toString('base64url'),secret=generateSecret(),email=state.marker+'-'+key+'@example.invalid';state.users[key]={id,role,password,secret,email};await persist();
   await db.query('insert into users(id,email,name,password_hash,email_verified_at,mfa_enabled,mfa_secret) values($1,$2,$3,$4,now(),true,$5)',[id,email,'Local Notifications '+key,await hash(password,{memoryCost:19456,timeCost:2,parallelism:1}),encrypt(secret)]);
   await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)',[role,state.marker+'-'+key,permissions]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,role]);
  }
  for(let i=0;i<28;i++)await storage.db.transaction(tx=>service.notify(tx,{userId:state.users.author.id,kind:'local_browser_check',category:i%3===0?'account':i%3===1?'submissions':'reviews',title:i===27?'Your analysis has been scheduled':'Editorial update '+(i+1),body:i===27?'The approved version is scheduled for publication. You can check its status in My articles.':'The editorial workspace has a new update. Open the related screen to see the next step.',href:'/portal/articles',email:false,dedupeKey:state.marker+'-'+i}));
  await storage.db.transaction(tx=>service.notify(tx,{userId:state.users.editor.id,kind:'local_editorial_check',category:'editorial',title:'Research manuscript requires screening',body:'A new paper is ready for an editorial assessment.',href:'/admin/research',permission:'research.screen',email:false,dedupeKey:state.marker}));
  console.log(JSON.stringify({ready:true,notifications:29,credentials:'private local development file'}));
 }else if(process.argv[2]==='stale'){
  await db.query('update notification_preferences set version=version+1 where user_id=$1',[state.users.author.id]);console.log(JSON.stringify({stalePreferenceCreated:true}));
 }else if(process.argv[2]==='inspect'){
  console.log(JSON.stringify({notifications:(await db.query('select user_id,count(*)::int total,count(*) filter(where read_at is null)::int unread from notifications where user_id=any($1::uuid[]) group by user_id',[Object.values(state.users).map((u:any)=>u.id)])).rows,preferences:(await db.query('select email,daily_digest,version from notification_preferences where user_id=any($1::uuid[])',[Object.values(state.users).map((u:any)=>u.id)])).rows,archiveUnchanged:JSON.stringify(await digest())===JSON.stringify(state.archive)}));
 }else if(process.argv[2]==='cleanup'){
  assert.ok(state);if(state.settings)await db.query("update platform_settings set value=$1,version=$2,updated_by=$3,updated_at=$4 where key='research'",[state.settings.value,state.settings.version,state.settings.updated_by,state.settings.updated_at]);else await db.query("delete from platform_settings where key='research'");
  for(const user of Object.values(state.users) as any[]){await db.query('delete from sessions where user_id=$1',[user.id]);await db.query('delete from platform_role_grants where user_id=$1',[user.id]);await db.query('delete from users where id=$1',[user.id]);await db.query('delete from platform_roles where id=$1',[user.role]);}
  await db.query('delete from email_outbox where "to" like $1',[state.marker+'%']);const old=await fs.readFile(file,'utf8');await fs.writeFile(file,old.slice(0,old.indexOf(begin))+old.slice(old.indexOf(end)+end.length),{mode:0o600});await cleanupTestMailpit((Object.values(state.users) as any[]).map(user=>user.email));assert.deepEqual(await digest(),state.archive);console.log(JSON.stringify({cleaned:true,archiveRows:state.archive.n,archiveUnchanged:true}));
 }else throw Error('Choose setup, inspect, stale or cleanup');
}finally{await db.end();await storage.pool.end();}
