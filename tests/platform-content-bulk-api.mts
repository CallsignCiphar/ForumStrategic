import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import {cleanupTestNotifications} from './editorial-fixture.mts';
const require=createRequire(new URL('../backend/package.json',import.meta.url)),{Pool}=require('pg');
assertIsolatedPlatformTarget(process.env.DATABASE_URL);
const apiOrigin=process.env.PSF_BULK_QA_PORT==='4100'&&process.env.GITHUB_ACTIONS!=='true'?'http://127.0.0.1:4100':'http://localhost:4000';
const db=new Pool({connectionString:process.env.DATABASE_OWNER_URL}),lock=new Pool({connectionString:process.env.DATABASE_OWNER_URL,max:1}),marker='bulk-content-'+Date.now(),people:any[]=[],posts:string[]=[],subs:string[]=[];let checks=0;
const eq=(a:unknown,b:unknown)=>{assert.deepEqual(a,b);checks++;},yes=(v:unknown)=>{assert.ok(v);checks++;},digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) checksum from posts p where source='archive'")).rows[0],before=await digest();
async function person(name:string,permissions:string[],mfa=true,rank=2){const p={id:randomUUID(),role:randomUUID(),token:randomBytes(32).toString('base64url'),email:marker+'-'+name+'@example.invalid'};people.push(p);await db.query("insert into users(id,email,name,password_hash,email_verified_at,mfa_enabled) values($1,$2,$3,'!',now(),$4)",[p.id,p.email,'QA '+name,mfa]);await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,$4)',[p.role,marker+'-'+name,permissions,rank]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[p.id,p.role]);await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '2 hours',now()+interval '2 hours',true)",[p.id,createHash('sha256').update(p.token).digest('hex')]);return p;}
async function raw(path:string,u?:any,input?:unknown){return fetch(apiOrigin+'/v1/admin/content/bulk'+path,{method:'POST',headers:{Origin:process.env.SITE_URL||'http://www.localhost:3001',...u?{Authorization:'Bearer '+u.token}:{},'Content-Type':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(60000)});}
async function api(path:string,status:number,u?:any,input?:unknown){const r=await raw(path,u,input),v=await r.json();assert.equal(r.status,status,path+' '+JSON.stringify(v).slice(0,600));checks++;return v;}
const row=async(id:string)=>(await db.query('select * from posts where id=$1',[id])).rows[0],subrow=async(id:string)=>(await db.query('select * from submissions where id=$1',[id])).rows[0];
async function post(owner:any,format='Analysis',status='published'){
 const id=randomUUID(),live={title:'Independent bulk editorial example',summary:'Evidence retained for editorial bulk action acceptance.',format,topic:'defence',subtopic:null,tags:['Evidence'],byline:'QA Author',bodyHtml:'<p>Saved original editorial body.</p>',doc:null,featuredMediaId:null,publication:null};posts.push(id);
 await db.query("insert into posts(source,id,slug,title,summary,format,topic,tags,byline,status,author_id,created_by,published_at,live,body_html) values('studio',$1,$2,$3,$4,$5,'defence',$6,$7,$8,$9,$9,'2022-02-01',$10,$11)",[id,marker+'-'+id,live.title,live.summary,format,live.tags,live.byline,status,owner.id,live,live.bodyHtml]);return {kind:'publication' as const,id,version:1};
}
async function manuscript(owner:any,type='Analysis',keywords=['Original']){const id=randomUUID(),title='Independent manuscript for atomic editorial review',details={original:true,agreement:true},metadata={title,type,abstract:'An original manuscript summary.',areaTopic:'defence',areaSub:null,keywords,details};subs.push(id);await db.query("insert into submissions(id,code,author_id,type,title,abstract,area_topic,keywords,status,details,reviewed_version) values($1,$2,$3,$4,$5,$6,'defence',$7,'approved',$8,1)",[id,marker+'-'+subs.length,owner.id,type,title,metadata.abstract,keywords,details]);await db.query('insert into submission_versions(submission_id,version,body,doc,metadata) values($1,1,$2,$3,$4)',[id,'Original retained body.',{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Original retained body.'}]}]},metadata]);return {kind:'submission' as const,id,version:1};}
async function review(u:any,action:string,items:any[],family='articles'){return api('/preview',200,u,{family,action,items});}
const command=(action:string,items:any[],revision:string,extra={})=>({family:'articles',action,items,revision,requestId:randomUUID(),reason:'Independent editorial change confirmed for every selected record.',...extra});
try{
 const owner=await person('owner',[]),editor=await person('editor',['articles.view_all','articles.edit_any','articles.publish','articles.deactivate','articles.delete','reports.view_all','reports.edit_any','reports.publish','reports.delete']),viewer=await person('viewer',['articles.view_all']),noview=await person('noview',['articles.edit_any']),wrong=await person('wrong',['reports.view_all','reports.edit_any']),noMfa=await person('noMfa',['articles.view_all','articles.edit_any'],false),peer=await person('peer',['research.review','articles.view_all','articles.edit_any']);
 const a=await post(owner),b=await manuscript(owner),selection={family:'articles',action:'tag',items:[a,b]};await api('/preview',401,undefined,selection);for(const denied of [owner,viewer,noview,wrong,noMfa,peer])await api('/preview',403,denied,selection);
 await api('/preview',400,editor,{...selection,items:[a,a]});await api('/preview',400,editor,{...selection,action:'approve'});await api('/preview',400,editor,{...selection,family:'research'});await api('/preview',400,editor,{...selection,items:[]});
 let p=await review(editor,'tag',[a,b]);eq(p.records.length,2);yes(!JSON.stringify(p).includes(owner.id));const saved=command('tag',[a,b],p.revision,{tag:'Verified source'});await api('',200,editor,saved);eq((await row(a.id)).tags,['Evidence','Verified source']);eq((await row(a.id)).live.tags,['Evidence']);eq((await row(a.id)).public_updated_at,null);eq((await row(a.id)).published_at.toISOString(),'2022-02-01T00:00:00.000Z');eq((await subrow(b.id)).status,'desk_review');eq((await subrow(b.id)).reviewed_version,null);eq((await subrow(b.id)).current_version,2);eq((await subrow(b.id)).details,{original:true,agreement:true});yes((await db.query('select id from notifications where user_id=$1 and dedupe_key=$2',[owner.id,'editor-version:'+b.id+':2'])).rowCount===1);
 eq((await api('',200,editor,saved)).replayed,true);eq((await row(a.id)).version,2);eq((await subrow(b.id)).current_version,2);await api('',409,editor,{...saved,tag:'Different replay'});await api('',403,viewer,saved);
 await api('/preview',409,editor,selection);p=await review(editor,'tag',[{...a,version:2},{...b,version:2}]);await api('',200,editor,command('tag',[{...a,version:2},{...b,version:2}],p.revision,{tag:'verified SOURCE'}));eq((await row(a.id)).tags,['Evidence','Verified source']);eq((await subrow(b.id)).keywords,['Original','Verified source']);
 const c=await post(owner),full=await manuscript(owner,'Analysis',Array.from({length:10},(_,i)=>'Tag '+i));p=await review(editor,'tag',[c,full]);await api('',400,editor,command('tag',[c,full],p.revision,{tag:'Overflow'}));eq((await row(c.id)).version,1);eq((await subrow(full.id)).current_version,1);eq((await db.query('select count(*)::int n from post_revisions where post_id=$1',[c.id])).rows[0].n,0);eq((await db.query('select count(*)::int n from notifications where dedupe_key=$1',['editor-version:'+full.id+':2'])).rows[0].n,0);
 p=await review(editor,'move',[c]);await api('',400,editor,command('move',[c],p.revision,{topic:'no-such',subtopic:null}));eq((await row(c.id)).version,1);const topic=p.topics.find((t:any)=>t.slug!=='defence');yes(topic);await api('',200,editor,command('move',[c],p.revision,{topic:topic.slug,subtopic:null}));eq((await row(c.id)).topic,topic.slug);eq((await row(c.id)).live.topic,'defence');
 const own=await post(editor);await api('/preview',403,editor,{...selection,items:[own]});await api('/preview',403,editor,{...selection,action:'delete',items:[own]});const research=await post(owner,'Research paper');await api('/preview',403,editor,{...selection,items:[research]});const report=await post(owner,'Report');await api('/preview',403,editor,{...selection,items:[report]});p=await review(editor,'move',[report],'reports');await api('',200,editor,command('move',[report],p.revision,{family:'reports',topic:'defence',subtopic:null}));
 const d=await post(owner),e=await post(owner);p=await review(editor,'unpublish',[d,e]);const unpublished=command('unpublish',[d,e],p.revision);await api('',200,editor,unpublished);eq((await row(d.id)).status,'archived');eq((await row(e.id)).status,'archived');eq((await row(d.id)).public_updated_at,null);eq((await row(d.id)).published_at.toISOString(),'2022-02-01T00:00:00.000Z');eq((await api('',200,editor,unpublished)).replayed,true);await api('/preview',400,editor,{...selection,action:'unpublish',items:[b] .map(i=>({...i,version:3}))});
 const available1=await post(owner),available2=await post(owner);
 await api('/preview',403,viewer,{family:'articles',action:'deactivate',items:[available1]});
 p=await review(editor,'deactivate',[available1,available2]);
 const deactivation=command('deactivate',[available1,available2],p.revision);
 await api('',200,editor,deactivation);
 for(const item of [available1,available2]){
  const actual=await row(item.id);
  eq(actual.active,false);eq(actual.status,'published');eq(actual.version,2);
  eq(actual.published_at.toISOString(),'2022-02-01T00:00:00.000Z');
 }
 eq((await api('',200,editor,deactivation)).replayed,true);
 const decisionPermissions=['articles.view_all','articles.decide','reports.view_all','reports.decide'];
 const assigning=await person('assigning',decisionPermissions,true,3);
 const handling=await person('handling',decisionPermissions);
 const sameRank=await person('same-rank',decisionPermissions,true,3);
 const coauthor=await person('coauthor',decisionPermissions);
 const assigneeNoMfa=await person('assigned-no-mfa',decisionPermissions,false);
 const assigned1=await manuscript(owner),assigned2=await manuscript(owner);
 const reportForAssignment=await manuscript(owner,'Report');
 const closed=await manuscript(owner);
 await db.query("update submissions set status='submitted' where id = any($1::uuid[])",[[assigned1.id,assigned2.id,reportForAssignment.id]]);
 await db.query("update submissions set details=jsonb_build_object('coauthors',jsonb_build_array(jsonb_build_object('userId',$2::text,'email',$3::text))) where id=$1",[assigned2.id,coauthor.id,coauthor.email]);
 const assignmentItems=[assigned1,assigned2];
 const assignmentPreview={family:'articles',action:'assign_editor',items:assignmentItems};
 await api('/preview',403,viewer,assignmentPreview);
 await api('/preview',409,assigning,{...assignmentPreview,items:[assigned1,closed]});
 await api('/preview',400,assigning,{...assignmentPreview,items:[assigned1,a]});
 await api('/preview',403,assigning,{...assignmentPreview,items:[assigned1,reportForAssignment]});
 p=await review(assigning,'assign_editor',assignmentItems);
 yes(p.editors.some((option:any)=>option.id===assigning.id&&option.self===true));
 yes(p.editors.some((option:any)=>option.id===handling.id&&option.self===false));
 for(const omitted of [sameRank,coauthor,assigneeNoMfa,owner])yes(!p.editors.some((option:any)=>option.id===omitted.id));
 yes(!JSON.stringify(p.editors).includes('@'));
 for(const target of [sameRank,coauthor,assigneeNoMfa,owner]){
  await api('',403,assigning,command('assign_editor',assignmentItems,p.revision,{editorId:target.id}));
  eq((await subrow(assigned1.id)).editor_id,null);
  eq((await subrow(assigned2.id)).editor_id,null);
 }
 const assign=command('assign_editor',assignmentItems,p.revision,{editorId:handling.id});
 await api('',200,assigning,assign);
 for(const item of assignmentItems){
  const actual=await subrow(item.id);
  eq(actual.status,'desk_review');
  eq(actual.editor_id,handling.id);
  eq(actual.current_version,1);
  eq(actual.edit_revision,2);
  const events=await db.query("select kind,actor_id,note from submission_events where submission_id=$1",[item.id]);
  eq(events.rows,[{kind:'editor_assigned',actor_id:assigning.id,note:'Handled by QA handling'}]);
 }
 eq((await api('',200,assigning,assign)).replayed,true);
 await api('',409,assigning,{...assign,requestId:randomUUID()});
 const reportPlan=await review(assigning,'assign_editor',[reportForAssignment],'reports');
 await db.query('delete from platform_role_grants where user_id=$1',[handling.id]);
 await api('',403,assigning,command('assign_editor',[reportForAssignment],reportPlan.revision,{family:'reports',editorId:handling.id}));
 eq((await subrow(reportForAssignment.id)).editor_id,null);
 await api('',200,assigning,command('assign_editor',[reportForAssignment],reportPlan.revision,{family:'reports',editorId:assigning.id}));
 eq((await subrow(reportForAssignment.id)).editor_id,assigning.id);
 const f=await post(owner),g=await manuscript(owner);p=await review(editor,'delete',[f,g]);await api('',200,editor,command('delete',[f,g],p.revision));eq((await row(f.id)).status,'deleted');eq((await row(f.id)).deleted_from_status,'published');yes((await row(f.id)).deleted_at);eq((await subrow(g.id)).status,'deleted');eq((await subrow(g.id)).deleted_from_status,'approved');
 const stale1=await post(owner),stale2=await post(owner);p=await review(editor,'unpublish',[stale1,stale2]);await db.query('update posts set version=version+1 where id=$1',[stale2.id]);await api('',409,editor,command('unpublish',[stale1,stale2],p.revision));eq((await row(stale1.id)).status,'published');eq((await row(stale1.id)).version,1);
 const race=await post(owner);p=await review(editor,'delete',[race]);const concurrent=command('delete',[race],p.revision),responses=await Promise.all([raw('',editor,concurrent),raw('',editor,concurrent)]);eq(responses.map(r=>r.status),[200,200]);eq((await row(race.id)).version,2);
 const csrf=await fetch(apiOrigin+'/v1/admin/content/bulk/preview',{method:'POST',headers:{Cookie:'psf_session='+editor.token,Origin:'https://evil.invalid','Content-Type':'application/json'},body:JSON.stringify(selection)});eq(csrf.status,403);
 const revoked=await person('revoked',['articles.view_all','articles.delete']),revpost=await post(owner);p=await review(revoked,'delete',[revpost]);await lock.query('begin');await lock.query("select pg_advisory_xact_lock(hashtext('psf-role-management'))");const holderPid=(await lock.query('select pg_backend_pid() as pid')).rows[0].pid;const waiting=raw('',revoked,command('delete',[revpost],p.revision));let blocked=false;for(let i=0;i<80;i++){if((await db.query("select count(*)::int n from pg_locks waiter join pg_locks holder on holder.locktype=waiter.locktype and holder.database=waiter.database and holder.classid=waiter.classid and holder.objid=waiter.objid and holder.objsubid=waiter.objsubid where holder.pid=$1 and holder.locktype='advisory' and holder.granted and not waiter.granted",[holderPid])).rows[0].n){blocked=true;break;}await new Promise(r=>setTimeout(r,30));}yes(blocked);await lock.query('update sessions set revoked_at=now() where user_id=$1',[revoked.id]);await lock.query('commit');eq((await waiting).status,403);eq((await row(revpost.id)).version,1);
 eq(await digest(),before);const receipt={at:new Date().toISOString(),passed:checks,archiveRows:before.n,archiveChecksumUnchanged:true,productionChanged:false,scope:'Atomic mixed-record operations, fine permissions/MFA/ownership/current access, read-only public snapshots, reviewed selection and stale denial, tag limits rollback including notifications/history, no bulk approval, safe repeat/concurrent requests and revoked sessions.'};await fs.writeFile(process.env.PSF_BULK_QA_EVIDENCE||'../docs/platform-v1/content-bulk-api-verification.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{await lock.query('rollback').catch(()=>{});await cleanupTestNotifications(db,[...subs,...posts]);for(const id of subs)await db.query('delete from submissions where id=$1',[id]);for(const id of posts)await db.query('delete from posts where id=$1',[id]);for(const p of people){await db.query('delete from users where id=$1',[p.id]);await db.query('delete from platform_roles where id=$1',[p.role]);}await db.query('delete from email_outbox where "to" like $1',[marker+'%']);eq(await digest(),before);await db.end();await lock.end();}
