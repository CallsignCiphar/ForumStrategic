/** Isolated local delivery QA: signed synthetic events and Mailpit; no external messages. */
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import {receiveResendWebhook,mailboxHash,purgeEmailFeedback} from '../backend/src/server/mail-feedback.ts';
import {deliverQueuedEmail} from '../backend/src/server/mail.ts';
import {pool} from '../backend/src/db/client.ts';
const require=createRequire(new URL('../backend/package.json',import.meta.url)),{Pool}=require('pg'),{Webhook}=require('svix');
const address=new URL(process.env.DATABASE_URL!);assert.equal(address.hostname,'127.0.0.1');assert.equal(address.port,'5433');assert.equal(address.pathname,'/psf_platform_v1');assert.ok(!process.env.RESEND_API_KEY);assert.match(process.env.SMTP_URL||'',/^(smtp:\/\/(localhost|127\.0\.0\.1):1025)/);
const env=await fs.readFile('/tmp/psf-mail-feedback.env','utf8'),secret=env.split(/\r?\n/).find(line=>line.startsWith('RESEND_WEBHOOK_SECRET='))?.slice('RESEND_WEBHOOK_SECRET='.length)||'';assert.match(secret,/^whsec_[A-Za-z0-9+/]+=*$/);process.env.RESEND_WEBHOOK_SECRET=secret;
const db=new Pool({connectionString:process.env.DATABASE_OWNER_URL}),marker='delivery-qa-'+Date.now(),users:any[]=[],mails:string[]=[],events:string[]=[],hashes:string[]=[],roles:string[]=[],threads:string[]=[],realFetch=globalThis.fetch;
let checks=0;const eq=(a:unknown,b:unknown,label='')=>{assert.deepEqual(a,b,label);checks++;},yes=(v:unknown,label='')=>{assert.ok(v,label);checks++;};
const archive=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0],original=await archive();
async function account(role='reader',mfa=true){const u={id:randomUUID(),email:marker+'-'+users.length+'@example.invalid',token:randomBytes(32).toString('base64url')};users.push(u);hashes.push(mailboxHash(u.email));await db.query("insert into users(id,email,name,password_hash,email_verified_at,mfa_enabled) values($1,$2,$3,'!',now(),$4)",[u.id,u.email,marker,mfa]);if(role==='super')await db.query("insert into user_roles(user_id,role) values($1,'super_admin')",[u.id]);if(role==='custom'){const id=randomUUID();roles.push(id);await db.query("insert into platform_roles(id,key,name,rank,permissions) values($1,$2,'Local mail settings',2,ARRAY['settings.manage'])",[id,marker]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[u.id,id]);}await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '2 hours',now()+interval '1 hour',true)",[u.id,createHash('sha256').update(u.token).digest('hex')]);return u;}
async function mail(to:string,provider='resend',accepted=true){const m={id:randomUUID(),providerId:randomUUID(),to};mails.push(m.id);hashes.push(mailboxHash(to));await db.query("insert into email_outbox(id,\"to\",kind,subject,body,provider,provider_id,sent_at,delivery_state,next_attempt_at) values($1,$2,$3,'PRIVATE SUBJECT','PRIVATE RESET TOKEN',$4,$5,$6,$7,now()+interval '1 hour')",[m.id,to,marker,provider,accepted?m.providerId:null,accepted?new Date():null,accepted?'accepted':'queued']);return m;}
const row=async(id:string)=>{const r=(await db.query('select * from email_outbox where id=$1',[id])).rows[0];return {...r,deliveryState:r.delivery_state,providerId:r.provider_id,sentAt:r.sent_at,deliveredAt:r.delivered_at,nextAttemptAt:r.next_attempt_at,lastError:r.last_error};};
const envelope=(m:any,type='email.delivered',time=Date.now()-60000,extra:any={})=>({type,created_at:new Date(time).toISOString(),data:{email_id:m.providerId,to:[m.to],from:'PSF <noreply@forumstrategic.com>',subject:'PRIVATE SUBJECT',...extra}});
function signed(value:any,opts:{id?:string;time?:number;secret?:string;raw?:string}={}){const id=opts.id||'msg_'+randomUUID().replaceAll('-','');if(!events.includes(id))events.push(id);const when=new Date(opts.time||Date.now()),raw=opts.raw??JSON.stringify(value);return {id,raw,headers:{'Content-Type':'application/json','svix-id':id,'svix-timestamp':String(Math.floor(when.getTime()/1000)),'svix-signature':new Webhook(opts.secret||secret).sign(id,when,raw)}};}
async function feedback(input:ReturnType<typeof signed>,expected=200,changes:Record<string,string>={}){const r=await realFetch('http://127.0.0.1:4000/v1/webhooks/resend',{method:'POST',headers:{...input.headers,...changes},body:input.raw}),j=await r.json();eq(r.status,expected,'signed feedback: '+j.error?.code);return j;}
async function api(path:string,status:number,u?:any,method='GET',body?:unknown){const r=await realFetch('http://127.0.0.1:4000/v1'+path,{method,headers:{...u?{Authorization:'Bearer '+u.token}:{},...body?{'Content-Type':'application/json'}:{}},body:body?JSON.stringify(body):undefined}),j=await r.json();eq(r.status,status,path+': '+j.error?.code);return j;}
async function due(m:any){await db.query("update email_outbox set next_attempt_at=now() where id=$1",[m.id]);}
try{
 const user=await account(),admin=await account('super'),noMfa=await account('super',false),custom=await account('custom');
 const m=await mail(user.email),event=signed(envelope(m));
 for(const headers of [{'svix-signature':''},{'svix-signature':'v1,invalid'},{'svix-id':'different'},{'svix-timestamp':'0'}])await feedback(event,400,headers);
 await feedback(signed(envelope(m),{secret:'whsec_'+randomBytes(32).toString('base64')}),400);await feedback(signed(envelope(m),{time:Date.now()-6*60000}),400);await feedback(signed(envelope(m),{time:Date.now()+6*60000}),400);
 await feedback({...event,raw:event.raw+' '},400);await feedback(event,415,{'Content-Type':'text/plain'});await feedback(signed({}, {raw:'x'.repeat(65537)}),413);await feedback(signed({}, {raw:'{broken'}),400);await feedback(signed({...envelope(m),created_at:'not a date'}),400);
 eq((await row(m.id)).deliveryState,'accepted');eq((await db.query('select count(*)::int n from email_log where event_id=any($1)',[events])).rows[0].n,0);
 const responses=await Promise.all([feedback(event),feedback(event)]);eq(responses.filter(r=>r.duplicate).length,1);eq((await row(m.id)).deliveryState,'delivered');yes((await row(m.id)).deliveredAt!==null);
 await feedback(signed(envelope(m,'email.bounced'),{id:event.id}),409);eq((await row(m.id)).deliveryState,'delivered');
 // Unknown provider messages cannot suppress a known user's address.
 const unknown=signed(envelope({...m,providerId:randomUUID()},'email.bounced',Date.now()-50000,{bounce:{type:'Permanent'}}));await feedback(unknown);eq((await db.query('select email_delivery_issue from users where id=$1',[user.id])).rows[0].email_delivery_issue,null);
 const wrong=await mail('unrelated-'+marker+'@example.invalid');await feedback(signed(envelope({...m,to:wrong.to},'email.bounced',Date.now()-50000,{bounce:{type:'Permanent'}})));eq((await row(m.id)).deliveryState,'delivered');
 // Temporary failure records feedback but does not create a permanent mailbox restriction.
 await feedback(signed(envelope(m,'email.bounced',Date.now()-45000,{bounce:{type:'Transient'}})));eq((await db.query('select count(*)::int n from email_suppressions where email_hash=$1 and active',[mailboxHash(user.email)])).rows[0].n,0);
 const bounce=signed(envelope(m,'email.bounced',Date.now()-40000,{bounce:{type:'Permanent',message:'PRIVATE REJECTION DETAILS'}}));await feedback(bounce);eq((await row(m.id)).deliveryState,'bounced');eq((await db.query('select email_delivery_issue from users where id=$1',[user.id])).rows[0].email_delivery_issue,'hard_bounce');
 await feedback(signed(envelope(m,'email.delivered',Date.now()-30000)));eq((await row(m.id)).deliveryState,'bounced');
 const blocked=await mail(user.email,'smtp',false);await due(blocked);await deliverQueuedEmail(blocked.id);eq((await row(blocked.id)).providerId,'suppressed');eq((await row(blocked.id)).deliveryState,'suppressed');
 // Suppression removal has its own signed, ordered lifecycle; it never revives previously suppressed mail.
 const removal=(at:number)=>({type:'suppression.removed',created_at:new Date(at).toISOString(),data:{email:user.email,origin:'manual'}});
 await feedback(signed(removal(Date.now()-50000)));eq((await db.query('select active from email_suppressions where email_hash=$1',[mailboxHash(user.email)])).rows[0].active,true);
 await feedback(signed(removal(Date.now()-20000)));eq((await db.query('select active from email_suppressions where email_hash=$1',[mailboxHash(user.email)])).rows[0].active,false);eq((await db.query('select email_delivery_issue from users where id=$1',[user.id])).rows[0].email_delivery_issue,null);eq((await row(blocked.id)).deliveryState,'suppressed');
 await feedback(signed(envelope(m,'email.bounced',Date.now()-40000,{bounce:{type:'Permanent'}})));eq((await db.query('select active from email_suppressions where email_hash=$1',[mailboxHash(user.email)])).rows[0].active,false);
 const resumed=await mail(user.email,'smtp',false);await due(resumed);await Promise.all([deliverQueuedEmail(resumed.id),deliverQueuedEmail(resumed.id)]);eq((await row(resumed.id)).deliveryState,'accepted');yes((await row(resumed.id)).sentAt);eq((await row(resumed.id)).deliveredAt,null);
 const mailbox=await realFetch('http://127.0.0.1:8025/api/v1/search?query='+encodeURIComponent('to:'+user.email));eq(mailbox.status,200);const received=await mailbox.json();eq(received.messages.filter((r:any)=>r.MessageID===resumed.id+'@forumstrategic.com').length,1,'one actual local SMTP message for concurrent attempts');
 const complaint=signed(envelope(m,'email.complained',Date.now()-10000));await feedback(complaint);eq((await row(m.id)).deliveryState,'complained');eq((await db.query('select email_delivery_issue from users where id=$1',[user.id])).rows[0].email_delivery_issue,'complaint');
 const me=await api('/auth/me',200,user);eq(me.user.emailDeliveryIssue,'complaint');eq(me.user.id,user.id,'mail failure does not revoke sign-in');
 const exported=await api('/me/export',200,user);yes(JSON.stringify(exported).includes('complaint'));
 // Email changes cannot leave a previous address's flag on the new mailbox.
 const changed=await account();await db.query('update email_outbox set "to"=$2 where id=$1',[wrong.id,changed.email]);await feedback(signed(envelope({...wrong,to:changed.email},'email.bounced',Date.now()-10000,{bounce:{type:'Permanent'}})));eq((await db.query('select email_delivery_issue from users where id=$1',[changed.id])).rows[0].email_delivery_issue,'hard_bounce');
 // Complete a real verified email change and preserve the old-address restriction.
 const nextEmail=marker+'-changed@example.invalid',password=randomBytes(24).toString('base64url');hashes.push(mailboxHash(nextEmail));
 await db.query('update users set password_hash=$2,mfa_enabled=false where id=$1',[changed.id,await require('@node-rs/argon2').hash(password)]);
 const begin=await api('/auth/email',202,changed,'POST',{email:nextEmail,password});
 const verification=(await db.query("select id,body from email_outbox where \"to\"=$1 and kind='email_change_otp' order by created_at desc limit 1",[nextEmail])).rows[0];mails.push(verification.id);const code=verification.body.match(/code is (\d{6})/)[1];
 await api('/auth/email',200,changed,'PATCH',{challenge:begin.challenge,code});
 const afterChange=await api('/auth/me',200,changed);eq(afterChange.user.email,nextEmail);eq(afterChange.user.emailDeliveryIssue,null);
 const changedMailIds=(await db.query('select id from email_outbox where \"to\"=$1',[nextEmail])).rows.map((r:any)=>r.id);mails.push(...changedMailIds);
 eq((await db.query('select active from email_suppressions where email_hash=$1',[mailboxHash(changed.email)])).rows[0].active,true);
 await feedback(signed(envelope({...wrong,to:changed.email},'email.bounced',Date.now()-5000,{bounce:{type:'Permanent'}})));eq((await db.query('select email_delivery_issue from users where id=$1',[changed.id])).rows[0].email_delivery_issue,null);
 const add={type:'suppression.added',created_at:new Date(Date.now()-1000).toISOString(),data:{email:nextEmail,origin:'manual'}};await feedback(signed(add));eq((await api('/auth/me',200,changed)).user.emailDeliveryIssue,'provider');
 // Feedback can arrive before the send API resolves: the private outbox tag matches it safely.
 const early=await mail(admin.email,'resend',false),newProvider=randomUUID();process.env.RESEND_API_KEY='re_local_test_only';let sendCalls=0;
 globalThis.fetch=async(input:any,init?:any)=>{
  if(String(input)!=='https://api.resend.com/emails')throw Error('Unexpected external request in local delivery test');sendCalls++;
  const payload=JSON.parse(init.body);eq(payload.tags,[{name:'psf_outbox_id',value:early.id}]);eq(init.headers['Idempotency-Key'],early.id);
  await feedback(signed(envelope({providerId:newProvider,to:admin.email},'email.delivered',Date.now()-1000,{tags:{psf_outbox_id:early.id}})));
  return Response.json({id:newProvider});
 };
 await due(early);await deliverQueuedEmail(early.id);eq(sendCalls,1);eq((await row(early.id)).deliveryState,'delivered');eq((await row(early.id)).providerId,newProvider);yes((await row(early.id)).deliveredAt);
 const failed=await mail(admin.email,'resend',false);globalThis.fetch=async()=>new Response('PRIVATE PROVIDER SECRET',{status:429});await due(failed);await deliverQueuedEmail(failed.id);const retry=await row(failed.id);eq(retry.attempts,1);eq(retry.deliveryState,'queued');yes(retry.nextAttemptAt>Date.now());yes(!retry.lastError.includes('PRIVATE'));yes(retry.lastError.includes('RESEND_429'));
 globalThis.fetch=realFetch;delete process.env.RESEND_API_KEY;
 // Unknown/tracking event content is neither retained nor actionable.
 const stale=signed(envelope(m,'email.bounced',Date.now()-91*86400000,{bounce:{type:'Permanent'}}));eq((await feedback(stale)).ignored,true);
 const tracking=signed(envelope(m,'email.opened'));eq((await feedback(tracking)).ignored,true);eq((await db.query('select count(*)::int n from email_log where event_id=$1',[tracking.id])).rows[0].n,0);
 const logged=(await db.query('select * from email_log where event_id=any($1)',[events])).rows;const serialized=JSON.stringify(logged);yes(!serialized.includes('PRIVATE SUBJECT'));yes(!serialized.includes('PRIVATE REJECTION'));yes(!serialized.includes(user.email));yes(logged.length>5);
 // Maintenance never blocks signature-authenticated feedback. Anonymous and ordinary staff cannot read diagnostics.
 const setting=(await db.query("select * from platform_settings where key='maintenance'")).rows[0];try{await db.query("insert into platform_settings(key,value) values('maintenance',$1) on conflict(key) do update set value=excluded.value",[{enabled:true,retryAfterMinutes:10,message:'Local verification.'}]);await feedback(signed(envelope(m,'email.sent')));}finally{if(setting)await db.query("update platform_settings set value=$1 where key='maintenance'",[setting.value]);else await db.query("delete from platform_settings where key='maintenance'");}
 for(const u of [undefined,user,custom,noMfa])await api('/admin/settings/email/delivery',u?403:401,u);
 const summary=await api('/admin/settings/email/delivery',200,admin);yes(summary.recent.some((r:any)=>r.id===m.id&&r.state==='complained'));yes(!JSON.stringify(summary).includes('PRIVATE RESET TOKEN'));yes(!JSON.stringify(summary).includes(secret));eq(summary.webhookConfigured,true);
 const old=signed(envelope(m));await feedback(old);await db.query("update email_log set received_at=now()-interval '91 days' where event_id=$1",[old.id]);await purgeEmailFeedback();eq((await db.query('select count(*)::int n from email_log where event_id=$1',[old.id])).rows[0].n,0);eq((await db.query('select active from email_suppressions where email_hash=$1',[mailboxHash(user.email)])).rows[0].active,true);
 delete process.env.RESEND_WEBHOOK_SECRET;await assert.rejects(()=>receiveResendWebhook(new Request('http://localhost/v1/webhooks/resend',{method:'POST'})),(e:any)=>e.status===503);checks++;process.env.RESEND_WEBHOOK_SECRET=secret;
 eq(await archive(),original);
 const receipt={checkedAt:new Date().toISOString(),passed:true,checks,archiveRowsUnchanged:original.n,productionChanged:false,scope:['raw-body signatures, timestamp replay, type/size limits, malformed and forged denial','concurrent idempotent receipt and changed-payload collision denial','matched recipient/provider tag, early callback and safe unknown events','permanent bounce, complaint and ordered signed suppression removal','one actual Mailpit message after concurrent retry; pause prevents sending','provider acceptance versus delivery and safe retry errors','private account/export flags without account lockout; Super Admin-only redacted diagnostics','maintenance feedback,90-day event cleanup and tracking exclusion'],externalGates:['Verified production sender/domain and monitored reply mailboxes','Register real webhook and run provider bounce/complaint/removal tests','Real Gmail deliverability with SPF/DKIM/DMARC results']};await fs.writeFile('../docs/platform-v1/email-delivery-verification.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{
 globalThis.fetch=realFetch;delete process.env.RESEND_API_KEY;
 await db.query('delete from email_log where event_id=any($1)',[events]);await db.query('delete from email_suppressions where email_hash=any($1)',[hashes]);await db.query('delete from email_outbox where id=any($1)',[mails]);for(const u of users){await db.query('delete from users where id=$1',[u.id]);await db.query('delete from email_outbox where "to"=$1',[u.email]);}for(const id of roles)await db.query('delete from platform_roles where id=$1',[id]);await db.end();if(!pool.ended)await pool.end();
}
