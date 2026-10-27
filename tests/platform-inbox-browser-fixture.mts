import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import path from 'node:path';
import fs from 'node:fs/promises';
const require=createRequire(path.resolve('package.json')),{Pool}=require('pg'),{hash}=require('@node-rs/argon2'),{generateSecret}=require('otplib');
const {encrypt}=await import(path.resolve('src/server/crypto.ts'));
const url=new URL(process.env.DATABASE_URL!);assert.equal(url.hostname,'127.0.0.1');assert.equal(url.port,'5433');assert.equal(url.pathname,'/psf_platform_v1');assert.match(process.env.SMTP_URL||'',/localhost:1025|127\.0\.0\.1:1025/);assert.ok(!process.env.RESEND_API_KEY);
const db=new Pool({connectionString:process.env.DATABASE_OWNER_URL||process.env.DATABASE_URL}),file=path.resolve('dev-accounts.local.md'),begin='<!-- PSF-INBOX-BROWSER-START -->',end='<!-- PSF-INBOX-BROWSER-END -->';
const old=await fs.readFile(file,'utf8').catch(()=>''),saved=old.includes(begin)?JSON.parse(old.split(begin)[1].split(end)[0].trim().slice(8,-3).trim()):null;let state:any=saved;
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
async function persist(){const prior=await fs.readFile(file,'utf8').catch(()=>''),clean=prior.includes(begin)?prior.slice(0,prior.indexOf(begin))+prior.slice(prior.indexOf(end)+end.length):prior;await fs.writeFile(file,clean.trimEnd()+'\n\n'+begin+'\n```json\n'+JSON.stringify(state,null,2)+'\n```\n'+end+'\n',{mode:0o600});}
try{
 const action=process.argv[2];
 if(action==='setup'){
  assert.equal(saved,null);state={marker:'inbox-browser-'+Date.now(),users:{},archive:await digest()};state.senderEmail=state.marker+'@example.invalid';await persist();
  for(const [key,permissions] of Object.entries({manager:['inbox.view','inbox.manage'],viewer:['inbox.view']})){
   const id=randomUUID(),role=randomUUID(),password=randomBytes(24).toString('base64url'),secret=generateSecret(),token=randomBytes(32).toString('base64url'),email=state.marker+'-'+key+'@example.invalid';state.users[key]={id,role,password,secret,email,token};await persist();
   await db.query('insert into users(id,email,name,password_hash,email_verified_at,mfa_enabled,mfa_secret) values($1,$2,$3,$4,now(),true,$5)',[id,email,'Local Inbox '+key,await hash(password,{memoryCost:19456,timeCost:2,parallelism:1}),encrypt(secret)]);
   await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)',[role,state.marker+'-'+key,permissions]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,role]);await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '4 hours',now()+interval '4 hours',true)",[id,createHash('sha256').update(token).digest('hex')]);
  }
  console.log(JSON.stringify({ready:true,credentials:'private local development file'}));
 }else if(action==='inspect'){
  const rows=(await db.query('select id,source,subject,status,version,acknowledgement_state from inbox_threads where email=$1 order by created_at',[state.senderEmail])).rows;
  console.log(JSON.stringify({threads:rows,archiveUnchanged:JSON.stringify(await digest())===JSON.stringify(state.archive)}));
 }else if(action==='stale'){
  const [row]=(await db.query('select id,version from inbox_threads where email=$1 order by created_at desc limit 1',[state.senderEmail])).rows;assert.ok(row);
  const r=await fetch('http://127.0.0.1:4000/v1/admin/inbox/'+row.id,{method:'POST',headers:{Authorization:'Bearer '+state.users.manager.token,Origin:'http://www.localhost:3001','Content-Type':'application/json'},body:JSON.stringify({action:'note',version:row.version,text:'A colleague saved a concurrent note for browser QA.',requestId:randomUUID()})});assert.equal(r.status,200);console.log(JSON.stringify({applied:true}));
 }else if(action==='cleanup'){
  assert.ok(state);const rows=(await db.query('select id,attachment_id from inbox_threads where email=$1',[state.senderEmail])).rows;
  await db.query('delete from notifications where href=ANY($1::text[])',[rows.map((row:any)=>'/admin/inbox/'+row.id)]);
  for(const row of rows){await db.query('delete from inbox_threads where id=$1',[row.id]);if(row.attachment_id){const {MEDIA_DIR}=await import(path.resolve('src/server/media.ts'));await db.query('delete from private_files where id=$1',[row.attachment_id]);await fs.rm(path.join(MEDIA_DIR,'documents',row.attachment_id),{recursive:true,force:true});}}
  for(const u of Object.values(state.users) as any[]){await db.query('delete from users where id=$1',[u.id]);await db.query('delete from platform_roles where id=$1',[u.role]);}await db.query('delete from email_outbox where "to" like $1',[state.marker+'%']);const prior=await fs.readFile(file,'utf8');await fs.writeFile(file,prior.slice(0,prior.indexOf(begin))+prior.slice(prior.indexOf(end)+end.length),{mode:0o600});assert.deepEqual(await digest(),state.archive);console.log(JSON.stringify({cleaned:true,archiveRows:state.archive.n,archiveUnchanged:true}));
 }else throw Error('Choose setup, inspect, stale or cleanup');
}finally{await db.end();}
