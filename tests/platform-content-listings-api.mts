import assert from 'node:assert/strict';
import { randomBytes,randomUUID,createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import {writeFile,mkdir,unlink} from 'node:fs/promises';
import path from 'node:path';
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg');
const url=new URL(process.env.DATABASE_URL!);assert.ok(['localhost','127.0.0.1'].includes(url.hostname)&&url.port===(process.env.GITHUB_ACTIONS==='true'?'5433':'15433')&&url.pathname==='/psf_platform_v1');
const db=new Client({connectionString:process.env.DATABASE_URL}),lock=new Client({connectionString:process.env.DATABASE_URL});await db.connect();await lock.connect();
const marker='content-listings-'+Date.now(),users:string[]=[],roles:string[]=[],subs:string[]=[],posts:string[]=[];let checks=0;
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
async function fixture(permissions:string[]=[],superAdmin=false,mfa=true){const id=randomUUID(),name=marker+' Person '+users.length,email=marker+'-'+users.length+'@example.invalid';users.push(id);await db.query("insert into users(id,email,password_hash,name,email_verified_at,mfa_enabled) values($1,$2,'!',$3,now(),$4)",[id,email,name,mfa]);if(superAdmin)await db.query("insert into user_roles(user_id,role) values($1,'super_admin')",[id]);if(permissions.length){const role=randomUUID();roles.push(role);await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,3)',[role,marker+'-'+users.length,permissions]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,role]);}const token=randomBytes(32).toString('hex');await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,sha(token)]);return{id,name,email,token};}
async function req(path:string,status:number,token='',method='GET',body?:unknown){const r=await fetch('http://localhost:4000/v1'+path,{method,headers:{Origin:'http://www.localhost:3001',...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(60000)});const data=await r.json();assert.equal(r.status,status,`${method} ${path}: ${data.error?.message}`);checks++;return data;}
async function sub(owner:{id:string},type='Analysis',status='submitted',pid?:string,details:Record<string,unknown>={}){const id=randomUUID();subs.push(id);await db.query('insert into submissions(id,code,author_id,type,title,abstract,area_topic,area_sub,status,published_post_id,details,submitted_at) values($1,$2,$3,$4,$5,$6,\'defence\',\'air\',$7,$8,$9,now())',[id,marker+'-'+subs.length,owner.id,type,marker+' manuscript '+subs.length,'A private manuscript summary.',status,pid||null,details]);await db.query("insert into submission_versions(submission_id,version,body,metadata,frozen_at) values($1,1,'Original manuscript',$2,now())",[id,{details}]);return id;}
async function post(owner:{id:string;name:string},family='articles',status='published',coauthor?:{email:string;name:string},publishedAt='2020-04-10T19:00:00.000Z'){
 const id=randomUUID();posts.push(id);const slug=marker+'-post-'+posts.length,kind=family==='research'?'research':family==='reports'?'report':'article',type=family==='research'?'Research paper':family==='reports'?'Report':'Analysis';
 const publication={kind,version:1,type,abstract:'This is an approved abstract for a disposable local test publication.',authors:[{name:owner.name},...(coauthor?[{name:coauthor.name}]:[])],files:[],references:[],takeaways:[],receivedAt:null,acceptedAt:null,reviewerCount:family==='research'?2:0};
 const doc={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'This approved text is deliberately long enough to verify real editorial publication checks. It contains no private identifiers and must survive unpublishing and republication exactly as it was approved, even if an editor has started a new working revision.'}]}]};
 const live={title:marker+' approved publication '+posts.length,summary:publication.abstract,format:type,topic:'defence',subtopic:'air',tags:[],byline:owner.name,doc,publication,featuredMediaId:null,seoTitle:null,seoDescription:null};
 await db.query('insert into posts(id,slug,source,status,title,summary,format,topic,subtopic,doc,publication,live,author_id,byline,published_at) values($1,$2,\'studio\',$3,$4,$5,$6,\'defence\',\'air\',$7,$8,$9,$10,$11,$12)',[id,slug,status,live.title,live.summary,type,doc,publication,live,owner.id,owner.name,publishedAt]);
 const sid=await sub(owner,type,status==='published'?'published':status==='removed_ban'?'removed_ban':'approved',id,{coauthors:coauthor?[{...coauthor,institution:'Test institute'}]:[]});return{id,slug,sid,live};
}
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0],before=await digest();
const eq=(a:unknown,b:unknown)=>{assert.deepEqual(a,b);checks++;},yes=(a:unknown)=>{assert.ok(a);checks++;};
const mediaRoot=path.resolve(process.env.MEDIA_DIR||'../media'),photoId=randomUUID(),photoKey='profiles/'+randomUUID()+'.png';let photoWritten=false;
const list=(token:string,filter='')=>req('/admin/content?family=articles&q='+marker+filter,200,token);
async function raw(endpoint:string,token:string,status:number,method='GET',body?:unknown,origin='http://www.localhost:3001'){const r=await fetch('http://localhost:4000/v1'+endpoint,{method,headers:{Origin:origin,...token?{Authorization:'Bearer '+token}:{},...body?{'Content-Type':'application/json'}:{}},body:body?JSON.stringify(body):undefined});assert.equal(r.status,status,endpoint+': '+(r.status!==status?await r.text():''));checks++;return r;}
try{
 const admin=await fixture([],true),viewer=await fixture(['articles.view_all','reports.view_all','research.view_all']),blind=await fixture(['research.view_all']),noMfa=await fixture(['articles.view_all'],false,false),outsider=await fixture();
 const owner=await fixture(['articles.submit','reports.submit','research.submit','submission.create','submission.own']),other=await fixture(['articles.submit','submission.create','submission.own']);
 const first=await post(owner),second=await post(other),report=await post(owner,'reports'),paper=await post(owner,'research');
 const country=(await db.query("select id,country_code,region from locations where country_code='PK' and active order by (country_name=name) desc,id limit 1")).rows[0];yes(country);
 await db.query("insert into content_locations(content_kind,content_slug,location_id,is_primary,confirmed) values('article',$1,$2,true,true)",[first.slug,country.id]);
 await db.query("insert into item_read_counts(item_id,item_kind,reads) values($1,'article',31),($2,'article',4)",[first.id,second.id]);
 await db.query("insert into featured_placements(slot_key,position,post_id,starts_at,state,created_by) values('home_hero_lead',1,$1,now(),'active',$2)",[first.id,admin.id]);
 const pending=await sub(owner,'Analysis','submitted',undefined,{locationIds:[country.id],coauthors:[{userId:other.id,name:other.name,email:other.email,institution:'Test institute',requestId:randomUUID(),requestVersion:1}],original:true,agreement:true,coauthorConsent:true,notUnderReview:true,responseToReviewers:'Old review response'});
 await db.query("insert into coauthor_invitations(submission_id,user_id,position,status) values($1,$2,1,'accepted')",[pending,other.id]);
 const authorRole=(await db.query('select r.key from platform_roles r join platform_role_grants g on g.role_id=r.id where g.user_id=$1',[owner.id])).rows[0].key;
 let result=await list(viewer.token,'&country=PK');yes(result.items.some((r:any)=>r.id===first.id));yes(result.items.some((r:any)=>r.id===pending));yes(!result.items.some((r:any)=>r.id===second.id));
 result=await list(viewer.token,'&region='+encodeURIComponent(country.region));yes(result.items.some((r:any)=>r.id===first.id));
 result=await list(viewer.token,'&country=US');eq(result.total,0);
 result=await list(viewer.token,'&role='+authorRole);yes(result.items.some((r:any)=>r.id===first.id));yes(!result.items.some((r:any)=>r.id===second.id));
 result=await list(viewer.token,'&author='+other.id);yes(result.items.some((r:any)=>r.id===pending));yes(result.items.some((r:any)=>r.id===second.id));
 result=await list(viewer.token,'&featured=yes');eq(result.items.map((r:any)=>r.id),[first.id]);eq(result.items[0].featured,true);
 result=await list(viewer.token,'&featured=no');yes(!result.items.some((r:any)=>r.id===first.id));
 result=await list(viewer.token,'&readsMin=5&readsMax=31');eq(result.items.map((r:any)=>r.id),[first.id]);
 result=await list(viewer.token,'&sort=reads&direction=desc');eq(result.items[0].id,first.id);eq(result.items[1].id,second.id);
 result=await list(viewer.token,'&readsMax=0');yes(result.items.some((r:any)=>r.id===pending));
 result=await list(viewer.token,'&archive=yes');eq(result.total,0);result=await req('/admin/content?family=articles&archive=yes',200,admin.token);yes(result.items.every((r:any)=>r.source==='archive'));yes(result.total>0);
 result=await list(viewer.token,'&archive=no');yes(result.items.every((r:any)=>r.source!=='archive'));
 for(const filter of ['readsMin=-1','readsMax=NaN','readsMin=2&readsMax=1','readsMin=1.5','readsMin=9007199254740992','featured=invalid','archive=invalid','country=Pakistan','role=invalid%20key'])await req('/admin/content?family=articles&'+filter,400,viewer.token);
 result=await req('/admin/content?family=research&q='+marker,200,blind.token);yes(result.items.every((r:any)=>r.author===null&&r.authors.length===0&&r.image===null));eq(result.filterOptions.authors,[]);eq(result.filterOptions.roles,[]);yes(!JSON.stringify(result).includes(owner.email));
 await req('/admin/content?family=research&role='+authorRole,403,blind.token);
 const bytes=await require('../backend/node_modules/sharp')({create:{width:200,height:200,channels:3,background:'#e9ede7'}}).png().toBuffer();await mkdir(path.join(mediaRoot,'profiles'),{recursive:true});await writeFile(path.join(mediaRoot,photoKey),bytes,{flag:'wx'});photoWritten=true;
 await db.query("insert into profile_photos(id,user_id,uploaded_by,file_key,mime,bytes,width,height,sha256,alt,credit) values($1,$2,$2,$3,'image/png',$4,200,200,$5,'Test portrait','Test fixture')",[photoId,owner.id,photoKey,bytes.length,createHash('sha256').update(bytes).digest('hex')]);
 await db.query('insert into profiles(user_id,slug,photo_id) values($1,$2,$3)',[owner.id,marker+'-owner',photoId]);
 result=await list(viewer.token);const entry=result.items.find((r:any)=>r.id===first.id);eq(entry.authors[0].id,owner.id);yes(entry.authors[0].roles.some((r:any)=>r.key===authorRole));yes(entry.locations.some((l:any)=>l.id===country.id));yes(entry.authors[0].photoUrl);yes(!JSON.stringify(result).includes(owner.email));
 const photo='/admin/content/publication/'+first.id+'/authors/'+owner.id+'/photo';eq(Buffer.from(await (await raw(photo,viewer.token,200)).arrayBuffer()),bytes);await raw(photo,'',401);await raw(photo,outsider.token,403);await raw(photo,noMfa.token,403);await raw('/admin/content/publication/'+first.id+'/authors/'+other.id+'/photo',viewer.token,404);await raw('/admin/content/publication/'+paper.id+'/authors/'+owner.id+'/photo',blind.token,404);
 // Contributor date bounds and sorting use the same inclusive PKT day, with scope always constrained to the author.
 await db.query("update submissions set updated_at='2026-10-01T18:59:59Z' where id=$1",[first.sid]);await db.query("update submissions set updated_at='2026-10-01T19:00:00Z' where id=$1",[pending]);
 result=await req('/submissions?family=articles&q='+marker+'&page=1&from=2026-10-02&to=2026-10-02',200,owner.token);eq(result.submissions.map((r:any)=>r.id),[pending]);
 result=await req('/submissions?family=articles&q='+marker+'&page=1&topic=defence&subtopic=air&sort=reads&direction=desc',200,owner.token);eq(result.submissions[0].id,first.sid);eq(result.submissions[0].reads,31);eq(result.submissions[0].publishedPostId,first.id);yes(!result.submissions.some((r:any)=>r.id===second.sid));
 for(const filter of ['from=2026-02-30','from=2026-10-02&to=2026-10-01','sort=invalid','direction=random'])await req('/submissions?family=articles&'+filter,400,owner.token);
 const deleted=await sub(owner,'Analysis','deleted'),deletedOther=await sub(other,'Analysis','deleted');
 result=await req('/submissions?family=articles&q='+marker,200,owner.token);
 eq(result.counts.find((entry:any)=>entry.status==='deleted')?.count,1);
 yes(!result.submissions.some((row:any)=>[deleted,deletedOther].includes(row.id)));
 result=await req('/submissions?family=articles&status=deleted',200,owner.token);
 eq(result.submissions.map((row:any)=>row.id),[deleted]);
 await req('/submissions/'+deletedOther,404,owner.token);
 const reportCategory=await sub(owner,'Report','draft',undefined,{reportCategory:'seminar'});
 await db.query('update submissions set title=$2 where id=$1',[reportCategory,'A seminar report']);
 result=await req('/submissions?family=reports&category=seminar&sort=title&direction=asc',200,owner.token);
 eq(result.submissions.map((row:any)=>row.id),[reportCategory]);eq(result.submissions[0].reportCategory,'Seminar');
 result=await req('/submissions?family=reports&sort=title&direction=asc',200,owner.token);
 eq(result.submissions[0].id,reportCategory);
 const config={filters:{sort:['reads'],role:[authorRole],country:['PK'],readsMin:['0'],readsMax:['100'],featured:['yes'],archive:['no']},columns:['title','id','authors','locations','reads','featured','updated','action'],pageSize:25};
 const view=await req('/admin/views',201,viewer.token,'POST',{id:randomUUID(),module:'articles',name:marker,config});eq(view.view.config.filters,config.filters);
 for(const filters of [{role:[authorRole]},{readsMin:['-1']},{readsMin:['10'],readsMax:['1']}])await req('/admin/views',filters.role?403:400,filters.role?blind.token:viewer.token,'POST',{id:randomUUID(),module:filters.role?'research':'articles',name:marker+'-'+checks,config:{...config,filters}});
 const exported=await raw('/admin/listings/export',viewer.token,200,'POST',{module:'articles',query:'q='+marker+'&featured=yes&columns=title,authors,locations,reads,featured,updated,action',scope:'selected',selected:['publication:'+first.id]});const csv=await exported.text();yes(csv.includes(owner.name));yes(csv.includes('Pakistan'));yes(csv.includes('31'));yes(csv.includes('Last updated'));yes(!csv.includes(owner.email));eq(csv.split('\r\n')[0],'"Title","Authors","Locations","Reads","Featured","Last updated"');yes(!csv.includes(first.id));
 const publicationWithoutSubmission=await post(owner);
 await db.query('delete from submissions where id=$1',[publicationWithoutSubmission.sid]);
 const stableRef='PSF-'+publicationWithoutSubmission.id.replaceAll('-','').slice(0,12).toUpperCase();
 result=await req('/admin/content?family=articles&q='+stableRef,200,viewer.token);
 eq(result.items.map((row:any)=>row.code),[stableRef]);eq(result.items[0].id,publicationWithoutSubmission.id);
 const exportReference=await raw('/admin/listings/export',viewer.token,200,'POST',{module:'articles',query:'q='+stableRef+'&columns=title,id',scope:'all',selected:[]});
 const referenceCsv=await exportReference.text();
 eq(referenceCsv.split('\r\n')[0],'"Title","Reference"');yes(referenceCsv.includes(stableRef));yes(!referenceCsv.includes(publicationWithoutSubmission.id));
 // Duplication is current-author only and repeat-safe, and never clones approval or managed byline acceptance.
 const endpoint='/submissions/'+pending+'/duplicate',input={requestId:randomUUID(),editRevision:1};
 await req(endpoint,401,'','POST',input);await req(endpoint,404,other.token,'POST',input);await req(endpoint,403,viewer.token,'POST',input);
 await req(endpoint,400,owner.token,'POST',{...input,title:'Forged field'});await req(endpoint,409,owner.token,'POST',{...input,editRevision:99});const cookie=process.env.GITHUB_ACTIONS==='true'?'__Host-psf_session':'psf_session';const csrf=await fetch('http://localhost:4000/v1'+endpoint,{method:'POST',headers:{Origin:'https://wrong.invalid',Cookie:cookie+'='+owner.token,'Content-Type':'application/json'},body:JSON.stringify(input)});eq(csrf.status,403);
 const a=await req(endpoint,200,owner.token,'POST',input),b=await req(endpoint,200,owner.token,'POST',input);eq(a,b);subs.push(a.submission.id);
 yes(/^ART-\d{4}-\d{5,}$/.test(a.submission.code));
 const copied=(await db.query('select * from submissions where id=$1',[a.submission.id])).rows[0];eq(copied.status,'draft');eq(copied.details.original,false);eq(copied.details.agreement,false);eq(copied.details.coauthorConsent,false);eq(copied.details.coauthors,undefined);eq(copied.details.responseToReviewers,undefined);eq(copied.declaration_accepted_at,null);eq(copied.published_post_id,null);eq(copied.editor_id,null);
 eq((await db.query('select count(*)::int n from coauthor_invitations where submission_id=$1',[copied.id])).rows[0].n,0);eq((await db.query('select count(*)::int n from review_assignments where submission_id=$1',[copied.id])).rows[0].n,0);
 eq((await db.query('select body from submission_versions where submission_id=$1',[copied.id])).rows[0].body,'Original manuscript');
 await req('/submissions/'+first.sid+'/duplicate',409,owner.token,'POST',input);
 const concurrent={requestId:randomUUID(),editRevision:1};const copies=await Promise.all([req(endpoint,200,owner.token,'POST',concurrent),req(endpoint,200,owner.token,'POST',concurrent)]);eq(copies[0],copies[1]);subs.push(copies[0].submission.id);
 await db.query('update submissions set edit_revision=edit_revision+1 where id=$1',[pending]);eq(await req(endpoint,200,owner.token,'POST',input),a);await req(endpoint,409,owner.token,'POST',{requestId:randomUUID(),editRevision:1});
 // Each content family starts a fresh consent/review state; long titles remain within the editor limit.
 for(const type of ['Report','Research paper']){const source=await sub(owner,type,'submitted',undefined,{coauthors:[{userId:other.id,requestId:randomUUID(),requestVersion:1,name:'Test coauthor',institution:'Test institute'}],anonymised:true,responseFileId:randomUUID(),notUnderReview:true});await db.query('update submissions set title=$2 where id=$1',[source,'A'.repeat(220)]);const copy=await req('/submissions/'+source+'/duplicate',200,owner.token,'POST',{requestId:randomUUID(),editRevision:1});subs.push(copy.submission.id);const fresh=(await db.query('select * from submissions where id=$1',[copy.submission.id])).rows[0];eq(fresh.title.length,220);eq(fresh.details.anonymised,false);eq(fresh.details.notUnderReview,false);eq(fresh.details.responseFileId,undefined);eq(fresh.current_version,1);eq(fresh.details.coauthors,type==='Report'?undefined:[{name:'Test coauthor',institution:'Test institute'}]);}
 for(const status of ['deleted','removed_ban']){const source=await sub(owner,'Analysis',status);await req('/submissions/'+source+'/duplicate',409,owner.token,'POST',{requestId:randomUUID(),editRevision:1});}
 // Wait behind the same role lock used by real account updates, then invalidate access.
 for(const change of ['email','role','session']){const person=await fixture(['articles.submit','submission.create','submission.own']),source=await sub(person);await lock.query('begin');await lock.query("select pg_advisory_xact_lock(hashtext('psf-role-management'))");const waiting=fetch('http://localhost:4000/v1/submissions/'+source+'/duplicate',{method:'POST',headers:{Authorization:'Bearer '+person.token,'Content-Type':'application/json'},body:JSON.stringify({requestId:randomUUID(),editRevision:1})});let blocked=false;for(let i=0;i<100;i++){if((await db.query("select count(*)::int n from pg_stat_activity where wait_event='advisory' and query like '%psf-role-management%'")).rows[0].n){blocked=true;break;}await new Promise(r=>setTimeout(r,25));}yes(blocked);if(change==='email')await lock.query('update users set email_verified_at=null where id=$1',[person.id]);else if(change==='role')await lock.query('delete from platform_role_grants where user_id=$1',[person.id]);else await lock.query('update sessions set revoked_at=now() where user_id=$1',[person.id]);await lock.query('commit');eq((await waiting).status,403);eq((await db.query('select count(*)::int n from submissions where author_id=$1',[person.id])).rows[0].n,1);}
 // A revoked contributor cannot reuse even a successfully completed receipt.
 await db.query('delete from platform_role_grants where user_id=$1',[owner.id]);await req(endpoint,403,owner.token,'POST',input);
 eq(await digest(),before);
 const receipt={at:new Date().toISOString(),passed:checks,archiveRows:before.n,archiveChecksumUnchanged:true,productionChanged:false,scope:'Contributor PKT dates/read sorting/ownership; Admin geography, author roles, feature/read/archive filters; protected author photos and blind research; saved-view/CSV parity; stale, duplicate and concurrent copy requests with reset review/consent state.'};await writeFile('../docs/platform-v1/content-listings-api-verification.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{
 await lock.query('rollback');await lock.end();
 await db.query('delete from featured_placements where post_id=any($1::uuid[])',[posts]);await db.query('delete from content_locations where content_slug like $1',[marker+'%']);await db.query('delete from item_read_counts where item_id=any($1::uuid[])',[posts]);
 await db.query('delete from submissions where author_id=any($1::uuid[])',[users]);for(const id of posts)await db.query('delete from posts where id=$1',[id]);await db.query('delete from profile_photos where id=$1',[photoId]);for(const id of users)await db.query('delete from users where id=$1',[id]);for(const id of roles)await db.query('delete from platform_roles where id=$1',[id]);if(photoWritten)await unlink(path.join(mediaRoot,photoKey));await db.end();
}
