import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import path from 'node:path';
import fs from 'node:fs/promises';
const require=createRequire(path.resolve('package.json')),{Pool}=require('pg'),{hash}=require('@node-rs/argon2'),{generateSecret}=require('otplib');
const {encrypt}=await import(path.resolve('src/server/crypto.ts'));
const url=new URL(process.env.DATABASE_URL!);assert.equal(url.hostname,'127.0.0.1');assert.equal(url.port,'5433');assert.equal(url.pathname,'/psf_platform_v1');assert.match(process.env.SMTP_URL||'',/localhost:1025|127\.0\.0\.1:1025/);assert.ok(!process.env.RESEND_API_KEY);
const db=new Pool({connectionString:process.env.DATABASE_URL}),file=path.resolve('dev-accounts.local.md'),begin='<!-- PSF-CARDS-BROWSER-START -->',end='<!-- PSF-CARDS-BROWSER-END -->';
const old=await fs.readFile(file,'utf8').catch(()=>''),saved=old.includes(begin)?JSON.parse(old.split(begin)[1].split(end)[0].trim().slice(8,-3).trim()):null;let state:any=saved;
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
async function persist(){const prior=await fs.readFile(file,'utf8').catch(()=>''),clean=prior.includes(begin)?prior.slice(0,prior.indexOf(begin))+prior.slice(prior.indexOf(end)+end.length):prior;await fs.writeFile(file,clean.trimEnd()+'\n\n'+begin+'\n```json\n'+JSON.stringify(state,null,2)+'\n```\n'+end+'\n',{mode:0o600});}
async function api(p:string,method='GET',data?:unknown){const r=await fetch('http://127.0.0.1:4000/v1'+p,{method,headers:{Authorization:'Bearer '+state.users.manager.token,Origin:'http://www.localhost:3001','Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});const body=await r.json();assert.ok(r.ok,body.error?.message||r.status);return body;}
try{
 const action=process.argv[2];
 if(action==='setup'){
  assert.equal(saved,null);state={marker:'cards-browser-'+Date.now(),users:{},archive:await digest()};await persist();
  for(const [key,permissions] of Object.entries({manager:['cards.view','cards.manage'],viewer:['cards.view']})){
   const id=randomUUID(),role=randomUUID(),password=randomBytes(24).toString('base64url'),secret=generateSecret(),token=randomBytes(32).toString('base64url'),email=state.marker+'-'+key+'@example.invalid';state.users[key]={id,role,password,secret,email,token};await persist();
   await db.query('insert into users(id,email,name,password_hash,email_verified_at,mfa_enabled,mfa_secret) values($1,$2,$3,$4,now(),true,$5)',[id,email,'Local Card '+key,await hash(password,{memoryCost:19456,timeCost:2,parallelism:1}),encrypt(secret)]);
   await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)',[role,state.marker+'-'+key,permissions]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,role]);await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '4 hours',now()+interval '4 hours',true)",[id,createHash('sha256').update(token).digest('hex')]);
  }
  console.log(JSON.stringify({ready:true,credentials:'private local development file'}));
 }else if(action==='inspect'){
  const rows=(await db.query('select id,card_id,designation,active,version,scan_count,first_scanned_at from id_cards where created_by=$1 order by created_at',[state.users.manager.id])).rows;
  console.log(JSON.stringify({cards:rows,archiveUnchanged:JSON.stringify(await digest())===JSON.stringify(state.archive)}));
 }else if(action==='stale'||action==='scan'||action==='activate'||action==='deactivate'){
  const [row]=(await db.query('select id,token from id_cards where created_by=$1 order by created_at desc limit 1',[state.users.manager.id])).rows;assert.ok(row);const c=(await api('/admin/id-cards/'+row.id)).card;
  if(action==='stale')await api('/admin/id-cards/'+row.id,'PATCH',{cardId:c.cardId,designation:'Research Associate, updated',version:c.version});
  else if(action==='scan'){const r=await fetch('http://127.0.0.1:4000/v1/cards/verify/'+row.token);assert.equal(r.status,200);}
  else await api('/admin/id-cards/'+row.id+'/status','POST',{active:action==='activate',version:c.version,reason:'Local browser state verification'});
  console.log(JSON.stringify({applied:action}));
 }else if(action==='security'){
  const id=state.users.manager.id,email=state.users.manager.email;
  const messages=(await db.query('select kind,sent_at is not null as delivered from email_outbox where "to"=$1 order by created_at',[email])).rows;
  const recognition=(await db.query('select count(*)::int sessions,count(browser_key_hash)::int recognised_sessions,count(distinct browser_key_hash)::int browsers from sessions where user_id=$1',[id])).rows[0];
  console.log(JSON.stringify({messages,recognition,archiveUnchanged:JSON.stringify(await digest())===JSON.stringify(state.archive)}));
 }else if(action==='cleanup'){
  assert.ok(state);const ids=Object.values(state.users).map((u:any)=>u.id);await db.query('delete from id_cards where created_by=any($1::uuid[])',[ids]);for(const user of Object.values(state.users) as any[]){await db.query('delete from users where id=$1',[user.id]);await db.query('delete from platform_roles where id=$1',[user.role]);}await db.query('delete from email_outbox where "to" like $1',[state.marker+'%']);const prior=await fs.readFile(file,'utf8');await fs.writeFile(file,prior.slice(0,prior.indexOf(begin))+prior.slice(prior.indexOf(end)+end.length),{mode:0o600});assert.deepEqual(await digest(),state.archive);console.log(JSON.stringify({cleaned:true,archiveRows:state.archive.n,archiveUnchanged:true}));
 }else throw Error('Choose setup, inspect, stale, scan, activate, deactivate or cleanup');
}finally{await db.end();}
