/** Current account-password contract, using one disposable existing QA identity only. */
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
import {cleanupTestMailpit} from './test-mailpit-cleanup.mts';
import {encrypt} from '../backend/src/server/crypto';
assertIsolatedPlatformTarget(process.env.DATABASE_URL);
const require=createRequire(new URL('../backend/package.json',import.meta.url));
const {Client}=require('pg'),{hash,verify}=require('@node-rs/argon2'),{generateSecret,generate}=require('otplib');
const db=new Client({connectionString:process.env.DATABASE_OWNER_URL});await db.connect();
const marker='nov-account-password-'+Date.now(),email=marker+'@example.invalid',password='Qa'+randomBytes(24).toString('hex')+'7',next='Qa'+randomBytes(24).toString('hex')+'8',secret=generateSecret();
const sessionCookie=process.env.NODE_ENV==='production'?(process.env.COOKIE_DOMAIN?'__Secure-psf_session':'__Host-psf_session'):'psf_session',trustedCookie=process.env.NODE_ENV==='production'?'__Host-psf_trusted_device':'psf_trusted_device';
const sha=(value:string)=>createHash('sha256').update(value).digest('hex'),base='http://127.0.0.1:4000/v1';let checks=0,sequence=0,userId:string|undefined,receipt:any;
function eq(actual:unknown,expected:unknown){assert.deepEqual(actual,expected);checks++;}
function yes(actual:unknown,reason:string){assert.ok(actual,reason);checks++;}
async function fingerprint(){return(await db.query("select (select count(*)::int from posts where source='archive') articles,(select md5(string_agg(row_to_json(p)::text,'' order by id)) from posts p where source='archive') archive,(select md5(coalesce(string_agg(row_to_json(c)::text,'' order by id),'')) from id_cards c) cards,(select md5(coalesce(string_agg(row_to_json(u)::text,'' order by id),'')) from (select id,email,name,password_hash,password_changed_at,mfa_enabled,mfa_secret,status,deleted_at from users where id is distinct from $1)u) identities",[userId||null])).rows[0];}
const before=await fingerprint();eq(before.articles,421);
async function req(route:string,status:number,data?:unknown,cookie='',origin='http://www.localhost:3001'){
 const response=await fetch(base+route,{method:data===undefined?'GET':'POST',signal:AbortSignal.timeout(30000),headers:{Origin:origin,'User-Agent':'Mozilla/5.0 Chrome/132.0.0.0','x-forwarded-for':'127.89.1.'+(++sequence),...(data===undefined?{}:{'Content-Type':'application/json'}),...(cookie?{Cookie:cookie}:{})},body:data===undefined?undefined:JSON.stringify(data)});
 const value=await response.json();eq(response.status,status);return{value,response};
}
try{
 const row=(await db.query('insert into users(email,name,password_hash,password_changed_at,email_verified_at,mfa_enabled,mfa_secret) values($1,$2,$3,now(),now(),true,$4) returning id,password_hash,mfa_secret',[email,'Disposable account UI fixture',await hash(password),encrypt(secret)])).rows[0];userId=row.id;
 const other=randomBytes(32).toString('base64url'),reset=randomBytes(32).toString('base64url');
 await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[userId,sha(other)]);
 await db.query("insert into auth_tokens(user_id,kind,token_hash,expires_at) values($1,'reset_password',$2,now()+interval '1 hour')",[userId,sha(reset)]);
 const logged=await req('/auth/login',200,{email,password,code:await generate({secret})});
 const cookies=logged.response.headers.getSetCookie().map((value:string)=>value.split(';')[0]),current=cookies.find((value:string)=>value.startsWith(sessionCookie+'=')),trust=cookies.find((value:string)=>value.startsWith(trustedCookie+'='));yes(current,'Actual sign-in issues a session');yes(trust,'Actual sign-in issues default two-day trust');
 eq((await db.query('select count(*)::int n from trusted_devices where user_id=$1 and revoked_at is null',[userId])).rows[0].n,1);
 await req('/auth/password',401,{current:password,next});
 await req('/auth/password',403,{current:password,next},current,'https://evil.example');
 eq((await req('/auth/password',400,{current:'wrong',next},current)).value.error.field,'current');
 eq((await req('/auth/password',400,{current:password,next:'short'},current)).value.error.field,'next');
 eq((await req('/auth/password',400,{current:password,next:password},current)).value.error.field,'next');
 eq((await db.query('select password_hash,mfa_secret from users where id=$1',[userId])).rows[0],{password_hash:row.password_hash,mfa_secret:row.mfa_secret});
 eq((await db.query('select used_at from auth_tokens where token_hash=$1',[sha(reset)])).rows[0].used_at,null);
 await req('/auth/password',200,{current:password,next},current);
 const changed=(await db.query('select password_hash,password_changed_at,mfa_enabled,mfa_secret from users where id=$1',[userId])).rows[0];yes(await verify(changed.password_hash,next),'New password hash verifies');eq(await verify(changed.password_hash,password),false);eq(changed.mfa_enabled,true);eq(changed.mfa_secret,row.mfa_secret);
 eq((await req('/auth/me',200,undefined,current)).value.user.id,userId);
 eq((await req('/auth/me',200,undefined,sessionCookie+'='+other)).value.user,null);
 eq((await db.query('select count(*)::int n from trusted_devices where user_id=$1 and revoked_at is null',[userId])).rows[0].n,0);
 yes((await db.query('select used_at from auth_tokens where token_hash=$1',[sha(reset)])).rows[0].used_at,'Old reset token invalidated');
 eq((await db.query("select count(*)::int n from email_outbox where \"to\"=$1 and kind='password_changed'",[email])).rows[0].n,1);
 const audit=JSON.stringify((await db.query("select * from audit_log where target_id=$1 and action='auth.password_changed'",[userId])).rows);yes(audit.includes('auth.password_changed'),'Password change audited');for(const value of [password,next,secret,current?.split('=')[1],trust?.split('=')[1],reset].filter(Boolean))yes(!audit.includes(value!),'Audit excludes credentials');
 eq(await fingerprint(),before);
 receipt={observedAt:new Date().toISOString(),passed:true,checks,authority:'Actual current isolated optimized API with disposable existing-account fixture, normal MFA sign-in, default trusted credential and password change',environment:'owned loopback QA; local mail catcher; production password-breach check receives only a random synthetic five-character hash prefix',coverage:['Anonymous and cross-origin denial','Current/short/reused password validation leaves credentials and reset token unchanged','Successful change verifies only the new password hash','Current session retained; other session revoked','All own trusted credentials and prior reset links revoked','MFA enabled flag and encrypted authenticator preserved','One security notice and credential-free audit','All421 archive rows, cards and original account authentication fingerprints unchanged'],limits:['Native new-password entry/submission is human-only and not claimed. Password dialog controls and layout have separate scoped browser proof. No real account or external email is changed.'],productionChanged:false,stagingChanged:false,indexing:false};
}finally{
 let cleanupError:unknown;try{await cleanupTestMailpit([email]);}catch(cause){cleanupError=cause;}
 await db.query('delete from email_outbox where "to"=$1',[email]);if(userId)await db.query('delete from users where id=$1',[userId]);eq(await fingerprint(),before);await db.end();
 const result=receipt&&!cleanupError?{...receipt,checks,cleanupVerified:true}:{observedAt:new Date().toISOString(),passed:false,checks,reason:cleanupError?'Disposable captured-mail cleanup failed':'API assertion failed; no acceptance established',productionChanged:false,stagingChanged:false};await fs.writeFile(new URL('../docs/platform-november-2026/ACCOUNT-PASSWORD-API-VERIFICATION.json',import.meta.url),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));if(cleanupError)throw cleanupError;
}
