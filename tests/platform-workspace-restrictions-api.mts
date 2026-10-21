/** FR-RBAC-10/9.9: account/application access is distinct from an approved workspace. */
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(new URL('../backend/package.json',import.meta.url)),{Pool,Client}=require('pg'),url=new URL(process.env.DATABASE_URL!);
assert.equal(url.hostname,'127.0.0.1');assert.equal(url.port,'5433');assert.equal(url.pathname,'/psf_platform_v1');assert.ok(!process.env.RESEND_API_KEY);
const db=new Pool({connectionString:process.env.DATABASE_URL}),lock=new Client({connectionString:process.env.DATABASE_URL});await lock.connect();
const marker='workspace-restrictions-'+Date.now(),owned:{id:string;role:string;token:string;application:string;notice:string}[]=[];let checks=0;
const same=(a:unknown,b:unknown,label='')=>{assert.deepEqual(a,b,label);checks++;},yes=(a:unknown,label='')=>{assert.ok(a,label);checks++;};
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0],before=await digest();same(before.n,421);
async function actor(permissions:string[],status='pending',track='article'){
 const user={id:randomUUID(),role:randomUUID(),token:randomBytes(32).toString('base64url'),application:randomUUID(),notice:randomUUID()};owned.push(user);
 await db.query("insert into users(id,email,name,password_hash,email_verified_at,mfa_enabled) values($1,$2,'Local access fixture','!',now(),true)",[user.id,marker+'-'+user.id+'@example.invalid']);
 await db.query("insert into platform_roles(id,key,name,permissions,rank) values($1,$2,'Local access fixture',$3,2)",[user.role,marker+'-'+user.id,permissions]);
 await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[user.id,user.role]);
 await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[user.id,createHash('sha256').update(user.token).digest('hex')]);
 await db.query("insert into contributor_applications(id,user_id,track,status,profile,details,terms_version,agreement_version) values($1,$2,$3,$4,$5,$6,'local','local')",[user.application,user.id,track,status,{firstName:'Local',lastName:'Applicant',track,institution:'Local University',designation:'Writer',expertise:['defence/air']},{statement:'PRIVATE_APPLICATION_ACCOUNT_ONLY'}]);
 await db.query("insert into notifications(id,user_id,kind,category,title,body,href,dedupe_key,email_state) values($1,$2,'local_access','account','PRIVATE_NOTIFICATION_WORKSPACE_ONLY','Local access fixture','/portal/account',$3,'none')",[user.notice,user.id,marker+'-'+user.id]);return user;
}
async function api(path:string,status:number,user?:typeof owned[number],method='GET',data?:unknown){
 const response=await fetch('http://localhost:4000/v1'+path,{method,headers:{Origin:'http://www.localhost:3001','content-type':'application/json',...user?{Authorization:'Bearer '+user.token}:{}},body:data===undefined?undefined:JSON.stringify(data),signal:AbortSignal.timeout(30000)}),text=await response.text();same(response.status,status,method+' '+path);if(status===403){yes(!text.includes('PRIVATE_NOTIFICATION_WORKSPACE_ONLY'));yes(!text.includes('PRIVATE_APPLICATION_ACCOUNT_ONLY'));}return {response,data:JSON.parse(text)};
}
async function web(path:string,user:typeof owned[number]){
 const response=await fetch('http://www.localhost:3001'+path,{redirect:'manual',headers:{Cookie:['psf_session','__Secure-psf_session','__Host-psf_session'].map(name=>name+'='+user.token).join('; ')},signal:AbortSignal.timeout(30000)});const text=await response.text();yes(!text.includes(user.token),'Session never appears in rendered output');return {response,text,redirect:response.headers.get('location')||/NEXT_REDIRECT;(?:replace|push);([^;]+);/.exec(text)?.[1]||''};
}
async function waitForAuthorityLock(){for(let n=0;n<100;n++){const rows=await db.query("select 1 from pg_stat_activity where datname=current_database() and wait_event_type='Lock' and query like '%pg_advisory_xact_lock%' limit 1");if(rows.rowCount)return;await new Promise(resolve=>setTimeout(resolve,20));}throw Error('Expected an in-flight authority wait');}
try{
 const pending=await actor([]),returned=await actor([],'returned'),writer=await actor(['articles.submit'],'pending','research'),research=await actor(['research.submit'],'pending','article'),reviewer=await actor(['research.review']),admin=await actor(['applications.view']),accountOnly=await actor(['account.self']);
 await api('/me/notifications',401);await api('/me/notifications/preferences',401);
 const email=Object.fromEntries(['submissions','reviews','coauthors','editorial','featured','globe','campaigns','inbox'].map(key=>[key,true]));
 for(const user of [pending,returned,accountOnly]){
  await api('/me/notifications',403,user);await api('/me/notifications?compact=true',403,user);await api('/me/notifications/preferences',403,user);
  await api('/me/notifications',403,user,'PATCH',{action:'read',ids:[user.notice],read:true});await api('/me/notifications',403,user,'PATCH',{action:'read_all',before:new Date().toISOString()});await api('/me/notifications/preferences',403,user,'PUT',{version:1,email,dailyDigest:false});
  same((await api('/auth/me',200,user)).data.user.id,user.id);same((await api('/me/applications/article',200,user)).data.item.id,user.application);
  for(const path of ['/portal/notifications','/portal/notifications/preferences']){const page=await web(path,user);yes([200,307].includes(page.response.status),path);yes(page.redirect.includes('/portal/application?track=article'),'Actual pre-stream or streamed Next redirect to own application');yes(!page.text.includes('PRIVATE_NOTIFICATION_WORKSPACE_ONLY'));}
  const account=await web('/portal/account',user);same(account.response.status,200);yes(!account.text.includes('href="/portal/notifications/preferences"'),'Restricted account page must not expose the inaccessible shortcut');
 }
 for(const user of [writer,research,reviewer,admin]){same((await api('/me/notifications',200,user)).data.total,1);same((await api('/me/notifications/preferences',200,user)).data.canDigest,false);same((await web('/portal/notifications',user)).response.status,200);}
 // Existing writers keep their notification centre while applying for a second role.
 same((await api('/me/applications/research',200,writer)).data.item.status,'pending');await api('/me/notifications',200,writer,'PATCH',{action:'read',ids:[writer.notice],read:true});
 // Dispatch with valid access, revoke the owned grant while its authority check waits, then release.
 await lock.query('begin');await lock.query("select pg_advisory_xact_lock(hashtext('psf-role-management'))");const pendingRead=api('/me/notifications',403,writer);await waitForAuthorityLock();await lock.query('delete from platform_role_grants where user_id=$1',[writer.id]);await lock.query('commit');await pendingRead;
 same((await api('/auth/me',200,writer)).data.user.id,writer.id);const blocked=await web('/portal/notifications',writer);yes([200,307].includes(blocked.response.status));yes(blocked.redirect.includes('/portal/application?track=research'));yes(!blocked.text.includes('PRIVATE_NOTIFICATION_WORKSPACE_ONLY'));
 same(await digest(),before);const receipt={schemaVersion:1,passed:true,checkedAt:new Date().toISOString(),checks,environment:'isolated-local production website/API',coverage:['Pending/returned/account-only direct notification pages redirect to their own application','Notification list/compact/preferences/read/read-all/save denied without active workspace permission','Own account/application remains available and inaccessible notification shortcut is absent','Article/Research Writer, Approver and application staff retain current own centre access','Existing contributor applying for another role keeps current access','Role revoked while a read waits is denied at its current authority check','No rejected API/HTML response discloses private notification/application content','All original421 archive rows unchanged'],archiveRows:before.n,archiveChecksum:before.digest,productionChanged:false};await writeFile('../docs/platform-v1/workspace-restrictions-api-verification.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{await lock.query('rollback').catch(()=>{});for(const user of owned){await db.query('delete from users where id=$1',[user.id]);await db.query('delete from platform_roles where id=$1',[user.role]);}await db.end();await lock.end();}
