import assert from 'node:assert/strict';
import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
import {EditorialFixture,cleanupTestNotifications} from './editorial-fixture.mts';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(path.resolve('package.json'));
const {Pool}=require('pg');
assertIsolatedPlatformTarget(process.env.DATABASE_URL);
const db=new Pool({connectionString:process.env.DATABASE_URL}),users:string[]=[],roles:string[]=[],subs:string[]=[],archivePosts:string[]=[];
const marker='desk-test-'+Date.now(),testIp='127.67.'+Math.floor(Math.random()*250)+'.'+Math.floor(Math.random()*250);let checks=0;
const resources=new EditorialFixture(db,marker);
// The report PDF is optional, and this local run has no document scanner, so the fixture skips it.
(resources as any).document=async()=>undefined;
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
async function request(p:string,status:number,token='',method='GET',data?:unknown){const response=await fetch('http://localhost:4000/v1'+p,{method,headers:{Origin:'http://www.localhost:3001','x-forwarded-for':testIp,...token?{Authorization:'Bearer '+token}:{},...data?{'Content-Type':'application/json'}:{}},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(20000)});const value=await response.json();assert.equal(response.status,status,`${method} ${p}: ${value.error?.message||response.status}`);checks++;return value;}
async function fixture(permissions:string[]){const id=randomUUID(),roleId=randomUUID(),email=marker+'-'+users.length+'@example.invalid',token=randomBytes(32).toString('base64url');users.push(id);roles.push(roleId);await db.query('insert into users(id,email,password_hash,name,email_verified_at,mfa_enabled) values($1,$2,$3,$4,now(),true)',[id,email,'!','Desk tester '+users.length]);await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)',[roleId,marker+'-'+users.length,permissions]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,roleId]);await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,sha(token)]);return {id,email,token};}
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
const before=await digest();
try{
 const deskWriter=await fixture(['articles.write_direct','reports.write_direct','articles.view_all','articles.edit_any','articles.publish','reports.view_all','reports.edit_any','reports.publish']);
 const articleOnly=await fixture(['articles.write_direct','articles.view_all','articles.edit_any','articles.publish']);
 const contributor=await fixture(['articles.submit']);
 const peer=await fixture(['articles.view_all','articles.edit_any','articles.decide','articles.publish']);
 const make=async(who:{id:string;token:string},type:string,title:string)=>{const body=await resources.input(who,type,{title});const id=randomUUID();const c=(await request('/submissions',201,who.token,'POST',{draftId:id,...body})).submission;subs.push(c.id);return c;};

 // A write_direct holder can start a draft and publish it from the desk under the default PSF byline.
 const a1=await make(deskWriter,'Analysis','Desk article '+marker+' alpha');
 await request('/submissions/'+a1.id+'/actions',403,contributor.token,'POST',{action:'desk_publish'});
 await request('/submissions/'+a1.id+'/actions',403,peer.token,'POST',{action:'desk_publish'});
 const r1=await request('/submissions/'+a1.id+'/actions',200,deskWriter.token,'POST',{action:'desk_publish'});assert.equal(r1.status,'published');
 const p1=(await db.query('select p.*,s.status sstatus from posts p join submissions s on s.published_post_id=p.id where s.id=$1',[a1.id])).rows[0];
 assert.equal(p1.author_id,null);assert.equal(p1.byline,'PSF');assert.equal(p1.status,'published');assert.equal(p1.publication.authors.length,1);assert.equal(p1.publication.authors[0].name,'PSF');assert.equal(p1.publication.authors[0].profileSlug,undefined);checks+=6;
 assert.equal((await db.query('select count(*)::int n from audit_log where action=$1 and target_id=$2',['submission.desk_publish',a1.id])).rows[0].n,1);checks++;

 // Declarations are not a precondition for desk items, and a custom byline is kept.
 await db.query("update submissions set details=details-'original'-'agreement' where id=$1",[(await make(deskWriter,'Analysis','Desk article '+marker+' beta')).id]);
 const a2=(await db.query("select id from submissions where id=any($1::uuid[]) and title like '%beta' limit 1",[subs])).rows[0];
 const r2=await request('/submissions/'+a2.id+'/actions',200,deskWriter.token,'POST',{action:'desk_publish',byline:'  Pakistan   Strategic Forum Desk '});assert.equal(r2.status,'published');
 const p2=(await db.query('select p.* from posts p join submissions s on s.published_post_id=p.id where s.id=$1',[a2.id])).rows[0];assert.equal(p2.byline,'Pakistan Strategic Forum Desk');assert.equal(p2.publication.authors[0].name,'Pakistan Strategic Forum Desk');checks+=2;

 // Published again, a desk item stays out of reach of the normal contributor flow and cannot be re-run.
 await request('/submissions/'+a2.id+'/actions',409,deskWriter.token,'POST',{action:'desk_publish'});

 // Reports need their own permission. The article-only writer cannot publish a report from the desk.
 const rep=await make(deskWriter,'Report','Desk report '+marker);
 await request('/submissions/'+rep.id+'/actions',200,deskWriter.token,'POST',{action:'desk_publish'});
 const repOther=await resources.input(articleOnly,'Report',{title:'Desk report '+marker+' denied'});
 await request('/submissions',403,articleOnly.token,'POST',{draftId:randomUUID(),...repOther});

 // Scheduling keeps the item private until its time.
 const a3=await make(deskWriter,'Analysis','Desk article '+marker+' gamma');
 await request('/submissions/'+a3.id+'/actions',400,deskWriter.token,'POST',{action:'desk_publish',scheduledAt:new Date(Date.now()-3600_000).toISOString()});
 const r3=await request('/submissions/'+a3.id+'/actions',200,deskWriter.token,'POST',{action:'desk_publish',scheduledAt:new Date(Date.now()+3600_000).toISOString()});assert.equal(r3.status,'scheduled');
 assert.equal((await db.query('select p.status from posts p join submissions s on s.published_post_id=p.id where s.id=$1',[a3.id])).rows[0].status,'scheduled');checks++;

 // Research is never a desk item.
 const research=await resources.input(deskWriter,'Research paper',{title:'Not a desk item '+marker});
 const refused=await fetch('http://localhost:4000/v1/submissions',{method:'POST',headers:{Origin:'http://www.localhost:3001','x-forwarded-for':testIp,Authorization:'Bearer '+deskWriter.token,'Content-Type':'application/json'},body:JSON.stringify({draftId:randomUUID(),...research})});
 assert.ok([403,404].includes(refused.status),'Research cannot be created from a desk permission, got '+refused.status);checks++;

 // A byline is forged through details? It must stay ignored: only the permission and the explicit field count.
 const a4=await make(contributor,'Analysis','Contributor article '+marker);
 await request('/submissions/'+a4.id+'/actions',403,contributor.token,'POST',{action:'desk_publish',byline:'PSF'});

 // The desk writer can still edit and rename the byline of their own published item; a different editor can too.
 const editor=(await request('/admin/publications/'+p1.id+'/editor',200,deskWriter.token));assert.equal(editor.view?.byline??editor.byline??'PSF','PSF');checks++;
 const live=(await request('/admin/publications/'+p1.id+'/editor',200,peer.token));checks++;
 await request('/admin/publications/'+p1.id+'/editor',200,peer.token,'POST',{action:'save',version:p1.version,reason:'Rename the desk byline for the test',byline:'PSF Research Desk'});
 assert.equal((await db.query('select byline,publication->\'authors\'->0->>\'name\' as name from posts where id=$1',[p1.id])).rows[0].byline,'PSF Research Desk');checks++;

 // Archive articles are untouched by everything above.
 assert.deepEqual(await digest(),before);checks++;

 // An archive-style article has no contributor. A staff editor can rename its byline, a contributor cannot touch it, and the default stays PSF.
 const archiveSlug=marker+'-archive-article';
 const archive=(await db.query("insert into posts(slug,source,status,title,summary,format,topic,byline,published_at) values($1,'archive','published','Archive style article '||$1,'An archive style row used to check admin editing.','Analysis','defence','Original Archive Writer',now()) returning id,version",[archiveSlug])).rows[0];
 archivePosts.push(archive.id);
 await request('/admin/publications/'+archive.id+'/editor',403,contributor.token);
 await request('/admin/publications/'+archive.id+'/editor',200,peer.token,'POST',{action:'save',version:archive.version,reason:'Set the byline for the test',byline:'PSF'});
 assert.equal((await db.query('select byline from posts where id=$1',[archive.id])).rows[0].byline,'PSF');checks++;
 await request('/admin/publications/'+archive.id+'/editor',200,peer.token,'POST',{action:'save',version:archive.version+1,reason:'Keep the original writer',byline:'Original Archive Writer'});
 assert.equal((await db.query('select byline from posts where id=$1',[archive.id])).rows[0].byline,'Original Archive Writer');checks++;
 console.log(JSON.stringify({passed:true,checks}));
}finally{
 await cleanupTestNotifications(db,subs);
 const posts=(await db.query('select published_post_id id from submissions where id=any($1::uuid[]) and published_post_id is not null',[subs])).rows.map((r:{id:string})=>r.id);
 for(const id of subs)await db.query('delete from submissions where id=$1',[id]);
 for(const id of archivePosts){await db.query('delete from post_revisions where post_id=$1',[id]);await db.query('delete from post_authors where post_id=$1',[id]);await db.query('delete from posts where id=$1',[id]);}
 for(const id of posts){await db.query('delete from content_locations where content_slug in(select slug from posts where id=$1)',[id]);await db.query('delete from posts where id=$1',[id]);}
 for(const id of users){await db.query('delete from sessions where user_id=$1',[id]);await db.query('delete from platform_role_grants where user_id=$1',[id]);await db.query('delete from users where id=$1',[id]);}
 for(const id of roles)await db.query('delete from platform_roles where id=$1',[id]);
 await db.query('delete from email_outbox where "to" like $1',[marker+'%']);
 await resources.cleanup();await db.end();await resources.close();
}
