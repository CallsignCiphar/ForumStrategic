import assert from 'node:assert/strict';
import {EditorialFixture,cleanupTestNotifications} from './editorial-fixture.mts';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
const require=createRequire(path.resolve('package.json')),{Pool}=require('pg');
const address=new URL(process.env.DATABASE_URL!);assert.equal(address.hostname,'127.0.0.1');assert.equal(address.port,'5433');assert.equal(address.pathname,'/psf_platform_v1');assert.match(process.env.SMTP_URL||'',/localhost:1025|127\.0\.0\.1:1025/);
const db=new Pool({connectionString:process.env.DATABASE_URL}),marker='notifications-'+Date.now(),userIds:string[]=[],roleIds:string[]=[],submissions:string[]=[];let checks=0;
const service=await import(path.resolve('src/server/notifications.ts')),storage=await import(path.resolve('src/db/client.ts'));
const resources=new EditorialFixture(db,marker);
const oldSettings=(await db.query("select * from platform_settings where key='research'")).rows[0];
const baseline=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];const before=await baseline();
type User={id:string;token:string;email:string;role:string};
async function fixture(permissions:string[]):Promise<User>{const id=randomUUID(),token=randomBytes(32).toString('base64url'),role=randomUUID(),email=marker+'-'+id+'@example.invalid';userIds.push(id);roleIds.push(role);await db.query('insert into users(id,email,password_hash,name,email_verified_at,mfa_enabled) values($1,$2,$3,$4,now(),true)',[id,email,'!','Private notification fixture']);await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)',[role,marker+'-'+id,permissions]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,role]);await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,createHash('sha256').update(token).digest('hex')]);return {id,role,token,email};}
async function api(p:string,status:number,u?:User,method='GET',body?:unknown){const res=await fetch('http://localhost:4000/v1'+p,{method,headers:{Origin:'http://www.localhost:3001',...u?{Authorization:'Bearer '+u.token}:{},'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(30000)});const result=await res.json();assert.equal(res.status,status,`${method} ${p}: ${JSON.stringify(result).slice(0,400)}`);checks++;return result;}
async function notice(u:User,patch:Partial<Parameters<typeof service.notify>[1]>={}){return storage.db.transaction(tx=>service.notify(tx,{userId:u.id,kind:'qa_notice',category:'submissions',title:'A local workflow update',body:'The local fixture checks delivery preferences and access restrictions.',href:'/portal/notifications',dedupeKey:randomUUID(),...patch}));}
try{
 const author=await fixture(['articles.submit','research.submit','articles.view_all','articles.decide']),other=await fixture(['articles.submit']),reviewer=await fixture(['research.review']),editor=await fixture(['research.view_all','research.assign','research.screen']),owner=await fixture(['settings.manage']);await db.query("insert into user_roles(user_id,role) values($1,'super_admin')",[owner.id]);
 await api('/me/notifications',401);await api('/me/notifications/preferences',401);await api('/admin/settings/research',401);await api('/admin/settings/research',403,author);await api('/admin/settings/research',403,editor);
 await db.query('update users set mfa_enabled=false where id=$1',[editor.id]);await api('/me/notifications',403,editor);await api('/me/export',403,editor);await api('/me/files',403,editor,'POST',{});await db.query('update users set mfa_enabled=true where id=$1',[editor.id]);
 const empty=await api('/me/notifications',200,author);assert.equal(empty.total,0);assert.equal(empty.unread,0);checks+=2;
 const pref=await api('/me/notifications/preferences',200,author);assert.deepEqual(pref.mandatory,['account','security']);assert.equal(pref.email.submissions,true);checks+=2;
 await api('/me/notifications/preferences',400,author,'PUT',{version:pref.version,email:{...pref.email,security:false},dailyDigest:false});
 await api('/me/notifications/preferences',400,author,'PUT',{version:pref.version,email:pref.email,dailyDigest:false,mandatory:[]});
 const change={version:pref.version,email:{...pref.email,reviews:false},dailyDigest:true};
 const attempts=await Promise.all([1,2].map(()=>fetch('http://localhost:4000/v1/me/notifications/preferences',{method:'PUT',headers:{Origin:'http://www.localhost:3001',Authorization:'Bearer '+author.token,'Content-Type':'application/json'},body:JSON.stringify(change)})));assert.deepEqual(attempts.map(r=>r.status).sort(),[200,409]);checks++;
 const duplicateKey=randomUUID();const duplicates=await Promise.all([1,2].map(()=>notice(author,{dedupeKey:duplicateKey,category:'editorial',permission:'articles.decide'})));assert.equal(duplicates.filter(Boolean).length,1);checks++;
 const optional=await notice(author,{category:'reviews',title:'Optional review update'});assert.equal(optional!.emailState,'none');checks++;
 const account=await notice(author,{category:'account',title:'Required account update'});assert.equal(account!.emailState,'queued');checks++;
 assert.equal((await db.query('select count(*)::int n from email_outbox where recipient_id=$1 and $2=any(notification_ids)',[author.id,optional!.id])).rows[0].n,0);checks++;
 const stranger=await notice(other,{title:'Other user private update'});const list=await api('/me/notifications',200,author);assert.equal(list.total,3);assert.ok(!JSON.stringify(list).includes('Other user private'));checks+=2;
 const unread=await api('/me/notifications?state=unread&category=reviews',200,author);assert.equal(unread.items.length,1);checks++;
 await api('/me/notifications',404,author,'PATCH',{action:'read',ids:[stranger!.id],read:true});
 await api('/me/notifications',200,author,'PATCH',{action:'read',ids:[optional!.id],read:true});assert.equal((await api('/me/notifications?state=unread&category=reviews',200,author)).total,0);checks++;
 await api('/me/notifications',200,author,'PATCH',{action:'read',ids:[optional!.id],read:false});
 const csrf=await fetch('http://localhost:4000/v1/me/notifications',{method:'PATCH',headers:{Cookie:'psf_session='+author.token,Origin:'https://foreign.example','Content-Type':'application/json'},body:JSON.stringify({action:'read_all',before:new Date().toISOString()})});assert.equal(csrf.status,403);checks++;
 const cut=new Date().toISOString();const newer=await notice(author,{title:'Newer update'});await db.query("update notifications set created_at=$1::timestamptz+interval '1 minute' where id=$2",[cut,newer!.id]);await api('/me/notifications',200,author,'PATCH',{action:'read_all',before:cut});assert.equal((await db.query('select read_at from notifications where id=$1',[newer!.id])).rows[0].read_at,null);checks++;
 await assert.rejects(()=>notice(author,{href:'https://foreign.example'}));checks++;
 await api('/me/notifications?category=unknown',400,author);
 const otherPref=await api('/me/notifications/preferences',200,other);assert.equal(otherPref.canDigest,false);checks++;await api('/me/notifications/preferences',400,other,'PUT',{version:otherPref.version,email:otherPref.email,dailyDigest:true});
 // Digests use the PKT boundary, survive retries and honour changed preferences before sending.
 const digestId=duplicates.find(Boolean)!.id;await db.query("update notifications set created_at='2099-06-01T02:59:00Z' where id=$1",[digestId]);await db.query("update notifications set email_state='none' where user_id=$1 and id<>$2",[author.id,digestId]);
 await service.queueNotificationDigests(new Date('2099-06-01T02:59:30Z'));assert.equal((await db.query('select email_state from notifications where id=$1',[digestId])).rows[0].email_state,'pending');checks++;
 await service.queueNotificationDigests(new Date('2099-06-01T03:00:00Z'));await service.queueNotificationDigests(new Date('2099-06-01T03:01:00Z'));assert.equal((await db.query('select count(*)::int n from email_outbox where recipient_id=$1 and $2=any(notification_ids)',[author.id,digestId])).rows[0].n,1);checks++;
 assert.ok(await service.resolveNotificationEmail(author.id,[digestId]));checks++;
 const p2=await api('/me/notifications/preferences',200,author);await api('/me/notifications/preferences',200,author,'PUT',{version:p2.version,email:{...p2.email,editorial:false},dailyDigest:false});assert.equal(await service.resolveNotificationEmail(author.id,[digestId]),null);assert.ok(await service.resolveNotificationEmail(author.id,[account!.id]));checks+=2;
 const staff=await notice(editor,{category:'editorial',permission:'research.assign',href:'/admin/research',title:'Staff-only notice'});assert.ok((await api('/me/notifications',200,editor)).items.some((n:any)=>n.id===staff!.id));checks++;
 await db.query('delete from platform_role_grants where user_id=$1',[editor.id]);assert.equal((await api('/me/notifications',200,editor)).items.some((n:any)=>n.id===staff!.id),false);assert.equal(await service.resolveNotificationEmail(editor.id,[staff!.id]),null);checks+=2;
 await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[editor.id,editor.role]);
 // Research settings cannot weaken peer-review safeguards; defaults affect real new invitations.
 const conf=await api('/admin/settings/research',200,owner);await api('/admin/settings/research',400,owner,'PUT',{version:conf.version,settings:{...conf.settings,reviewers:1},reason:'Attempt to weaken independent review.'});await api('/admin/settings/research',400,owner,'PUT',{version:conf.version,settings:{...conf.settings,issn:'1234-5678'},reason:'An invalid ISSN must never be stored.'});await api('/admin/settings/research',400,owner,'PUT',{version:conf.version,settings:{...conf.settings,licenceLabel:'Unsupported',licenceUrl:'javascript:alert(1)'},reason:'Unsafe licence links must never be stored.'});
 const saved=await api('/admin/settings/research',200,owner,'PUT',{version:conf.version,settings:{...conf.settings,reviewDueDays:14},reason:'Verify the local default review deadline integration.'});assert.equal(saved.settings.reviewDueDays,14);checks++;
 await api('/admin/settings/research',409,owner,'PUT',{version:conf.version,settings:conf.settings,reason:'This stale edit should not overwrite settings.'});
 const s=(await api('/submissions',201,author,'POST',await resources.input(author,'Research paper',{title:'Local notification review fixture'}))).submission;submissions.push(s.id);await api('/submissions/'+s.id+'/actions',200,author,'POST',{action:'submit',declaration:true});const assignment=(await api('/submissions/'+s.id+'/reviewers',201,editor,'POST',{reviewerId:reviewer.id})).assignment;assert.ok(Math.abs((new Date(assignment.dueAt).getTime()-Date.now())/86400000-14)<.02);checks++;
 const invites=await api('/me/notifications?category=reviews',200,reviewer);assert.equal(invites.items.length,1);checks++;assert.equal((await api('/staff/reviewers',200,editor)).defaultDueDays,14);checks++;
 await db.query("update submission_versions set metadata=jsonb_set(coalesce(metadata,'{}'::jsonb),'{details}',jsonb_build_object('coauthors',jsonb_build_array(jsonb_build_object('email',$1::text)))) where submission_id=$2",[reviewer.email,s.id]);assert.equal((await api('/me/notifications',200,reviewer)).total,0);assert.equal(await service.resolveNotificationEmail(reviewer.id,invites.items.map((n:any)=>n.id)),null);checks+=2;
 await api('/reviews/'+assignment.id,404,reviewer);await api('/reviews/'+assignment.id,404,reviewer,'POST',{action:'accept',declaration:true});await api('/submissions/'+s.id,404,reviewer);
 const exported=await api('/me/export',200,reviewer);assert.equal(exported.notifications.length,0);checks++;
 await api('/submissions/'+s.id+'/reviewers/'+assignment.id+'/remind',409,editor,'POST',{});
 await db.query("update submission_versions set metadata=jsonb_set(metadata,'{details}','{}'::jsonb) where submission_id=$1",[s.id]);await db.query("update review_assignments set created_at=now()-interval '6 days' where id=$1",[assignment.id]);assert.equal((await api('/me/notifications',200,reviewer)).total,0);checks++;
 // Real local SMTP delivery and delivery-time suppression, with no external provider.
 const mail=await import(path.resolve('src/server/mail.ts'));
 const actual=await notice(other,{category:'account',kind:'qa_delivery',title:marker+' mandatory delivery'});
 const delivered=(await db.query('select id from email_outbox where recipient_id=$1 and $2=any(notification_ids)',[other.id,actual!.id])).rows[0];await mail.deliverQueuedEmail(delivered.id);
 assert.ok((await db.query('select sent_at from email_outbox where id=$1',[delivered.id])).rows[0].sent_at);checks++;
 const mailbox=await (await fetch('http://localhost:8025/api/v1/search?query='+encodeURIComponent('to:'+other.email))).json();assert.ok(mailbox.messages.some((m:any)=>m.Subject===marker+' mandatory delivery'));checks++;
 const suppress=await notice(other,{category:'submissions',kind:'qa_suppressed',title:marker+' suppressed delivery'});const queued=(await db.query('select id from email_outbox where recipient_id=$1 and $2=any(notification_ids)',[other.id,suppress!.id])).rows[0];
 const current=await api('/me/notifications/preferences',200,other);await api('/me/notifications/preferences',200,other,'PUT',{version:current.version,email:{...current.email,submissions:false},dailyDigest:false});await mail.deliverQueuedEmail(queued.id);
 assert.equal((await db.query('select provider_id from email_outbox where id=$1',[queued.id])).rows[0].provider_id,'suppressed');checks++;
 const afterMail=await (await fetch('http://localhost:8025/api/v1/search?query='+encodeURIComponent('to:'+other.email))).json();assert.ok(!afterMail.messages.some((m:any)=>m.Subject===marker+' suppressed delivery'));checks++;
 // Fresh access is also enforced by write operations.
 await db.query('update sessions set revoked_at=now() where user_id=$1',[other.id]);await api('/me/notifications',401,other);await api('/me/notifications',401,other,'PATCH',{action:'read',ids:[stranger!.id],read:true});
 assert.deepEqual(await baseline(),before);checks++;
 const receipt={at:new Date().toISOString(),passed:checks,archiveRows:before.n,archiveChecksumUnchanged:true,productionChanged:false,scope:'Local notifications, preferences, PKT digest, recipient isolation, revoked access, anonymous-review conflict/expiry, mandatory account mail, CSRF and research settings/default deadlines.'};await fs.writeFile('../docs/platform-v1/notifications-verification.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt,null,2));
}finally{
 await cleanupTestNotifications(db,submissions);
 for(const id of submissions)await db.query('delete from submissions where id=$1',[id]);
 if(oldSettings)await db.query("update platform_settings set value=$1,version=$2,updated_by=$3,updated_at=$4 where key='research'",[oldSettings.value,oldSettings.version,oldSettings.updated_by,oldSettings.updated_at]);else await db.query("delete from platform_settings where key='research'");
 for(const id of userIds){await db.query('delete from sessions where user_id=$1',[id]);await db.query('delete from platform_role_grants where user_id=$1',[id]);await db.query('delete from users where id=$1',[id]);}
 for(const id of roleIds)await db.query('delete from platform_roles where id=$1',[id]);await db.query('delete from email_outbox where "to" like $1',[marker+'%']);await resources.cleanup();await db.end();await storage.pool.end();await resources.close();
}
