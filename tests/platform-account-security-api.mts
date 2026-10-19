/** Account-security acceptance against the isolated local database only. */
import assert from 'node:assert/strict';
import { randomBytes, createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { encrypt, signValue } from '../backend/src/server/crypto.ts';
import { hashPassword } from '../backend/src/server/password.ts';
const require = createRequire(import.meta.url), { Client } = require('../backend/node_modules/pg'), { generateSecret, generate } = require('../backend/node_modules/otplib');
const url = new URL(process.env.DATABASE_URL!);
assert.ok(['localhost','127.0.0.1'].includes(url.hostname) && url.port==='5433' && url.pathname==='/psf_platform_v1');
const db = new Client({connectionString:process.env.DATABASE_URL}); await db.connect();
const marker='account-security-'+Date.now(), ids:string[]=[], emails:string[]=[], hashes:string[]=[];
let checks=0;
const sha=(v:string)=>createHash('sha256').update(v).digest('hex');
async function request(path:string,status:number,token='',method='POST',body?:unknown,origin='http://www.localhost:3001'){
 const response=await fetch('http://localhost:4000/v1'+path,{method,headers:{Origin:origin,'Content-Type':'application/json','x-forwarded-for':'127.78.'+(checks%250+1)+'.1',...(token?(origin==='http://www.localhost:3001'?{Authorization:'Bearer '+token}:{Cookie:'psf_session='+token}):{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});
 const data=await response.json();assert.equal(response.status,status,`${method} ${path}: ${data.error?.message||response.status}`);checks++;return {data,response};
}
async function session(id:string){const token=randomBytes(32).toString('base64url');await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,sha(token)]);return token;}
async function fixture(mfa=false,admin=false){
 const email=marker+'-'+ids.length+'@example.invalid',password='Valid'+randomBytes(18).toString('hex')+'7',secret=generateSecret();emails.push(email);
 const row=(await db.query('insert into users(email,name,password_hash,password_changed_at,email_verified_at,mfa_enabled,mfa_secret) values($1,$2,$3,now(),now(),$4,$5) returning id',[email,'Local security fixture',await hashPassword(password),mfa,mfa?encrypt(secret):null])).rows[0];ids.push(row.id);
 if(admin)await db.query("insert into user_roles(user_id,role) values($1,'super_admin')",[row.id]);
 return {id:row.id,email,password,secret,token:await session(row.id)};
}
const nextEmail=(label:string)=>{const email=marker+'-'+label+'@example.invalid';emails.push(email);return email;};
async function code(email:string){const body=(await db.query("select body from email_outbox where \"to\"=$1 and kind='email_change_otp' order by created_at desc limit 1",[email])).rows[0]?.body;assert.ok(body);checks++;return body.match(/code is (\d{6})/)[1];}
async function digest(){return (await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];}
const before=await digest();
try{
 const user=await fixture(), other=await fixture(), target=nextEmail('verified');
 await request('/auth/email',401,'','POST',{email:target,password:user.password});
 await request('/auth/email',403,user.token,'POST',{email:target,password:user.password},'https://untrusted.invalid');
 await request('/auth/email',400,user.token,'POST',{email:target,password:'wrong'});
 await request('/auth/email',400,user.token,'POST',{email:user.email,password:user.password});
 const started=(await request('/auth/email',202,user.token,'POST',{email:target,password:user.password})).data;
 assert.equal((await request('/auth/me',200,user.token,'GET')).data.user.email,user.email);checks++;
 const otp=await code(target), pending=(await db.query('select * from email_changes where user_id=$1',[user.id])).rows[0];
 assert.notEqual(pending.code_hash,otp);assert.equal(pending.token_hash,sha(started.challenge));checks+=2;
 await request('/auth/email',429,user.token,'POST',{email:target,password:user.password});
 await request('/auth/email',400,other.token,'PATCH',{challenge:started.challenge,code:otp});
 const otherDevice=await session(user.id);
 await request('/auth/email',400,otherDevice,'PATCH',{challenge:started.challenge,code:otp});
 const oldReset=randomBytes(32).toString('base64url');await db.query("insert into auth_tokens(user_id,kind,token_hash,expires_at) values($1,'reset_password',$2,now()+interval '1 hour')",[user.id,sha(oldReset)]);
 await request('/auth/email',400,user.token,'PATCH',{challenge:started.challenge,code:otp==='000000'?'111111':'000000'});
 assert.equal((await db.query('select attempts from email_changes where user_id=$1',[user.id])).rows[0].attempts,1);checks++;
 const exported=(await request('/me/export',200,user.token,'GET')).data;
 assert.equal(exported.emailChanges[0].requestedEmail,target);assert.ok(!JSON.stringify(exported).includes(pending.code_hash));checks+=2;
 const concurrent=await Promise.all([1,2].map(()=>fetch('http://localhost:4000/v1/auth/email',{method:'PATCH',headers:{Origin:'http://www.localhost:3001','Content-Type':'application/json',Authorization:'Bearer '+user.token},body:JSON.stringify({challenge:started.challenge,code:otp})})));
 assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,400]);checks++;
 assert.equal((await request('/auth/me',200,user.token,'GET')).data.user.email,target);checks++;
 await request('/me/export',401,otherDevice,'GET');
 await request('/auth/reset',400,'','POST',{token:oldReset,password:'Valid'+randomBytes(18).toString('hex')+'9'});
 assert.equal((await db.query('select * from email_changes where user_id=$1',[user.id])).rowCount,0);checks++;
 assert.equal((await db.query("select id from email_outbox where \"to\"=any($1) and kind='email_changed'",[[user.email,target]])).rowCount,2);checks++;
 await request('/auth/login',401,'','POST',{email:user.email,password:user.password});
 await request('/auth/login',200,'','POST',{email:target,password:user.password});

 const attempts=await fixture(), attemptTarget=nextEmail('attempts');
 const a=(await request('/auth/email',202,attempts.token,'POST',{email:attemptTarget,password:attempts.password})).data, aCode=await code(attemptTarget);
 for(let i=0;i<5;i++)await request('/auth/email',400,attempts.token,'PATCH',{challenge:a.challenge,code:aCode==='000000'?'111111':'000000'});
 await request('/auth/email',400,attempts.token,'PATCH',{challenge:a.challenge,code:aCode});
 assert.equal((await db.query('select attempts from email_changes where user_id=$1',[attempts.id])).rows[0].attempts,5);checks++;
 await db.query("update email_changes set last_sent_at=now()-interval '61 seconds' where user_id=$1",[attempts.id]);
 const a2=(await request('/auth/email',202,attempts.token,'POST',{email:attemptTarget,password:attempts.password})).data;
 await request('/auth/email',400,attempts.token,'PATCH',{challenge:a.challenge,code:aCode});
 await db.query("update email_changes set expires_at=now()-interval '1 second' where user_id=$1",[attempts.id]);
 await request('/auth/email',400,attempts.token,'PATCH',{challenge:a2.challenge,code:await code(attemptTarget)});
 await request('/auth/email',200,attempts.token,'DELETE',{challenge:a2.challenge});
 assert.equal((await db.query('select id from email_changes where user_id=$1',[attempts.id])).rowCount,0);checks++;

 const unavailable=await fixture();
 const exists=(await request('/auth/email',202,unavailable.token,'POST',{email:target,password:unavailable.password})).data;
 await request('/auth/email',400,unavailable.token,'PATCH',{challenge:exists.challenge,code:'000000'});
 assert.equal((await db.query('select id from email_changes where user_id=$1',[unavailable.id])).rowCount,0);checks++;
 const banned=nextEmail('blocked'),blockedHash=signValue('blocked-email',banned);hashes.push(blockedHash);
 await db.query('insert into blocked_emails(email_hash,reason) values($1,$2)',[blockedHash,'Disposable local fixture']);
 await request('/auth/email',202,unavailable.token,'POST',{email:banned,password:unavailable.password});
 assert.equal((await db.query('select id from email_changes where user_id=$1',[unavailable.id])).rowCount,0);checks++;

 const secure=await fixture(true), secureTarget=nextEmail('secure');
 await request('/auth/email',400,secure.token,'POST',{email:secureTarget,password:secure.password});
 const secureRequest=(await request('/auth/email',202,secure.token,'POST',{email:secureTarget,password:secure.password,code:await generate({secret:secure.secret})})).data;
 const pendingCode=await code(secureTarget),newPassword='Changed'+randomBytes(18).toString('hex')+'3';
 const staleDevice=await session(secure.id);
 await request('/auth/password',400,secure.token,'POST',{current:'wrong',next:newPassword});
 await request('/auth/password',400,secure.token,'POST',{current:secure.password,next:'short'});
 await request('/auth/password',200,secure.token,'POST',{current:secure.password,next:newPassword});
 await request('/auth/email',400,secure.token,'PATCH',{challenge:secureRequest.challenge,code:pendingCode});
 await request('/me/export',401,staleDevice,'GET');
 assert.equal((await db.query("select id from email_outbox where \"to\"=$1 and kind='password_changed'",[secure.email])).rowCount,1);checks++;
 await request('/auth/mfa/disable',400,secure.token,'POST',{password:'wrong',code:await generate({secret:secure.secret})});
 const backup='12345-abcde-12345-abcde';await db.query('insert into mfa_recovery_codes(user_id,code_hash) values($1,$2)',[secure.id,signValue('mfa-recovery',secure.id+':'+backup.replaceAll('-',''))]);
 const device=await session(secure.id);
 await request('/auth/mfa/disable',200,secure.token,'POST',{password:newPassword,code:await generate({secret:secure.secret})});
 assert.equal((await request('/auth/me',200,secure.token,'GET')).data.user.mfaEnabled,false);checks++;
 await request('/me/export',401,device,'GET');
 assert.equal((await db.query('select id from mfa_recovery_codes where user_id=$1',[secure.id])).rowCount,0);checks++;
 assert.equal((await db.query("select id from email_outbox where \"to\"=$1 and kind='mfa_changed'",[secure.email])).rowCount,1);checks++;
 const admin=await fixture(true,true);await request('/auth/mfa/disable',403,admin.token,'POST',{password:admin.password,code:await generate({secret:admin.secret})});
 assert.deepEqual(await digest(),before);checks++;
 const receipt={passed:true,checks,archiveRowsUnchanged:before.n,archiveChecksumUnchanged:true,checkedAt:new Date().toISOString(),coverage:['current password and MFA','CSRF and anonymous denial','email remains unchanged until verified','session-bound OTP','five committed failed attempts','expiry, replacement and replay denial','concurrent verification single-use','existing and blocked addresses','hashed codes','private data export','old/new address notices','other-session and reset-token revocation','password change invalidates pending email','optional MFA disable, mandatory denial and recovery invalidation']};
 await writeFile('/tmp/psf-account-security-results.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{
 for(const id of ids)await db.query('delete from users where id=$1',[id]);
 for(const email of emails)await db.query('delete from email_outbox where "to"=$1',[email]);
 for(const hash of hashes)await db.query('delete from blocked_emails where email_hash=$1',[hash]);
 await db.end();
}
