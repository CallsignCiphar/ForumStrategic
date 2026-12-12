/** Contributor-portal notifications exclude staff notices; the admin panel still sees both. Owned disposable database only. */
import assert from 'node:assert/strict';
import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(path.resolve('package.json'));
const {Pool}=require('pg');
assertIsolatedPlatformTarget(process.env.DATABASE_URL);
const db=new Pool({connectionString:process.env.DATABASE_URL});
const id=randomUUID(),token=randomBytes(32).toString('base64url'),marker='notice-surface-'+Date.now();let checks=0;
async function get(p:string){const r=await fetch('http://localhost:4000/v1'+p,{headers:{Origin:'http://www.localhost:3001',Authorization:'Bearer '+token}});assert.equal(r.status,200,p);checks++;return r.json();}
try{
 await db.query('insert into users(id,email,password_hash,name,email_verified_at,mfa_enabled) values($1,$2,$3,$4,now(),true)',[id,marker+'@example.invalid','!','Notice surface tester']);
 const role=(await db.query("select id from platform_roles where key='admin' limit 1")).rows[0];
 await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,role.id]);
 await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,createHash('sha256').update(token).digest('hex')]);
 for(const [kind,href] of [['t-portal','/portal/articles'],['t-admin','/admin/articles']])await db.query("insert into notifications(user_id,kind,category,title,body,href,dedupe_key) values($1,$2,'submissions',$2,'Body',$3,$2)",[id,kind,href]);
 const all=await get('/me/notifications');assert.deepEqual(all.items.map((i:any)=>i.href).sort(),['/admin/articles','/portal/articles']);checks++;
 const portal=await get('/me/notifications?surface=portal');assert.deepEqual(portal.items.map((i:any)=>i.href),['/portal/articles']);assert.equal(portal.total,1);assert.equal(portal.unread,1);checks+=3;
 console.log(JSON.stringify({passed:true,checks}));
}finally{await db.query('delete from notifications where user_id=$1',[id]);await db.query('delete from sessions where user_id=$1',[id]);await db.query('delete from platform_role_grants where user_id=$1',[id]);await db.query('delete from users where id=$1',[id]);await db.end();}
