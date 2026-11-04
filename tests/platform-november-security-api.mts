/** Actual API regressions; disposable, loopback-only database. Never a production seeder. */
import assert from 'node:assert/strict';
import { randomBytes, createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import { encrypt, signValue } from '../backend/src/server/crypto.ts';
const require = createRequire(new URL('../backend/package.json',import.meta.url));
const {Client} = require('pg'), {hash} = require('@node-rs/argon2'), {generate,generateSecret} = require('otplib');
const url = new URL(process.env.DATABASE_OWNER_URL!);
assert.equal(url.hostname,'127.0.0.1'); assert.equal(url.port,'15433'); assert.equal(url.pathname,'/psf_platform_v1');
const db = new Client({connectionString:url.href}); await db.connect();
const base='http://127.0.0.1:4000/v1', marker='nov-security-'+Date.now(), ids:string[]=[], secrets:string[]=[];
let checks=0, sequence=0;
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
const original=(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
assert.equal(original.n,421);
async function req(path:string,status:number,{data,cookie='',bearer='',origin='http://www.localhost:3001',headers={}}:{data?:unknown;cookie?:string;bearer?:string;origin?:string;headers?:Record<string,string>}={}){
 const response=await fetch(base+path,{method:data===undefined?'GET':'POST',signal:AbortSignal.timeout(25000),headers:{Origin:origin,'User-Agent':'Mozilla/5.0 (Macintosh) Chrome/132.0.0.0 Safari/537.36','x-forwarded-for':`127.79.${Math.floor(++sequence/250)+1}.${sequence%250+1}`,...data===undefined?{}:{'Content-Type':'application/json'},...cookie?{Cookie:cookie}:{},...bearer?{Authorization:'Bearer '+bearer}:{},...headers},body:data===undefined?undefined:JSON.stringify(data)});
 const result=await response.json();assert.equal(response.status,status,`${path}: ${result.error?.code} ${result.error?.message}`);checks++;
 return {response,result,cookies:response.headers.getSetCookie().map((v:string)=>v.split(';')[0])};
}
async function person(role='super_admin'){
 const email=marker+'-'+ids.length+'@example.invalid',password='Qa'+randomBytes(24).toString('hex')+'7',secret=generateSecret();
 const row=(await db.query('insert into users(email,password_hash,name,email_verified_at,mfa_enabled,mfa_secret) values($1,$2,$3,now(),true,$4) returning id',[email,await hash(password),'Disposable security fixture',encrypt(secret)])).rows[0];ids.push(row.id);secrets.push(password,secret);
 if(role!=='reader')await db.query('insert into user_roles(user_id,role) values($1,$2)',[row.id,role]);
 const session=randomBytes(32).toString('base64url');await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[row.id,sha(session)]);
 return {id:row.id,email,password,secret,session,code:()=>generate({secret})};
}
function cookieNamed(cookies:string[],name:string){const result=cookies.find(v=>v.startsWith(name+'='));assert.ok(result,name+' issued');checks++;secrets.push(result.slice(name.length+1));return result;}
async function security(){return (await req('/admin/settings/security',200,{bearer:admin.session})).result;}
let admin:any, policy:any;
try{
 admin=await person();const other=await person('reader');policy=await security();assert.equal(policy.value.trustedDeviceDays,2);checks++;
 await req('/auth/trusted-devices',401);await req('/auth/trusted-devices',401,{data:{all:true}});
 await req('/auth/trusted-devices',403,{cookie:'psf_session='+admin.session,data:{all:true},origin:'https://evil.example'});
 await req('/admin/reauth',403,{bearer:other.session,data:{action:'settings:maintenance',password:other.password,code:await other.code()}});
 await req('/auth/login',401,{data:{email:admin.email,password:admin.password}});
 const first=await req('/auth/login',200,{data:{email:admin.email,password:admin.password,code:await admin.code()}});
 const trust=cookieNamed(first.cookies,'psf_trusted_device'),session=cookieNamed(first.cookies,'psf_session');
 const device=(await db.query('select * from trusted_devices where user_id=$1',[admin.id])).rows[0];
 assert.equal(device.token_hash,sha(trust.split('=')[1]));assert.ok(device.expires_at-device.created_at<=172801000&&device.expires_at-device.created_at>=172799000);checks+=2;
 assert.match(first.response.headers.get('cache-control')||'',/no-store/);checks++;
 await req('/auth/logout',200,{cookie:session+'; '+trust,data:{}});
 const repeated=await req('/auth/login',200,{cookie:trust,data:{email:admin.email,password:admin.password}});
 const nextSession=cookieNamed(repeated.cookies,'psf_session');assert.ok(!repeated.cookies.some(v=>v.startsWith('psf_trusted_device=')));checks++;
 assert.equal((await db.query('select expires_at from trusted_devices where id=$1',[device.id])).rows[0].expires_at.toISOString(),device.expires_at.toISOString());checks++;
 const listed=(await req('/auth/trusted-devices',200,{cookie:nextSession+'; '+trust})).result;
 assert.equal(listed.devices[0].current,true);assert.ok(!JSON.stringify(listed).includes(device.token_hash));checks+=2;
 await req('/auth/login',401,{cookie:trust,data:{email:admin.email,password:'wrong'}});
 await req('/auth/login',401,{data:{email:admin.email,password:admin.password}});
 await req('/auth/login',401,{cookie:trust+'; '+trust,data:{email:admin.email,password:admin.password}});
 await req('/auth/login',401,{cookie:trust,headers:{'User-Agent':'Mozilla/5.0 Firefox/130.0 Windows'},data:{email:admin.email,password:admin.password}});
 await req('/auth/login',401,{cookie:trust,data:{email:other.email,password:other.password}});
 const reused=await req('/auth/login',401,{cookie:trust,data:{email:admin.email,password:admin.password,code:await admin.code()}});assert.equal(reused.result.error.code,'mfa_invalid');checks++;
 await req('/auth/trusted-devices',404,{bearer:other.session,data:{id:device.id}});
 await db.query("insert into platform_settings(key,value) values('security',$1) on conflict(key) do update set value=excluded.value",[{...policy.value,trustedDeviceDays:0}]);
 await req('/auth/login',401,{cookie:trust,data:{email:admin.email,password:admin.password}});
 await db.query("update platform_settings set value=$1 where key='security'",[{...policy.value,trustedDeviceDays:1}]);
 await db.query("update trusted_devices set created_at=now()-interval '25 hours' where id=$1",[device.id]);
 await req('/auth/login',401,{cookie:trust,data:{email:admin.email,password:admin.password}});
 await db.query("update platform_settings set value=$1 where key='security'",[policy.value]);
 await db.query("update trusted_devices set created_at=now()-interval '2 days 1 minute' where id=$1",[device.id]);
 await req('/auth/login',401,{cookie:trust,data:{email:admin.email,password:admin.password}});
 await db.query("update trusted_devices set created_at=now(),expires_at=now()+interval '2 days' where id=$1",[device.id]);
 await db.query('update users set status_version=status_version+1 where id=$1',[admin.id]);
 await req('/auth/login',401,{cookie:trust,data:{email:admin.email,password:admin.password}});
 // A second independent actor proves revocation, without resetting any real replay ledger.
 const revokee=await person();const revLogin=await req('/auth/login',200,{data:{email:revokee.email,password:revokee.password,code:await revokee.code()}});
 const revTrust=cookieNamed(revLogin.cookies,'psf_trusted_device'),revSession=cookieNamed(revLogin.cookies,'psf_session');
 await req('/auth/trusted-devices',200,{cookie:revSession+'; '+revTrust,data:{all:true}});
 assert.equal((await req('/auth/me',200,{cookie:revSession})).result.user,null);checks++;
 await req('/auth/login',401,{cookie:revTrust,data:{email:revokee.email,password:revokee.password}});
 // Concurrent consumption permits one password+authenticator success, never two.
 const concurrent=await person();const code=await concurrent.code();
 const results=await Promise.all([1,2].map(()=>fetch(base+'/auth/login',{method:'POST',signal:AbortSignal.timeout(25000),headers:{Origin:'http://www.localhost:3001','Content-Type':'application/json','x-forwarded-for':'127.80.1.'+(++sequence%240+1)},body:JSON.stringify({email:concurrent.email,password:concurrent.password,code})})));
 assert.deepEqual(results.map(r=>r.status).sort(),[200,401]);checks++;
 const recovery=await person(),recoveryCode=randomBytes(10).toString('hex').match(/.{1,5}/g)!.join('-');
 await db.query('insert into mfa_recovery_codes(user_id,code_hash) values($1,$2)',[recovery.id,signValue('mfa-recovery',recovery.id+':'+recoveryCode.replaceAll('-',''))]);
 const recovered=await req('/auth/login',200,{data:{email:recovery.email,password:recovery.password,code:recoveryCode}});
 assert.ok(!recovered.cookies.some(v=>v.startsWith('psf_trusted_device=')));assert.equal((await db.query('select count(*)::int n from trusted_devices where user_id=$1',[recovery.id])).rows[0].n,0);checks+=2;
 await req('/auth/login',401,{data:{email:recovery.email,password:recovery.password,code:recoveryCode}});
 // Trusted-device login cannot mint or replace sensitive-action proof without fresh MFA.
 const step=await person();const stepPolicy=(await req('/admin/settings/security',200,{bearer:step.session})).result;
 const change={version:stepPolicy.version,value:stepPolicy.value,reason:'Isolated real API sensitive-action regression'};
 async function save(proof?:string,token=step.session,value=change){const response=await fetch(base+'/admin/settings/security',{method:'PUT',signal:AbortSignal.timeout(25000),headers:{Authorization:'Bearer '+token,Origin:'http://www.localhost:3001','Content-Type':'application/json',...proof?{'X-PSF-Reauth':proof}:{}},body:JSON.stringify(value)});return {status:response.status,data:await response.json()};}
 assert.equal((await save()).data.error.code,'reauth_required');checks++;
 await req('/admin/reauth',400,{bearer:step.session,data:{action:'settings:security',password:'wrong',code:await step.code()}});
 const proof=(await req('/admin/reauth',200,{bearer:step.session,data:{action:'settings:security',password:step.password,code:await step.code()}})).result;
 secrets.push(proof.token);assert.ok(new Date(proof.expiresAt).getTime()-Date.now()<=300000);checks++;
 assert.equal((await save(proof.token,admin.session)).status,403);checks++;
 const maintenance=await fetch(base+'/admin/settings/maintenance',{method:'PUT',headers:{Authorization:'Bearer '+step.session,Origin:'http://www.localhost:3001','Content-Type':'application/json','X-PSF-Reauth':proof.token},body:JSON.stringify({version:1,value:{enabled:false,title:'Temporarily unavailable',message:'Disposable QA maintenance setting for a denial test.',retryAfterMinutes:10},reason:change.reason})});assert.equal(maintenance.status,403);checks++;
 assert.equal((await save(proof.token)).status,200);checks++;
 const updated=(await req('/admin/settings/security',200,{bearer:step.session})).result;
 const second=await save(proof.token,step.session,{...change,version:updated.version});assert.equal(second.data.error.code,'reauth_required');checks++;
 await req('/admin/reauth',400,{bearer:step.session,data:{action:'settings:security',password:step.password,code:await step.code()}});
 // Expiry is evaluated at execution; simulate expiry of an independently created proof in the local fixture only.
 const expiry=await person();const expires=(await req('/admin/reauth',200,{bearer:expiry.session,data:{action:'settings:security',password:expiry.password,code:await expiry.code()}})).result;
 await db.query("update reauthentications set expires_at=now()-interval '1 second' where token_hash=$1",[sha(expires.token)]);
 assert.equal((await save(expires.token,expiry.session,{...change,version:updated.version})).status,403);checks++;
 const audit=(await db.query('select "before","after",url from audit_log where actor_id=any($1::uuid[])',[ids])).rows;
 for(const secret of secrets)assert.ok(!JSON.stringify(audit).includes(secret));checks++;
 const after=(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];assert.deepEqual(after,original);checks++;
 const receipt={observedAt:new Date().toISOString(),environment:'separate-loopback-QA',passed:true,checks,archiveRowsUnchanged:421,coverage:['two-day default and fixed non-sliding expiry','password mandatory; device/account/browser-family binding; malformed/duplicate cookie denial','immediate disable/shorter policy','security-revision invalidation','device revocation ends associated sessions','recovery codes single-use and cannot issue trust','concurrent TOTP single-use','sensitive-action fresh password/TOTP and permission checks','session/action-bound single-use proof; expiry and replay denial','no credentials in audit','all421 archive rows unchanged'],productionChanged:false,stagingChanged:false};
 await fs.writeFile(new URL('../docs/platform-november-2026/SECURITY-API-VERIFICATION.json',import.meta.url),JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{
 if(policy)await db.query("update platform_settings set value=$1 where key='security'",[policy.value]);
 await db.query('delete from email_outbox where "to" like $1',[marker+'%']);
 for(const id of ids)await db.query('delete from users where id=$1',[id]);
 await db.end();
}
