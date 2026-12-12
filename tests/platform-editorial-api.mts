import assert from 'node:assert/strict';
import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
import {EditorialFixture,cleanupTestNotifications} from './editorial-fixture.mts';
import { randomBytes,randomUUID,createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
const require=createRequire(path.resolve('package.json'));
const {Pool}=require('pg');const sharp=require('sharp');
assertIsolatedPlatformTarget(process.env.DATABASE_URL);
const db=new Pool({connectionString:process.env.DATABASE_URL}),users:string[]=[],roles:string[]=[],media:string[]=[],subs:string[]=[],posts:string[]=[],files:string[]=[];
const marker='editor-test-'+Date.now(),testIp='127.66.'+Math.floor(Math.random()*250)+'.'+Math.floor(Math.random()*250);let checks=0;
const resources=new EditorialFixture(db,marker);
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
async function request(p:string,status:number,token='',method='GET',data?:unknown){const response=await fetch('http://localhost:4000/v1'+p,{method,headers:{Origin:'http://www.localhost:3001','x-forwarded-for':testIp,...token?{Authorization:'Bearer '+token}:{},...data?{'Content-Type':'application/json'}:{}},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(20000)});const value=await response.json();assert.equal(response.status,status,`${method} ${p}: ${value.error?.message||response.status}`);checks++;return value;}
async function fixture(permissions:string[]){const id=randomUUID(),roleId=randomUUID(),email=marker+'-'+users.length+'@example.invalid',token=randomBytes(32).toString('base64url');users.push(id);roles.push(roleId);await db.query('insert into users(id,email,password_hash,name,email_verified_at,mfa_enabled) values($1,$2,$3,$4,now(),true)',[id,email,'!','Private author '+users.length]);await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)',[roleId,marker+'-'+users.length,permissions]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,roleId]);await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,sha(token)]);return {id,email,token};}
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
const before=await digest();const loc='test-location-'+randomUUID();
try{
 const author=await fixture(['articles.submit','reports.submit','research.submit']),other=await fixture(['articles.submit']),staff=await fixture(['articles.view_all','articles.decide','articles.publish','research.view_all','research.see_identities','research.screen','research.assign','research.final_decide','research.publish']),final=await fixture(['articles.view_all','articles.decide','articles.publish','research.view_all','research.final_decide','research.publish']),reviewer=await fixture(['research.review']);
 await db.query('insert into locations(id,name,region,country_code,country_name,lon,lat) values($1,$2,$3,$4,$5,0,0)',[loc,'Test-only place','south-asia','PK','Test fixture']);
 await db.query("insert into profiles(user_id,slug,affiliation,orcid,is_public) values($1,$2,'Unpublished private affiliation','0000-0002-1825-0097',false)",[author.id,marker+'-private-profile']);
 const image=await sharp({create:{width:1200,height:800,channels:3,background:'#eeeeee'}}).png().toBuffer(),form=new FormData();form.set('file',new Blob([image],{type:'image/png'}),'test-figure.png');form.set('alt','A plain test-only image');form.set('credit','Local automated fixture');form.set('caption','A disposable editorial test image.');
 const upload=await fetch('http://localhost:4000/v1/me/media',{method:'POST',headers:{Origin:'http://www.localhost:3001',Authorization:'Bearer '+author.token,'x-forwarded-for':testIp},body:form});assert.equal(upload.status,201);checks++;const m=(await upload.json()).media;media.push(m.id);
 const privateKey=(await db.query('select storage_key from media where id=$1',[m.id])).rows[0].storage_key;files.push(privateKey,privateKey.replace(/^private\//,''));
 const hidden=await fetch('http://localhost:4000/media/uploads/'+privateKey);assert.equal(hidden.status,404);checks++;
 await request('/me/media/'+m.id+'/file',404,other.token);
 const picture=await fetch('http://localhost:4000/v1/me/media/'+m.id+'/file',{headers:{Authorization:'Bearer '+author.token}});assert.equal(picture.status,200);checks++;
 const doc={type:'doc',content:[{type:'heading',attrs:{level:2},content:[{type:'text',text:'Evidence and assessment'}]},{type:'paragraph',content:[{type:'text',text:'Evidence supports careful independent analysis. '.repeat(90)}]},{type:'image',attrs:{mediaId:m.id,src:m.url,alt:'A plain test-only image'}}]};
 const details={takeaways:['A local test finding'],references:[{text:'Local test reference',url:'https://example.org/source'}],locationIds:[loc],cardImageId:m.id,coverImageId:await resources.image(author,'cover'),cardAlt:'A test image',coverAlt:'A test image',coverCaption:'Local test figure',coverCredit:'Local test',seoTitle:'Local editorial acceptance check',seoDescription:'A locally created fixture used only to verify publishing and draft safeguards within an isolated development database.',original:true,agreement:true,conflicts:'None'};
 const draftId=randomUUID(),input={draftId,type:'Analysis',title:'Local editorial acceptance check',abstract:'A local fixture checks rich-text versions and publication without modifying any historical article.',areaTopic:'defence',areaSub:'air',keywords:['local'],doc,details};
 const created=(await request('/submissions',201,author.token,'POST',input)).submission;subs.push(created.id);assert.equal(created.id,draftId);checks++;
 await request('/submissions?family=articles&scope=all',403,other.token);
 await request('/submissions?family=research&scope=all',403,reviewer.token);
 const listing=await request('/submissions?family=articles&page=1&q='+encodeURIComponent('Local editorial acceptance check'),200,author.token);assert.equal(listing.total,1);assert.equal(listing.pageSize,25);assert.equal(listing.submissions[0].id,created.id);checks+=3;
 const retry=(await request('/submissions',201,author.token,'POST',input)).submission;assert.equal(retry.id,created.id);checks++;
 assert.equal((await db.query('select count(*)::int n from submission_versions where submission_id=$1',[created.id])).rows[0].n,1);checks++;
 await request('/submissions/'+created.id,404,other.token);
 const saved=await request('/submissions/'+created.id,200,author.token,'PATCH',{editRevision:1,saveKind:'manual',doc,title:'Local editorial acceptance check revised'});
 await request('/submissions/'+created.id,409,author.token,'PATCH',{editRevision:1,title:'Stale edit must fail'});
 const concurrent=await Promise.all([1,2].map(n=>fetch('http://localhost:4000/v1/submissions/'+created.id,{method:'PATCH',headers:{Origin:'http://www.localhost:3001',Authorization:'Bearer '+author.token,'Content-Type':'application/json'},body:JSON.stringify({editRevision:saved.editRevision,saveKind:'manual',title:'Local editorial accepted edit '+n})})));assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,409]);checks++;
 const current=(await request('/submissions/'+created.id,200,author.token)).submission;assert.equal(current.versions.length,2);assert.equal(current.versions[1].metadata.title,'Local editorial acceptance check revised');checks+=2;
 const submit=()=>fetch('http://localhost:4000/v1/submissions/'+created.id+'/actions',{method:'POST',headers:{Origin:'http://www.localhost:3001',Authorization:'Bearer '+author.token,'Content-Type':'application/json'},body:JSON.stringify({action:'submit',declaration:true,editRevision:current.editRevision})});
 const submitted=await Promise.all([submit(),submit()]);assert.deepEqual(submitted.map(r=>r.status).sort(),[200,409]);checks++;
 await request('/submissions/'+created.id,409,author.token,'PATCH',{editRevision:current.editRevision,body:'Cannot edit a submitted manuscript.'});
 await request('/submissions/'+created.id+'/actions',403,author.token,'POST',{action:'claim'});
 const staffView=(await request('/submissions/'+created.id,200,staff.token)).submission;for(const wanted of ['publish','schedule','request_revisions','reject'])assert.ok(staffView.actions.some((a:any)=>a.action===wanted),wanted);assert.ok(!staffView.actions.some((a:any)=>['claim','recommend','approve','return_to_editor'].includes(a.action)));checks+=5;
 await request('/submissions/'+created.id+'/actions',403,author.token,'POST',{action:'publish'});checks++;
 await request('/submissions/'+created.id+'/actions',200,staff.token,'POST',{action:'claim'});
 const assignedQueue=await request('/submissions?scope=all&family=articles&editor='+staff.id+'&type=Analysis&q='+encodeURIComponent('Local editorial accepted edit'),200,staff.token);assert.equal(assignedQueue.total,1);assert.equal(assignedQueue.submissions[0].id,created.id);assert.equal(typeof assignedQueue.submissions[0].editorName,'string');checks+=3;
 const unassignedQueue=await request('/submissions?scope=all&family=articles&editor=unassigned&q='+encodeURIComponent('Local editorial accepted edit'),200,staff.token);assert.equal(unassignedQueue.total,0);checks++;

 const pub=()=>fetch('http://localhost:4000/v1/submissions/'+created.id+'/actions',{method:'POST',headers:{Origin:'http://www.localhost:3001',Authorization:'Bearer '+staff.token,'Content-Type':'application/json'},body:JSON.stringify({action:'publish'})});
 const published=await Promise.all([pub(),pub()]);assert.deepEqual(published.map(r=>r.status).sort(),[200,409]);checks++;
 const post=(await db.query('select p.* from posts p join submissions s on s.published_post_id=p.id where s.id=$1',[created.id])).rows[0];posts.push(post.id);assert.equal(post.doc.content[0].type,'heading');checks++;
 assert.equal(post.publication.kind,'article');assert.deepEqual(post.publication.takeaways,['A local test finding']);assert.equal(post.publication.references[0].text,'Local test reference');assert.ok(!JSON.stringify(post.publication).includes(author.email));assert.ok(!JSON.stringify(post.publication).includes('Unpublished private affiliation'));assert.ok(!JSON.stringify(post.publication).includes('0000-0002-1825-0097'));checks+=6;
 const publicArticle=(await request('/articles/'+post.slug,200));assert.equal(publicArticle.coverImage.caption,'Local test figure');assert.equal(publicArticle.publication.takeaways[0],'A local test finding');checks+=2;
 const nowPublic=(await db.query('select is_public,storage_key from media where id=$1',[m.id])).rows[0];assert.equal(nowPublic.is_public,true);const asset=await fetch('http://localhost:4000/media/uploads/'+nowPublic.storage_key);assert.equal(asset.status,200);checks+=2;
 assert.equal((await db.query('select count(*)::int n from content_locations where content_slug=$1',[post.slug])).rows[0].n,1);checks++;
 // Restoring a revision changes only the working copy and serialises concurrent restores.
 assert.deepEqual(post.live.publication,post.publication);checks++;
 const cmsEditor=await fixture([]);await db.query("insert into user_roles(user_id,role) values($1,'editor')",[cmsEditor.id]);
 const rev=(await db.query("select id from post_revisions where post_id=$1 and reason='publish'",[post.id])).rows[0];assert.ok(rev);checks++;
 await db.query("update posts set publication=jsonb_set(publication,'{takeaways}','[\"Private revised finding\"]'::jsonb),version=version+1 where id=$1",[post.id]);
 await request('/cms/posts/'+post.id+'/revisions/'+rev.id,403,other.token,'POST',{version:2});
 const restores=await Promise.all([1,2].map(()=>fetch('http://localhost:4000/v1/cms/posts/'+post.id+'/revisions/'+rev.id,{method:'POST',headers:{Origin:'http://www.localhost:3001',Authorization:'Bearer '+cmsEditor.token,'Content-Type':'application/json'},body:JSON.stringify({version:2})})));
 assert.deepEqual(restores.map(r=>r.status).sort(),[200,409]);checks++;
 const restored=(await db.query('select publication,live from posts where id=$1',[post.id])).rows[0];assert.deepEqual(restored.publication,{...post.publication,cardImageVersion:1,coverImageVersion:1});assert.deepEqual(restored.live,post.live);checks+=2;
 // Complete plain-text research meets the same submission rules as the rich editor.
 // Owner decision of 10 December 2026: an admin with the decision permissions keeps full authority over their own article; peer review stays separate.
 const selfAdmin=await fixture(['articles.submit','articles.view_all','articles.decide','articles.publish','research.submit','research.view_all','research.screen','research.assign','research.final_decide','research.publish']);
 const own=(await request('/submissions',201,selfAdmin.token,'POST',await resources.input(selfAdmin,'Analysis',{title:'An admin decides their own article'}))).submission;subs.push(own.id);
 await request('/submissions/'+own.id+'/actions',200,selfAdmin.token,'POST',{action:'submit',declaration:true});
 const ownView=(await request('/submissions/'+own.id+'?view=staff',200,selfAdmin.token)).submission;for(const wanted of ['publish','schedule','request_revisions','reject'])assert.ok(ownView.actions.some((a:any)=>a.action===wanted),'own item offers '+wanted);checks++;
 await request('/submissions/'+own.id+'/actions',200,selfAdmin.token,'POST',{action:'publish'});
 assert.equal((await db.query('select status from submissions where id=$1',[own.id])).rows[0].status,'published');checks++;
 const ownResearch=(await request('/submissions',201,selfAdmin.token,'POST',await resources.input(selfAdmin,'Research paper',{title:'An admin cannot screen their own paper',body:'Anonymous evidence and methods. '.repeat(60),coverNote:'Own research stays separate.',details:{humanParticipants:false}}))).submission;subs.push(ownResearch.id);
 await request('/submissions/'+ownResearch.id+'/actions',200,selfAdmin.token,'POST',{action:'submit',declaration:true});
 await request('/submissions/'+ownResearch.id+'/actions',403,selfAdmin.token,'POST',{action:'claim'});
 await request('/submissions/'+ownResearch.id+'/actions',403,selfAdmin.token,'POST',{action:'desk_reject',note:'Not allowed on your own paper.'});
 const paper=(await request('/submissions',201,author.token,'POST',await resources.input(author,'Research paper',{title:'Blind review workflow acceptance check',body:'Anonymous evidence and methods. '.repeat(60),coverNote:'Private author identity is never sent to reviewers.',details:{humanParticipants:false}}))).submission;subs.push(paper.id);
 await request('/submissions/'+paper.id+'/actions',200,author.token,'POST',{action:'submit',declaration:true});
 const blindEditor=await fixture(['research.view_all','research.screen']);
 const hiddenAuthorSearch=await request('/submissions?scope=all&family=research&q='+encodeURIComponent('Private author 1'),200,blindEditor.token);assert.ok(!hiddenAuthorSearch.submissions.some((s:any)=>s.id===paper.id));checks++;
 const allowedAuthorSearch=await request('/submissions?scope=all&family=research&q='+encodeURIComponent('Private author 1'),200,staff.token);assert.ok(allowedAuthorSearch.submissions.some((s:any)=>s.id===paper.id));checks++;

 await request('/submissions/'+paper.id+'/reviewers',400,staff.token,'POST',{reviewerId:author.id});
 const a=(await request('/submissions/'+paper.id+'/reviewers',201,staff.token,'POST',{reviewerId:reviewer.id})).assignment;
 assert.equal((await db.query("select metadata->>'title' as title from submission_versions where submission_id=$1 and version=1",[paper.id])).rows[0]?.title,'Blind review workflow acceptance check','Frozen metadata must exist before later edits');checks++;
 await db.query("update submissions set title='Later private draft title' where id=$1",[paper.id]);
 const frozenReview=await request('/reviews/'+a.id,200,reviewer.token);assert.equal(frozenReview.submission.title,'Blind review workflow acceptance check');checks++;
 const frozenSubmission=(await request('/submissions/'+paper.id,200,reviewer.token)).submission;assert.equal(frozenSubmission.title,'Blind review workflow acceptance check');checks++;
 await request('/reviews/'+a.id,401);await request('/reviews/'+a.id,403,other.token);
 const blind=await request('/reviews/'+a.id,200,reviewer.token);assert.ok(!JSON.stringify(blind).includes(author.email));assert.ok(!JSON.stringify(blind).includes('Private author identity'));assert.ok(!('authorId' in blind.submission));checks+=3;
 await request('/reviews/'+a.id,400,reviewer.token,'POST',{action:'accept'});
 await request('/reviews/'+a.id,200,reviewer.token,'POST',{action:'accept',declaration:true});
 const otherReviewer=await fixture(['research.review']);await request('/submissions/'+paper.id+'/reviewers',201,staff.token,'POST',{reviewerId:otherReviewer.id});
 await request('/submissions/'+paper.id+'/actions',200,staff.token,'POST',{action:'send_to_review',screening:{inScope:true,anonymised:true,formatting:true,references:true,wordCount:true}});
 const scores={originality:4,methodology:4,evidence:4,clarity:4,relevance:4};
 const reviewSave=await request('/reviews/'+a.id,200,reviewer.token,'POST',{action:'save',draftRevision:1,recommendation:'minor_revisions',commentsToAuthor:'More evidence is needed.',scores});
 await request('/reviews/'+a.id,409,reviewer.token,'POST',{action:'save',draftRevision:1,recommendation:'reject',commentsToAuthor:'Stale overwrite must fail.'});
 await request('/reviews/'+a.id,200,reviewer.token,'POST',{action:'submit',draftRevision:reviewSave.draftRevision,recommendation:'minor_revisions',commentsToAuthor:'Please clarify the methodology and add a detailed explanation of the evidence selection criteria, with references for the key findings.',commentsToEditor:'Confidential local note',scores,declaration:true});
 await request('/reviews/'+a.id,409,reviewer.token,'POST',{action:'save',draftRevision:3,commentsToAuthor:'Cannot change a locked review'});
 const authorView=(await request('/submissions/'+paper.id,200,author.token)).submission;assert.ok(!JSON.stringify(authorView).includes(reviewer.email));assert.ok(!JSON.stringify(authorView).includes('Confidential local note'));checks+=2;
 await request('/submissions/'+paper.id+'/actions',400,staff.token,'POST',{action:'recommend'}); // Preserve two-review minimum.
 assert.deepEqual(await digest(),before);checks++;
 console.log(JSON.stringify({at:new Date().toISOString(),passed:checks,archiveRows:before.n,archiveChecksumUnchanged:true,scope:'isolated psf_platform_v1',productionChanged:false},null,2));
}finally{
 // Only the fixture IDs created above are removed. Audit records remain append-only.
 await cleanupTestNotifications(db,subs);
 for(const id of subs)await db.query('delete from submissions where id=$1',[id]);
 const createdPosts=(await db.query('select id from posts where author_id=any($1::uuid[])',[users])).rows.map((p:{id:string})=>p.id);
 for(const id of new Set([...posts,...createdPosts])){await db.query('delete from content_locations where content_slug in(select slug from posts where id=$1)',[id]);await db.query('delete from posts where id=$1',[id]);}
 for(const id of media)await db.query('delete from media where id=$1',[id]);
 await db.query('delete from locations where id=$1',[loc]);
 for(const id of users){await db.query('delete from sessions where user_id=$1',[id]);await db.query('delete from platform_role_grants where user_id=$1',[id]);await db.query('delete from users where id=$1',[id]);}
 for(const id of roles)await db.query('delete from platform_roles where id=$1',[id]);
 await db.query('delete from email_outbox where "to" like $1',[marker+'%']);
 const mediaDir=path.resolve(process.env.MEDIA_DIR||'../media');for(const file of files)await fs.unlink(path.join(mediaDir,file)).catch(()=>{});
 await resources.cleanup();await db.end();await resources.close();
}
