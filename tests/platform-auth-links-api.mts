/** Password-reset inspection is read-only; final reset remains atomic. Local data only. */
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg'),{hash}=require('../backend/node_modules/@node-rs/argon2');
const url=new URL(process.env.DATABASE_URL!);assert.ok(['localhost','127.0.0.1'].includes(url.hostname)&&url.port==='5433'&&url.pathname==='/psf_platform_v1');
const base=process.env.QA_API_BASE||'http://localhost:4000';assert.ok(['http://localhost:4000','http://127.0.0.1:4000'].includes(base));
const db=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000});await db.connect();
const marker='auth-links-'+Date.now(),ids:string[]=[],emails:string[]=[],sha=(v:string)=>createHash('sha256').update(v).digest('hex');
const ip='127.69.'+(1+randomBytes(1)[0]%254)+'.'+(1+randomBytes(1)[0]%254),rateIp='127.70.'+(1+randomBytes(1)[0]%254)+'.'+(1+randomBytes(1)[0]%254);
let checks=0;
const archive=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
const before=await archive();assert.equal(before.n,421);
async function req(path:string,expected:number,data?:unknown,options:{origin?:string;ip?:string;method?:string}={}){
 const response=await fetch(base+'/v1'+path,{method:options.method||'POST',signal:AbortSignal.timeout(25000),headers:{Origin:options.origin??'http://www.localhost:3001','x-forwarded-for':options.ip||ip,...(data!==undefined?{'Content-Type':'application/json'}:{})},body:data===undefined?undefined:JSON.stringify(data)});
 const result=await response.json().catch(()=>null);assert.equal(response.status,expected,path+': '+result?.error?.message);checks++;
 if(result){assert.ok(!emails.some(e=>JSON.stringify(result).includes(e)));checks++;}return {response,data:result};
}
async function person(passwordHash:string,status='active'){
 const email=marker+'-'+ids.length+'@example.invalid';emails.push(email);
 const row=(await db.query('insert into users(email,password_hash,name,status,email_verified_at) values($1,$2,$3,$4,now()) returning id',[email,passwordHash,'Local reset fixture',status])).rows[0];ids.push(row.id);return row.id as string;
}
async function tokenFor(id:string,kind='reset_password',expires=new Date(Date.now()+3600000),used:Date|null=null){
 const value=randomBytes(32).toString('base64url');await db.query('insert into auth_tokens(user_id,kind,token_hash,expires_at,used_at) values($1,$2,$3,$4,$5)',[id,kind,sha(value),expires,used]);return value;
}
try{
 const originalHash=await hash('Testing'+randomBytes(20).toString('hex')+'8'),user=await person(originalHash),token=await tokenFor(user);
 const session=randomBytes(32).toString('base64url');await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[user,sha(session)]);
 const state=async()=>(await db.query('select u.password_hash,t.used_at,(select revoked_at from sessions where token_hash=$2) revoked_at from users u join auth_tokens t on t.user_id=u.id where u.id=$1 and t.token_hash=$3',[user,sha(session),sha(token)])).rows[0];
 const initial=await state();
 for(let i=0;i<2;i++){
  const inspected=await req('/auth/reset/inspect',200,{token});assert.deepEqual(inspected.data,{valid:true});assert.match(inspected.response.headers.get('cache-control')||'',/no-store/);assert.equal(inspected.response.headers.get('referrer-policy'),'no-referrer');checks+=3;
 }
 assert.deepEqual(await state(),initial);assert.equal((await db.query('select count(*)::int n from email_outbox where "to"=any($1::text[])',[emails])).rows[0].n,0);checks+=2;
 for(const value of ['', 'short', 'a'.repeat(101), 'a'.repeat(40)+'?', '<script>'+ 'a'.repeat(40)]){
  const rejected=await req('/auth/reset/inspect',400,{token:value});assert.equal(rejected.data.error.field,'token');assert.ok(!/Too small|Too big|expected string/i.test(rejected.data.error.message));checks+=2;
 }
 const nonexistent=randomBytes(32).toString('base64url'),expired=await tokenFor(user,'reset_password',new Date(Date.now()-1000)),used=await tokenFor(user,'reset_password',new Date(Date.now()+3600000),new Date()),wrongKind=await tokenFor(user,'verify_email');
 for(const value of [nonexistent,expired,used,wrongKind]){const result=await req('/auth/reset/inspect',400,{token:value});assert.equal(result.data.error.code,'reset_link_unavailable');checks++;}
 for(const restriction of [{status:'suspended',until:new Date(Date.now()+3600000)},{status:'suspended',until:null},{status:'banned',until:null}]){
  await db.query('update users set status=$1,suspended_until=$2 where id=$3',[restriction.status,restriction.until,user]);await req('/auth/reset/inspect',400,{token});
 }
 await db.query("update users set status='suspended',suspended_until=now()-interval '1 second' where id=$1",[user]);
 await req('/auth/reset/inspect',200,{token});
 await db.query("update users set status='active',suspended_until=null where id=$1",[user]);
 for(const passwordHash of ['!invited','!']){const disabled=await person(passwordHash),disabledToken=await tokenFor(disabled);await req('/auth/reset/inspect',400,{token:disabledToken});}
 await req('/auth/reset/inspect',403,{token},{origin:'https://evil.example'});
 await req('/auth/reset/inspect',405,undefined,{method:'GET'});
 const oversized=await req('/auth/reset/inspect',413,{token,extra:'x'.repeat(2200)});assert.equal(oversized.data.error.code,'too_large');checks++;
 await req('/auth/reset/inspect',400,{token,unknown:true});
 for(const path of ['/auth/invitation','/auth/invitation/request']){
  const result=await req(path,400,path.endsWith('/request')?{token:''}:{action:'inspect',token:''});assert.ok(!/Too small|expected string/i.test(result.data.error.message));checks++;
 }
 for(const password of ['short','abcdefghijklm','1234567890123']){const weak=await req('/auth/reset',400,{token,password});assert.equal(weak.data.error.field,'password');assert.deepEqual(await state(),initial);checks+=2;}
 await req('/auth/reset/inspect',200,{token});
 // A link can expire after inspection. The final request must recheck it.
 const raceToken=await tokenFor(user);await req('/auth/reset/inspect',200,{token:raceToken});await db.query('update auth_tokens set expires_at=now()-interval \'1 second\' where token_hash=$1',[sha(raceToken)]);const stale=await req('/auth/reset',400,{token:raceToken,password:'Testing'+randomBytes(20).toString('hex')+'9'});assert.equal(stale.data.error.code,'reset_link_unavailable');checks++;
 const nextPassword='Testing'+randomBytes(20).toString('hex')+'9';
 const simultaneous=await Promise.all([1,2].map(()=>fetch(base+'/v1/auth/reset',{method:'POST',signal:AbortSignal.timeout(25000),headers:{Origin:'http://www.localhost:3001','x-forwarded-for':ip,'Content-Type':'application/json'},body:JSON.stringify({token,password:nextPassword})})));
 assert.deepEqual(simultaneous.map(r=>r.status).sort(),[200,400]);checks++;
 await req('/auth/reset/inspect',400,{token});const changed=await state();assert.notEqual(changed.password_hash,initial.password_hash);assert.ok(changed.used_at);assert.ok(changed.revoked_at);checks+=3;
 assert.equal((await db.query('select count(*)::int n from email_outbox where "to"=$1 and kind=\'password_changed\'',[emails[0]])).rows[0].n,1);checks++;
 for(let i=0;i<30;i++)await req('/auth/reset/inspect',400,{token:nonexistent},{ip:rateIp});await req('/auth/reset/inspect',429,{token:nonexistent},{ip:rateIp});
 const audits=(await db.query('select before,"after",url from audit_log where target_id=any($1::text[])',[ids])).rows;assert.ok(!JSON.stringify(audits).includes(token));checks++;
 assert.deepEqual(await archive(),before);checks++;
 const result={schemaVersion:1,journeyId:'identity.password-reset',observedAt:new Date().toISOString(),environment:'isolated-local-production-api',status:'verified',passed:true,checks,archiveRowsUnchanged:421,productionChanged:false,coverage:['token shape/unknown/expiry/used/wrong-purpose denial','read-only repeated inspection without identity, token consumption, session or email mutation','suspended/deactivated/banned and invitation-only account denial','same-origin and method/body limits','separate bounded rate limit','final expiry recheck and concurrent single-use reset','all sessions revoked and one security notice','no raw token in audit projections']};
 await fs.writeFile('../docs/platform-v1/auth-links-api-verification.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{
 await db.query('delete from email_outbox where "to"=any($1::text[])',[emails]);for(const id of ids)await db.query('delete from users where id=$1',[id]);await db.end();
}
