import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg'),{hash}=require('../backend/node_modules/@node-rs/argon2');
const url=new URL(process.env.DATABASE_URL!);assert.ok(['localhost','127.0.0.1'].includes(url.hostname)&&url.port==='5433'&&url.pathname==='/psf_platform_v1');
const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();
const marker='user-management-'+Date.now(),users:string[]=[],roles:string[]=[],emails:string[]=[],subs:string[]=[],posts:string[]=[];let checks=0;
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
async function session(id:string){const token=randomBytes(32).toString('base64url');await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,sha(token)]);return token;}
async function fixture(permissions:string[]=[],rank=1,mfa=true,legacySuper=false){
 const id=randomUUID(),email=marker+'-'+users.length+'@example.invalid';users.push(id);emails.push(email);
 await db.query("insert into users(id,email,password_hash,name,email_verified_at,mfa_enabled) values($1,$2,'!',$3,now(),$4)",[id,email,'Local management fixture '+users.length,mfa]);
 await db.query("insert into profiles(user_id,slug,title,affiliation,expertise) values($1,$2,'Analyst','Test institute',ARRAY['defence/air'])",[id,marker+'-'+users.length]);
 if(legacySuper)await db.query("insert into user_roles(user_id,role) values($1,'super_admin')",[id]);
 if(permissions.length){const role=randomUUID();roles.push(role);await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,$4)',[role,marker+'-'+users.length,permissions,rank]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,role]);}
 return{id,email,token:await session(id)};
}
async function req(path:string,status:number,token='',method='GET',body?:unknown){const r=await fetch('http://localhost:4000/v1'+path,{method,headers:{Origin:'http://www.localhost:3001',...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});const d=await r.json();assert.equal(r.status,status,`${method} ${path}: ${d.error?.message}`);checks++;return d;}
async function submission(id:string,type:string,status='draft'){const sid=randomUUID();subs.push(sid);await db.query('insert into submissions(id,code,author_id,type,title,area_topic,status) values($1,$2,$3,$4,$5,$6,$7)',[sid,marker+'-'+subs.length,id,type,'Local '+type+' privacy fixture','defence',status]);await db.query("insert into submission_versions(submission_id,version,body) values($1,1,'A private local test document.')",[sid]);return sid;}
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0],before=await digest();
try{
 const admin=await fixture([],5,true,true),manager=await fixture(['users.view','users.deactivate','users.edit','articles.view_all'],3),viewer=await fixture(['users.view'],2),reviewer=await fixture(['research.review','users.view'],1),author=await fixture(['articles.submit','research.submit']),noMfa=await fixture(['users.view','users.deactivate'],3,false),peer=await fixture([],5,true,true);
 const password='Local'+randomBytes(16).toString('hex')+'8';await db.query('update users set password_hash=$2,mfa_enabled=false where id=$1',[author.id,await hash(password)]);
 const a=await submission(author.id,'Analysis','submitted'),r=await submission(author.id,'Research paper','in_review');
 const assignment=randomUUID();await db.query("insert into review_assignments(id,submission_id,reviewer_id,version,status) values($1,$2,$3,1,'accepted')",[assignment,r,reviewer.id]);
 const post=randomUUID();posts.push(post);await db.query("insert into posts(id,slug,source,status,title,summary,topic,body_html,author_id,byline,published_at) values($1,$2,'studio','published','Local publication preservation test','A local publication that must stay unchanged during account deactivation.','defence','<p>This is a disposable local published article.</p>',$3,'Local Writer',now())",[post,marker+'-live',author.id]);
 const postBefore=(await db.query('select row_to_json(p)::text value from posts p where id=$1',[post])).rows[0].value;
 await req('/admin/users',401);await req('/admin/users',403,author.token);await req('/admin/users',403,noMfa.token);
 const detail=await req('/admin/users/'+author.id,200,manager.token);assert.deepEqual(detail.submissions.map((s:any)=>s.id),[a]);assert.equal(detail.counts.some((c:any)=>c.status==='in_review'),false);assert.equal(detail.publicationCount,1);assert.ok(detail.sessions.every((s:any)=>!('ip' in s)&&!('userAgent'in s)));checks+=4;
 const blind=await req('/admin/users/'+author.id,200,reviewer.token);assert.equal(blind.submissions.length,0);assert.equal(blind.counts.length,0);assert.equal(blind.applications.length,0);checks+=3;
 const permitted=await req('/admin/users/'+author.id+'?family=research',200,admin.token);assert.equal(permitted.submissions[0].id,r);checks++;
 const search=encodeURIComponent(author.email);const found=await req('/admin/users?q='+search+'&institution=Test&expertise=defence%2Fair&mfa=no&published=yes',200,manager.token);assert.equal(found.total,1);assert.equal(found.users[0].pending,1);checks+=2;
 assert.equal((await req('/admin/users?q='+search+'&mfa=yes',200,admin.token)).total,0);checks++;
 assert.equal((await req('/admin/users?q='+search+'&published=no',200,admin.token)).total,0);checks++;
 await req('/admin/users?joinedFrom=2026-02-31',400,admin.token);
 await req('/admin/users/'+author.id+'/availability',403,viewer.token,'POST',{action:'deactivate',version:1,reason:'inactive'});
 await req('/admin/users/'+author.id+'/availability',403,noMfa.token,'POST',{action:'deactivate',version:1,reason:'inactive'});
 await req('/admin/users/'+manager.id+'/availability',403,manager.token,'POST',{action:'deactivate',version:1,reason:'inactive'});
 await req('/admin/users/'+peer.id+'/availability',403,admin.token,'POST',{action:'deactivate',version:1,reason:'inactive'});
 await req('/admin/users/'+author.id+'/availability',400,manager.token,'POST',{action:'deactivate',version:1,reason:'other',note:'short'});
 const csrf=await fetch('http://localhost:4000/v1/admin/users/'+author.id+'/availability',{method:'POST',headers:{Cookie:'psf_session='+manager.token,Origin:'https://untrusted.invalid','Content-Type':'application/json'},body:JSON.stringify({action:'deactivate',version:1,reason:'inactive'})});assert.equal(csrf.status,403);checks++;
 const token=randomBytes(32).toString('hex');await db.query("insert into auth_tokens(user_id,kind,token_hash,expires_at) values($1,'reset_password',$2,now()+interval '1 hour')",[author.id,sha(token)]);
 const race=await Promise.all([1,2].map(()=>fetch('http://localhost:4000/v1/admin/users/'+author.id+'/availability',{method:'POST',headers:{Origin:'http://www.localhost:3001',Authorization:'Bearer '+manager.token,'Content-Type':'application/json'},body:JSON.stringify({action:'deactivate',version:1,reason:'requested'})})));
 assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);checks++;
 await req('/me/profile',401,author.token);
 const denied=await req('/auth/login',403,'','POST',{email:author.email,password});assert.equal(denied.error.code,'suspended');checks++;
 const user=(await db.query('select * from users where id=$1',[author.id])).rows[0];assert.equal(user.status,'suspended');assert.equal(user.suspended_until,null);assert.equal(user.status_version,2);assert.equal(user.status_changed_by,manager.id);assert.ok(user.status_changed_at);checks+=5;
 assert.ok((await db.query('select used_at from auth_tokens where token_hash=$1',[sha(token)])).rows[0].used_at);checks++;
 assert.equal((await db.query("select count(*)::int n from email_outbox where \"to\"=$1 and kind='account_status'",[author.email])).rows[0].n,1);checks++;
 assert.equal((await req('/admin/users?q='+search+'&status=deactivated',200,admin.token)).total,1);checks++;
 assert.equal((await db.query('select row_to_json(p)::text value from posts p where id=$1',[post])).rows[0].value,postBefore,'Published post remains exactly unchanged');checks++;
 assert.equal((await db.query('select status from submissions where id=$1',[a])).rows[0].status,'submitted');checks++;
 await req('/admin/users/'+author.id+'/availability',409,manager.token,'POST',{action:'reactivate',version:1,note:'Stale request'});
 await req('/admin/users/'+author.id+'/availability',200,manager.token,'POST',{action:'reactivate',version:2,note:'Access restored after local verification.'});
 await req('/me/profile',401,author.token);await req('/auth/login',200,'','POST',{email:author.email,password});
 assert.equal((await db.query("select count(*)::int n from email_outbox where \"to\"=$1 and kind='account_status'",[author.email])).rows[0].n,2);checks++;
 await req('/admin/users/'+reviewer.id+'/availability',200,admin.token,'POST',{action:'deactivate',version:1,reason:'inactive'});
 assert.equal((await db.query('select reassignment_reason,status from review_assignments where id=$1',[assignment])).rows[0].reassignment_reason,'reviewer_deactivated');checks++;
 const queued=await req('/submissions?scope=all&family=research',200,admin.token);assert.equal(queued.submissions.find((s:any)=>s.id===r).reviews.reassignmentNeeded,1);checks++;
 const event=(await db.query("select visible_to_author from submission_events where submission_id=$1 and kind='reviewer_unavailable'",[r])).rows[0];assert.equal(event.visible_to_author,false);checks++;
 await req('/admin/users/'+reviewer.id+'/availability',200,admin.token,'POST',{action:'reactivate',version:2});assert.equal((await db.query('select reassignment_reason from review_assignments where id=$1',[assignment])).rows[0].reassignment_reason,null);checks++;
 const fresh=await session(author.id);await req('/admin/users/'+author.id+'/sessions',403,viewer.token,'POST',{});await req('/admin/users/'+author.id+'/sessions',200,manager.token,'POST',{});await req('/me/profile',401,fresh);
 const legacyVersion=(await req('/admin/users/'+author.id,200,admin.token)).user.statusVersion;
 await req('/admin/users/'+author.id+'/status',200,admin.token,'POST',{status:'suspended',version:legacyVersion,reason:'A local compatibility check',days:1});
 await db.query("update users set suspended_until=now()-interval '1 minute' where id=$1",[author.id]);
 const expired=(await req('/admin/users/'+author.id,200,admin.token)).user;assert.equal(expired.status,'active');checks++;
 assert.equal((await req('/admin/users?q='+search+'&status=deactivated',200,admin.token)).total,0);checks++;
 assert.equal((await req('/admin/users?q='+search+'&status=active',200,admin.token)).total,1);checks++;
 const resumed=await session(author.id);await req('/me/profile',200,resumed,'PATCH',{bio:'Temporary suspension has expired.'});
 await db.query("update users set status='banned' where id=$1",[author.id]);await req('/admin/users/'+author.id+'/availability',403,admin.token,'POST',{action:'reactivate',version:legacyVersion+1});
 await req('/admin/users/'+author.id+'/status',403,admin.token,'POST',{status:'active',version:legacyVersion+1});
 assert.deepEqual(await digest(),before);checks++;
 console.log(JSON.stringify({passed:true,checks,archiveRowsUnchanged:before.n,archiveChecksumUnchanged:true,coverage:['permission/MFA/rank/self/CSRF denial','research association privacy in user details and counts','directory filters','PKT date validation','concurrent/stale account transitions','session/reset revocation','deactivation login denial','reactivation notification and fresh sign-in','published content and editorial queue preserved','private reviewer reassignment flags','force sign-out permissions','banned account reactivation denial','legacy availability compatibility','expired temporary suspension semantics']}));
}finally{for(const id of subs)await db.query('delete from submissions where id=$1',[id]);for(const id of posts)await db.query('delete from posts where id=$1',[id]);for(const id of users)await db.query('delete from users where id=$1',[id]);for(const id of roles)await db.query('delete from platform_roles where id=$1',[id]);for(const email of emails)await db.query('delete from email_outbox where "to"=$1',[email]);await db.end();}
