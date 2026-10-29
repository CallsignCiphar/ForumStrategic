import {cleanupTestMailpit} from './test-mailpit-cleanup.mts';
/** Isolated sign-in lockout and production challenge contract tests; never against production. */
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
import {encrypt,signValue} from '../backend/src/server/crypto.ts';
import {hashPassword} from '../backend/src/server/password.ts';
import {checkLoginChallenge,recordLoginFailure} from '../backend/src/server/login-security.ts';
import {pool} from '../backend/src/db/client.ts';
const url=new URL(process.env.DATABASE_URL!);assert.ok(['localhost','127.0.0.1'].includes(url.hostname)&&url.port==='5433'&&url.pathname==='/psf_platform_v1');
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg'),{generateSecret,generate}=require('../backend/node_modules/otplib');
const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();
const apiBase=process.env.PSF_TEST_API_URL||'http://localhost:4000';
assert.ok(['http://localhost:4000','http://127.0.0.1:4010','http://localhost:4011'].includes(apiBase),'Use only the named local login test server.');
const challengeToken=process.env.PSF_TEST_CHALLENGE_TOKEN;
const marker='login-'+Date.now(),users:{id:string;email:string;password:string;secret:string}[]=[];
let checks=0,call=0;
async function fixture(mfa=false){const email=marker+'-'+users.length+'@example.invalid',password='Safe'+randomBytes(18).toString('hex')+'9',secret=generateSecret();const {id}=(await db.query('insert into users(email,password_hash,name,mfa_enabled,mfa_secret,email_verified_at) values($1,$2,$3,$4,$5,now()) returning id',[email,await hashPassword(password),'Local login fixture',mfa,mfa?encrypt(secret):null])).rows[0];const u={id,email,password,secret};users.push(u);return u;}
async function login(user:{email:string},password:string,status:number,code?:string,ip?:string){
 const r=await fetch(apiBase+'/v1/auth/login',{method:'POST',headers:{Origin:'http://www.localhost:3001','Content-Type':'application/json','x-forwarded-for':ip??('127.79.'+(++call%250+1)+'.1')},body:JSON.stringify({email:user.email,password,code,...challengeToken?{challengeToken}:{}})});const data=await r.json();assert.equal(r.status,status,data.error?.message);checks++;return {r,data};
}
const archive=async()=> (await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];const before=await archive();
const originalFetch=globalThis.fetch,originalEnv=process.env.NODE_ENV,originalKey=process.env.TURNSTILE_SECRET_KEY;
try{
 const plain=await fixture();
 for(let i=0;i<5;i++)await login(plain,'wrong',401);
 const locked=(await db.query('select failed_logins,locked_until,login_failure_window_at from users where id=$1',[plain.id])).rows[0];
 assert.equal(locked.failed_logins,5);assert.ok(locked.locked_until.getTime()-Date.now()<=900000&&locked.locked_until.getTime()-Date.now()>890000);checks+=2;
 await login(plain,plain.password,423);await login(plain,'wrong',423);await login(plain,'wrong',423,'000000');
 const again=(await db.query('select failed_logins,locked_until from users where id=$1',[plain.id])).rows[0];assert.equal(again.failed_logins,5);assert.equal(again.locked_until.getTime(),locked.locked_until.getTime());checks+=2;
 assert.equal((await db.query("select id from email_outbox where \"to\"=$1 and kind='account_locked'",[plain.email])).rowCount,1);checks++;
 await db.query("update users set locked_until=now()-interval '1 second',login_failure_window_at=now()-interval '16 minutes' where id=$1",[plain.id]);
 await login(plain,'wrong',401);assert.equal((await db.query('select failed_logins from users where id=$1',[plain.id])).rows[0].failed_logins,1);checks++;
 await login(plain,plain.password,200);assert.equal((await db.query('select failed_logins from users where id=$1',[plain.id])).rows[0].failed_logins,0);checks++;
 const concurrent=await fixture();await Promise.all(Array.from({length:5},()=>login(concurrent,'wrong',401)));
 assert.equal((await db.query('select failed_logins from users where id=$1',[concurrent.id])).rows[0].failed_logins,5);checks++;
 assert.equal((await db.query("select id from email_outbox where \"to\"=$1 and kind='account_locked'",[concurrent.email])).rowCount,1);checks++;
 const secure=await fixture(true);for(let i=0;i<5;i++)await login(secure,'wrong',401);
 await login(secure,secure.password,423);await login(secure,'wrong',423,await generate({secret:secure.secret}));
 await login(secure,secure.password,200,await generate({secret:secure.secret}));
 assert.equal((await db.query('select locked_until from users where id=$1',[secure.id])).rows[0].locked_until,null);checks++;
 const backup=randomBytes(10).toString('hex').match(/.{1,5}/g)!.join('-');
 await db.query('insert into mfa_recovery_codes(user_id,code_hash) values($1,$2)',[secure.id,signValue('mfa-recovery',secure.id+':'+backup.replaceAll('-',''))]);
 await db.query("update users set locked_until=now()+interval '15 minutes',failed_logins=5,login_failure_window_at=now() where id=$1",[secure.id]);
 await login(secure,secure.password,200,backup);await login(secure,secure.password,401,backup);
 const unknown={email:marker+'-missing@example.invalid'};const missing=await login(unknown,'wrong',401);assert.equal(missing.data.error.message,'Email or password is incorrect.');checks++;
 const throttleIp='127.80.'+randomBytes(1)[0]+'.1';for(let i=0;i<10;i++)await login(unknown,'wrong',401,undefined,throttleIp);await login(unknown,'wrong',429,undefined,throttleIp);
 // Test the existing Turnstile verification contract without sending any test token externally.
 process.env.NODE_ENV='production';delete process.env.TURNSTILE_SECRET_KEY;
 await assert.rejects(checkLoginChallenge('127.81.0.1',2),e=>(e as any).code==='challenge_required');checks++;
 await assert.rejects(checkLoginChallenge('127.81.0.1',2,'test-token'),e=>(e as any).code==='verification_unavailable');checks++;
 process.env.TURNSTILE_SECRET_KEY='local-contract-test-only';
 globalThis.fetch=async(input,init)=>{assert.equal(String(input),'https://challenges.cloudflare.com/turnstile/v0/siteverify');assert.equal(init?.method,'POST');return Response.json({success:true,hostname:'www.localhost',action:'login'});};
 await checkLoginChallenge('127.81.0.1',2,'test-token');checks++;
 globalThis.fetch=async()=>Response.json({success:true,hostname:'untrusted.invalid',action:'login'});
 await assert.rejects(checkLoginChallenge('127.81.0.1',2,'test-token'));checks++;
 globalThis.fetch=async()=>Response.json({success:true,hostname:'www.localhost',action:'signup'});
 await assert.rejects(checkLoginChallenge('127.81.0.1',2,'test-token'));checks++;
 globalThis.fetch=async()=>{throw new Error('simulated provider outage');};
 await assert.rejects(checkLoginChallenge('127.81.0.1',2,'test-token'),e=>(e as any).code==='verification_unavailable');checks++;
 await recordLoginFailure('127.81.0.2');await recordLoginFailure('127.81.0.2');
 await assert.rejects(checkLoginChallenge('127.81.0.2',0),e=>(e as any).code==='challenge_required');checks++;
 assert.deepEqual(await archive(),before);checks++;
 const receipt={passed:true,checks,archiveRowsUnchanged:before.n,archiveChecksumUnchanged:true,checkedAt:new Date().toISOString(),coverage:['5 failures within 15 minutes','fixed 15-minute lock, no extension','single lock notification','concurrent failure counters','expired window reset','password plus MFA/recovery lock recovery','single-use recovery','unknown account neutral error','IP rate limit','production challenge after account/IP failures','missing config, wrong hostname/action, outage fail closed'],providerNote:'Turnstile production contract uses a mocked vendor response locally; real provider configuration remains pending.'};
 await writeFile('/tmp/psf-login-results.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{
 globalThis.fetch=originalFetch;if(originalEnv===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=originalEnv;if(originalKey===undefined)delete process.env.TURNSTILE_SECRET_KEY;else process.env.TURNSTILE_SECRET_KEY=originalKey;
 await cleanupTestMailpit(users.map(u=>u.email));
 for(const u of users){await db.query('delete from users where id=$1',[u.id]);await db.query('delete from email_outbox where "to"=$1',[u.email]);}
 await db.end();await pool.end();
}
