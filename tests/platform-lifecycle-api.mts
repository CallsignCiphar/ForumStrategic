import assert from 'node:assert/strict';
import {EditorialFixture,completeText,cleanupTestNotifications} from './editorial-fixture.mts';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(path.resolve('package.json'));
const {Pool}=require('pg');
const address=new URL(process.env.DATABASE_URL!);
assert.equal(address.hostname,'127.0.0.1');assert.equal(address.port,'5433');assert.equal(address.pathname,'/psf_platform_v1');
const db=new Pool({connectionString:process.env.DATABASE_URL}),userIds:string[]=[],roleIds:string[]=[],submissionIds:string[]=[];
const marker='lifecycle-'+Date.now(),origin='http://www.localhost:3001';
let checks=0,servicePool:any;
const resources=new EditorialFixture(db,marker);
const sha=(v:string)=>createHash('sha256').update(v).digest('hex');
type Actor={id:string;email:string;token:string;roleId:string};
const baseline=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
async function fixture(permissions:string[]):Promise<Actor>{
 const id=randomUUID(),roleId=randomUUID(),token=randomBytes(32).toString('base64url'),email=marker+'-'+userIds.length+'@example.invalid';userIds.push(id);roleIds.push(roleId);
 await db.query('insert into users(id,email,password_hash,name,email_verified_at,mfa_enabled) values($1,$2,$3,$4,now(),true)',[id,email,'!','Private lifecycle fixture '+userIds.length]);
 await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)',[roleId,marker+'-'+id,permissions]);
 await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,roleId]);
 await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,sha(token)]);
 return {id,roleId,token,email};
}
async function request(p:string,status:number,actor?:Actor,method='GET',data?:unknown,requestOrigin=origin){
 const res=await fetch('http://localhost:4000/v1'+p,{method,headers:{Origin:requestOrigin,...actor?{Authorization:'Bearer '+actor.token}:{},...data===undefined?{}:{'Content-Type':'application/json'}},body:data===undefined?undefined:JSON.stringify(data),signal:AbortSignal.timeout(30000)});
 const value=await res.json();assert.equal(res.status,status,`${method} ${p}: ${value.error?.message||res.status}`);checks++;return value;
}
async function state(id:string,actor:Actor){return (await request('/submissions/'+id,200,actor)).submission;}
async function draft(actor:Actor,type='Analysis',details:object={}){
 const s=(await request('/submissions',201,actor,'POST',await resources.input(actor,type,{title:marker+' '+type,abstract:'A private local fixture verifies state and access boundaries without changing original publications.',body:'Evidence supports independent assessment and careful review. '.repeat(70),details}))).submission;submissionIds.push(s.id);return s.id;
}
const scores={originality:4,methodology:4,evidence:4,clarity:4,relevance:4};
const feedback='Please clarify the research methods, explain the selection of evidence, and respond to each point with supporting references and a clear rationale.';
async function submitReview(id:string,actor:Actor,recommendation:string,authorFeedback=feedback){
 const r=(await request('/reviews/'+id,200,actor)).review;
 await request('/reviews/'+id,200,actor,'POST',{action:'submit',draftRevision:r.draftRevision,commentsDoc:r.commentsDoc||undefined,passageComments:r.passageComments,recommendation,commentsToAuthor:authorFeedback,commentsToEditor:'PRIVATE_EDITOR_ONLY',scores,declaration:true});
}
const before=await baseline();
try{
 const {textChanges}=await import('../frontend/src/lib/text-diff.ts');
 for(const [beforeText,afterText] of [['a\nb\nc','a\nnew\nc'],['same','same'],['','added'],[Array.from({length:400},(_,i)=>'old'+i).join('\n'),Array.from({length:400},(_,i)=>'new'+i).join('\n')]]){
  const changes=textChanges(beforeText,afterText);assert.equal(changes.filter(c=>c.kind!=='added').map(c=>c.text).join('\n'),beforeText);assert.equal(changes.filter(c=>c.kind!=='removed').map(c=>c.text).join('\n'),afterText);checks+=2;
 }
 const author=await fixture(['articles.submit','reports.submit','research.submit']),other=await fixture(['articles.submit']);
 const editor=await fixture(['articles.view_all','articles.decide','articles.delete','reports.view_all','reports.delete','research.view_all','research.screen','research.assign','research.final_decide','research.publish','research.delete','research.see_identities']);
 const final=await fixture(['research.view_all','research.final_decide','research.publish']),blindStaff=await fixture(['research.view_all']);
 const reviewers=await Promise.all([1,2,3].map(()=>fixture(['research.review'])));
 // Direct routes and object identifiers cannot substitute for permission, MFA or an active session.
 const id=await draft(author);await request('/submissions/'+id,401);await request('/submissions/'+id,404,other);
 await request('/submissions/'+id+'/versions/1/restore',404,other,'POST',{editRevision:1});
 await request('/submissions/'+id+'/restore',403,other,'POST',{editRevision:1,reason:'Unauthorized restoration attempt.'});
 await db.query('update users set mfa_enabled=false where id=$1',[editor.id]);
 await request('/submissions/'+id,403,editor);await request('/submissions?scope=all&family=articles',403,editor);
 await db.query('update users set mfa_enabled=true where id=$1',[editor.id]);
 const csrf=await fetch('http://localhost:4000/v1/submissions/'+id,{method:'DELETE',headers:{Origin:'https://untrusted.example',Cookie:'psf_session='+author.token,'Content-Type':'application/json'},body:JSON.stringify({editRevision:1})});assert.equal(csrf.status,403);checks++;
 // Freeze one draft version, then restore it as a new snapshot without deleting either existing version.
 let s=await state(id,author);
 await request('/submissions/'+id,200,author,'PATCH',{editRevision:s.editRevision,title:'Earlier saved title',saveKind:'manual'});
 s=await state(id,author);await request('/submissions/'+id,200,author,'PATCH',{editRevision:s.editRevision,title:'Newer saved title',body:'Replacement draft text. '.repeat(70),saveKind:'manual'});
 s=await state(id,author);assert.equal(s.currentVersion,2);checks++;
 const oldVersions=(await db.query('select version,body,metadata,frozen_at from submission_versions where submission_id=$1 order by version',[id])).rows;
 await request('/submissions/'+id+'/versions/1/restore',409,author,'POST',{editRevision:1});
 await request('/submissions/'+id+'/versions/2/restore',404,author,'POST',{editRevision:s.editRevision});
 const restored=await request('/submissions/'+id+'/versions/1/restore',200,author,'POST',{editRevision:s.editRevision});
 assert.equal(restored.version,3);checks++;
 s=await state(id,author);assert.equal(s.title,'Earlier saved title');assert.equal(s.versions.length,3);checks+=2;
 const retained=(await db.query('select version,body,metadata,frozen_at from submission_versions where submission_id=$1 and version<=2 order by version',[id])).rows;
 assert.deepEqual(retained,oldVersions);checks++;
 await request('/submissions/'+id,400,author,'DELETE');
 await request('/submissions/'+id,409,author,'DELETE',{editRevision:1});
 await request('/submissions/'+id,200,author,'DELETE',{editRevision:s.editRevision});
 s=await state(id,author);assert.equal(s.status,'deleted');assert.equal(s.versions.length,3);checks+=2;
 await request('/submissions/'+id,409,author,'PATCH',{editRevision:s.editRevision,title:'Cannot edit deleted work'});
 await request('/submissions/'+id+'/actions',409,author,'POST',{action:'submit',declaration:true,editRevision:s.editRevision});
 const normal=await request('/submissions?family=articles&page=1',200,author);assert.ok(!normal.submissions.some((x:any)=>x.id===id));checks++;
 const deleted=await request('/submissions?family=articles&status=deleted&page=1',200,author);assert.ok(deleted.submissions.some((x:any)=>x.id===id));checks++;
 await request('/submissions/'+id+'/restore',403,author,'POST',{editRevision:s.editRevision,reason:'Author cannot bypass staff restoration.'});
 await request('/submissions/'+id+'/restore',409,editor,'POST',{editRevision:1,reason:'Stale restoration attempt.'});
 await request('/submissions/'+id+'/restore',200,editor,'POST',{editRevision:s.editRevision,reason:'Restoring the inadvertently deleted draft.'});
 assert.equal((await state(id,author)).status,'draft');checks++;
 // Expiration is enforced by the API even when a client retains an old restore button.
 s=await state(id,author);await request('/submissions/'+id,200,author,'DELETE',{editRevision:s.editRevision});
 await db.query("update submissions set deleted_at=now()-interval '31 days' where id=$1",[id]);s=await state(id,author);
 await request('/submissions/'+id+'/restore',409,editor,'POST',{editRevision:s.editRevision,reason:'Expired restoration must be rejected.'});
 // Concurrent restores cannot both consume the same revision.
 const race=await draft(author);let rs=await state(race,author);
 await request('/submissions/'+race,200,author,'PATCH',{editRevision:rs.editRevision,title:'Original race version',saveKind:'manual'});rs=await state(race,author);
 await request('/submissions/'+race,200,author,'PATCH',{editRevision:rs.editRevision,title:'New race version',saveKind:'manual'});rs=await state(race,author);
 const restoreRace=await Promise.all([1,2].map(()=>fetch('http://localhost:4000/v1/submissions/'+race+'/versions/1/restore',{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+author.token,'Content-Type':'application/json'},body:JSON.stringify({editRevision:rs.editRevision})})));
 assert.deepEqual(restoreRace.map(r=>r.status).sort(),[200,409]);checks++;
 // Formatting returns remain distinct from peer-review revisions.
 const formatting=await draft(author,'Research paper');await request('/submissions/'+formatting+'/actions',200,author,'POST',{action:'submit',declaration:true});
 await request('/submissions/'+formatting+'/actions',403,other,'POST',{action:'return_formatting',note:'Please correct the manuscript formatting.'});
 await request('/submissions/'+formatting+'/actions',400,editor,'POST',{action:'return_formatting',note:'short'});
 await request('/submissions/'+formatting+'/actions',200,editor,'POST',{action:'return_formatting',note:'Please remove identifying headers and correct heading styles.'});
 s=await state(formatting,author);assert.equal(s.status,'returned_formatting');checks++;
 const tasks=await request('/portal/overview',200,author);assert.ok(tasks.revisions.some((v:any)=>v.id===formatting),JSON.stringify({expected:formatting,tasks:tasks.revisions,counts:tasks.counts}));checks++;
 await request('/submissions/'+formatting+'/actions',400,author,'POST',{action:'resubmit'});
 await request('/submissions/'+formatting,200,author,'PATCH',{editRevision:s.editRevision,title:'Formatting corrected',saveKind:'manual'});
 await request('/submissions/'+formatting+'/actions',200,author,'POST',{action:'resubmit',declaration:true});assert.equal((await state(formatting,author)).status,'submitted');checks++;
 // Family-specific withdrawal and frozen review copies.
 for(const family of ['Analysis','Report','Research paper']){
  const sid=await draft(author,family);await request('/submissions/'+sid+'/actions',200,author,'POST',{action:'submit',declaration:true});
  const frozen=(await state(sid,author)).versions[0];
  await request('/submissions/'+sid+'/actions',403,other,'POST',{action:'withdraw',note:'Unauthorized withdrawal attempt'});
  await request('/submissions/'+sid+'/actions',400,author,'POST',{action:'withdraw'});
  await request('/submissions/'+sid+'/actions',400,author,'POST',{action:'withdraw',note:'too short'});
  await request('/submissions/'+sid+'/actions',200,author,'POST',{action:'withdraw',note:'Reconsidering this manuscript before review.'});
  const withdrawn=await state(sid,author);assert.equal(withdrawn.status,family==='Research paper'?'withdrawn':'draft');checks++;
  await request('/submissions/'+sid, family==='Research paper'?409:200,author,'PATCH',{editRevision:withdrawn.editRevision,title:'Revised after withdrawal'});
  const preserved=(await db.query('select body,metadata from submission_versions where submission_id=$1 and version=$2',[sid,frozen.version])).rows[0];assert.equal(preserved.body,frozen.body);assert.deepEqual(preserved.metadata,frozen.metadata);checks+=2;
 }
 async function reviewedPaper(recs:string[],outstanding=false){
  const sid=await draft(author,'Research paper');await request('/submissions/'+sid+'/actions',200,author,'POST',{action:'submit',declaration:true});
  await request('/submissions/'+sid+'/actions',200,editor,'POST',{action:'claim'});
  const assignments=[];
  for(let i=0;i<2;i++){const a=(await request('/submissions/'+sid+'/reviewers',201,editor,'POST',{reviewerId:reviewers[i].id})).assignment;assignments.push(a);await request('/reviews/'+a.id,200,reviewers[i],'POST',{action:'accept',declaration:true});if(i===0)await request('/submissions/'+sid+'/actions',400,editor,'POST',{action:'send_to_review',screening:{inScope:true,anonymised:true,formatting:true,references:true,wordCount:true}});}
  if(outstanding)assignments.push((await request('/submissions/'+sid+'/reviewers',201,editor,'POST',{reviewerId:reviewers[2].id})).assignment);
  await request('/submissions/'+sid+'/actions',400,editor,'POST',{action:'send_to_review'});
  await request('/submissions/'+sid+'/actions',200,editor,'POST',{action:'send_to_review',screening:{inScope:true,anonymised:true,formatting:true,references:true,wordCount:true}});
  await request('/reviews/'+assignments[0].id,404,reviewers[1]);
  await request('/reviews/'+assignments[0].id,400,reviewers[0],'POST',{action:'submit',recommendation:'accept',declaration:true});
  await request('/reviews/'+assignments[0].id,400,reviewers[0],'POST',{action:'submit',draftRevision:1,recommendation:'accept',scores:{...scores,clarity:6},declaration:true});
  const comment={id:randomUUID(),block:0,start:0,end:8,comment:'Explain this evidence in the methods section.'};
  const rich={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:feedback,marks:[{type:'bold'}]}]}]};
  await request('/reviews/'+assignments[0].id,400,reviewers[0],'POST',{action:'save',draftRevision:1,commentsDoc:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'unsafe',marks:[{type:'link',attrs:{href:'javascript:alert(1)'}}]}]}]}});
  await request('/reviews/'+assignments[0].id,400,reviewers[0],'POST',{action:'save',draftRevision:1,passageComments:[{...comment,block:9999}]});
  await request('/reviews/'+assignments[0].id,400,reviewers[0],'POST',{action:'save',draftRevision:1,passageComments:[comment,comment]});
  await request('/reviews/'+assignments[0].id,200,reviewers[0],'POST',{action:'save',draftRevision:1,commentsDoc:rich,passageComments:[{...comment,quote:'FORGED QUOTATION'}],scores});
  const saved=(await request('/reviews/'+assignments[0].id,200,reviewers[0])).review;
  assert.equal(saved.passageComments[0].quote,'Evidence');assert.ok(!JSON.stringify(saved).includes('FORGED QUOTATION'));assert.equal(saved.commentsDoc.content[0].content[0].marks[0].type,'bold');checks+=3;
  assert.ok(!(await state(sid,author)).reviews.length);checks++;
  await request('/reviews/'+assignments[0].id,409,reviewers[0],'POST',{action:'save',draftRevision:1,commentsDoc:rich});
  await submitReview(assignments[0].id,reviewers[0],recs[0]);
  const anonymous=(await state(sid,author)).reviews[0];assert.equal(anonymous.passageComments[0].quote,'Evidence');assert.ok(anonymous.commentsDoc);checks+=2;
  assert.equal((await state(sid,editor)).status,'in_review');checks++;
  await request('/submissions/'+sid+'/actions',400,editor,'POST',{action:'recommend'});
  await submitReview(assignments[1].id,reviewers[1],recs[1]);
  return {sid,assignments};
 }
 // Closing the last outstanding assignment must aggregate completed reviews, without bypassing final approval.
 const closingWorker=await import('../backend/src/server/review-reminders.ts');servicePool=(await import('../backend/src/db/client.ts')).pool;
 for(const closure of ['decline','cancel','expire','unavailable']){
  const p=await reviewedPaper(['accept','accept'],true),third=p.assignments[2];
  assert.equal((await state(p.sid,editor)).status,'in_review');checks++;
  const frozen=(await db.query('select id,status,recommendation,comments_to_author,submitted_at from review_assignments where submission_id=$1 and status=$2 order by id',[p.sid,'submitted'])).rows;
  assert.equal(frozen.length,2);checks++;
  if(closure==='decline')await request('/reviews/'+third.id,200,reviewers[2],'POST',{action:'decline',reason:'expertise',note:'This subject is outside my current specialism.',suggestedReviewer:'Private replacement suggestion'});
  if(closure==='cancel')await request('/submissions/'+p.sid+'/reviewers',200,editor,'POST',{reviewerId:reviewers[2].id,cancel:true});
  if(closure==='expire'){await db.query("update review_assignments set created_at=now()-interval '6 days' where id=$1",[third.id]);await closingWorker.processResearchDeadlines();}
  if(closure==='unavailable'){
   await request('/reviews/'+third.id,200,reviewers[2],'POST',{action:'accept',declaration:true});
   await db.query('delete from platform_role_grants where user_id=$1',[reviewers[2].id]);
   await db.query("update review_assignments set due_at=now()-interval '1 minute' where id=$1",[third.id]);await closingWorker.processResearchDeadlines();
   await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[reviewers[2].id,reviewers[2].roleId]);
  }
  const closed=await state(p.sid,editor);assert.equal(closed.status,'awaiting_approval');assert.equal(closed.currentVersion,1);checks+=2;
  assert.deepEqual((await db.query('select id,status,recommendation,comments_to_author,submitted_at from review_assignments where submission_id=$1 and status=$2 order by id',[p.sid,'submitted'])).rows,frozen);checks++;
  await request('/reviews/'+third.id,404,reviewers[2]);
  await request('/submissions/'+p.sid+'/actions',403,editor,'POST',{action:'approve'});
 }
 // Current verification governs both picker visibility and anonymous manuscript access.
 const eligibility=await draft(author,'Research paper');await request('/submissions/'+eligibility+'/actions',200,author,'POST',{action:'submit',declaration:true});
 const eligibilityAssignment=(await request('/submissions/'+eligibility+'/reviewers',201,editor,'POST',{reviewerId:reviewers[2].id})).assignment;
 await db.query('update users set email_verified_at=null where id=$1',[reviewers[2].id]);
 assert.ok(!(await request('/staff/reviewers',200,editor)).reviewers.some((u:any)=>u.id===reviewers[2].id));checks++;
 await request('/reviews/'+eligibilityAssignment.id,403,reviewers[2]);
 await request('/reviews/'+eligibilityAssignment.id,403,reviewers[2],'POST',{action:'accept',declaration:true});
 await request('/submissions/'+eligibility+'/reviewers',200,editor,'POST',{reviewerId:reviewers[2].id,cancel:true});
 await request('/submissions/'+eligibility+'/reviewers',400,editor,'POST',{reviewerId:reviewers[2].id});
 await db.query("update users set email_verified_at=now(),status='suspended',suspended_until=now()-interval '1 minute' where id=$1",[reviewers[2].id]);
 assert.ok((await request('/staff/reviewers',200,editor)).reviewers.some((u:any)=>u.id===reviewers[2].id));checks++;
 await request('/submissions/'+eligibility+'/reviewers',201,editor,'POST',{reviewerId:reviewers[2].id});
 await db.query("update users set status='active',suspended_until=null where id=$1",[reviewers[2].id]);
 await request('/submissions/'+eligibility+'/reviewers',200,editor,'POST',{reviewerId:reviewers[2].id,cancel:true});
 await db.query('update users set email_verified_at=null where id=$1',[editor.id]);await request('/staff/reviewers',403,editor);await request('/submissions/'+eligibility+'/reviewers',403,editor,'POST',{reviewerId:reviewers[2].id});await db.query('update users set email_verified_at=now() where id=$1',[editor.id]);
 // Repeat rounds cannot silently reuse a reviewer whose verification was revoked.
 const missingReviewer=await reviewedPaper(['minor_revisions','accept']);let pending=await state(missingReviewer.sid,author);
 await request('/submissions/'+missingReviewer.sid,200,author,'PATCH',{editRevision:pending.editRevision,details:{...pending.details,responseToReviewers:'The revised method addresses every point raised in the anonymous feedback.'},saveKind:'manual'});
 await db.query('update users set email_verified_at=null where id=$1',[reviewers[1].id]);
 await request('/submissions/'+missingReviewer.sid+'/actions',200,author,'POST',{action:'resubmit',declaration:true});
 const repeated=(await db.query('select reviewer_id from review_assignments where submission_id=$1 and version=2',[missingReviewer.sid])).rows;
 assert.deepEqual(repeated.map((a:any)=>a.reviewer_id),[reviewers[0].id]);checks++;
 assert.equal((await state(missingReviewer.sid,editor)).status,'desk_review');checks++;
 await db.query('update users set email_verified_at=now() where id=$1',[reviewers[1].id]);
 // Close the remaining pending invitation so later workload assertions stay isolated.
 await request('/submissions/'+missingReviewer.sid+'/reviewers',200,editor,'POST',{reviewerId:reviewers[0].id,cancel:true});
 const good=await reviewedPaper(['accept','accept']);assert.equal((await state(good.sid,editor)).status,'awaiting_approval');checks++;
 await request('/submissions/'+good.sid+'/actions',403,editor,'POST',{action:'request_minor_edits',note:'Please make the final wording adjustments.'});
 await request('/submissions/'+good.sid+'/actions',200,final,'POST',{action:'request_minor_edits',note:'Please clarify the last sentence without changing the research findings.'});
 s=await state(good.sid,author);assert.equal(s.status,'minor_edits');checks++;
 await request('/submissions/'+good.sid,409,author,'PATCH',{editRevision:s.editRevision,type:'Analysis'});
 await request('/submissions/'+good.sid,200,author,'PATCH',{editRevision:s.editRevision,body:completeText('The final wording preserves the approved evidence and conclusions. '.repeat(70),3000),saveKind:'manual'});
 await request('/submissions/'+good.sid+'/actions',200,author,'POST',{action:'resubmit',declaration:true});s=await state(good.sid,author);assert.equal(s.status,'awaiting_approval');assert.equal(s.reviews.length,2);assert.equal(s.currentVersion,2);checks+=3;
 const stored=(await db.query('select reviewed_version from submissions where id=$1',[good.sid])).rows[0];assert.equal(stored.reviewed_version,1);checks++;
 await request('/submissions/'+good.sid+'/actions',403,editor,'POST',{action:'approve'});
 await request('/submissions/'+good.sid+'/actions',200,final,'POST',{action:'approve'});
 // Automatic revision outcome then a fresh invitation for each eligible prior reviewer.
 const revised=await reviewedPaper(['minor_revisions','accept']);for(let index=0;index<revised.assignments.length;index++)await db.query("update review_assignments set created_at=now()-$2*interval '1 hour' where id=$1",[revised.assignments[index].id,3-index]);s=await state(revised.sid,author);assert.equal(s.status,'revisions_requested');checks++;const firstRoundLabels=[s.reviews.find((row:any)=>row.recommendation==='minor_revisions').label,s.reviews.find((row:any)=>row.recommendation==='accept').label];
 const orderedTimeline=(await state(revised.sid,author)).events;assert.ok(orderedTimeline.findLastIndex((event:any)=>event.kind==='review_submit')<orderedTimeline.findIndex((event:any)=>event.kind==='revisions_requested'),'All review receipts precede the resulting revision decision');checks++;
 await db.query("update submission_events set created_at='2026-10-01T00:00:00Z' where submission_id=$1",[revised.sid]);
 const tiedTimeline=(await state(revised.sid,author)).events;assert.deepEqual(tiedTimeline.map((event:any)=>event.kind),orderedTimeline.map((event:any)=>event.kind),'Equal transaction timestamps preserve the actual recorded workflow order');checks++;
 assert.ok(!JSON.stringify(s).includes('PRIVATE_EDITOR_ONLY'));for(const reviewer of reviewers)assert.ok(!JSON.stringify(s).includes(reviewer.email));checks+=4;
 await request('/submissions/'+revised.sid,200,author,'PATCH',{editRevision:s.editRevision,body:completeText('The revised version explains the selection method and evaluation. '.repeat(70),3000),saveKind:'manual'});
 s=await state(revised.sid,author);await request('/submissions/'+revised.sid+'/actions',400,author,'POST',{action:'resubmit',editRevision:s.editRevision});
 await request('/submissions/'+revised.sid,200,author,'PATCH',{editRevision:s.editRevision,details:{...s.details,responseToReviewers:'We have clarified the methods and provided a reasoned response to each anonymous review point.'},saveKind:'manual'});
 s=await state(revised.sid,author);await request('/submissions/'+revised.sid+'/actions',200,author,'POST',{action:'resubmit',declaration:true,editRevision:s.editRevision});
 s=await state(revised.sid,author);assert.equal(s.status,'in_review');checks++;
 const next=(await db.query('select * from review_assignments where submission_id=$1 and version=$2 order by reviewer_id',[revised.sid,s.currentVersion])).rows;
 assert.equal(next.length,2);assert.deepEqual(next.map((a:any)=>a.reviewer_id).sort(),reviewers.slice(0,2).map(u=>u.id).sort());checks+=2;
 for(const reviewer of reviewers.slice(0,2)){
  const assignment=next.find((a:any)=>a.reviewer_id===reviewer.id);
  const view=await request('/reviews/'+assignment.id,200,reviewer);assert.equal(view.previousRound.version,1);assert.ok(view.responseToReviewers.includes('clarified'));checks+=2;
  for(const forbidden of [author.email,author.id,'PRIVATE_EDITOR_ONLY',reviewers.find(u=>u.id!==reviewer.id)!.email]){assert.ok(!JSON.stringify(view).includes(forbidden),'Blind previous-round DTO leaked a restricted field');checks++;}
  await db.query("update review_assignments set created_at=now()-$2*interval '1 second' where id=$1",[assignment.id,reviewers.indexOf(reviewer)+1]);await request('/reviews/'+assignment.id,200,reviewer,'POST',{action:'accept',declaration:true});await submitReview(assignment.id,reviewer,'accept','Returning reviewer '+reviewers.indexOf(reviewer)+': '+feedback);
 }
 const returnedReviews=await state(revised.sid,author);assert.equal(returnedReviews.status,'awaiting_approval');checks++;for(let index=0;index<2;index++){assert.equal(returnedReviews.reviews.find((row:any)=>row.commentsToAuthor.startsWith('Returning reviewer '+index+':')).label,firstRoundLabels[index],'A returning reviewer keeps the same anonymous label even when next-round invitation order changes');checks++;}
 const pdfRound=await reviewedPaper(['minor_revisions','accept']);s=await state(pdfRound.sid,author);
 const responseFileId=await resources.document(author,'research_response');
 await request('/submissions/'+pdfRound.sid,200,author,'PATCH',{editRevision:s.editRevision,body:completeText('The revised manuscript addresses the reviewer comments in the attached response.',3000),details:{...s.details,responseToReviewers:'',responseFileId},saveKind:'manual'});
 await request('/submissions/'+pdfRound.sid+'/actions',200,author,'POST',{action:'resubmit',declaration:true});
 assert.equal((await state(pdfRound.sid,author)).status,'in_review');checks++;
 // Reject/conflicting outcomes cannot be turned into approval by a forged recommend request.
 for(const recommendations of [['reject','accept'],['reject','reject'],['major_revisions','accept']]){
  const p=await reviewedPaper(recommendations);s=await state(p.sid,editor);assert.equal(s.status,recommendations.includes('reject')?'editor_decision':'revisions_requested');checks++;
  await request('/submissions/'+p.sid+'/actions',recommendations.includes('reject')?400:409,editor,'POST',{action:'recommend',note:'Attempt to skip the required recommendation checks.'});
  if(recommendations[1]==='accept'&&recommendations[0]==='reject'){
   const third=(await request('/submissions/'+p.sid+'/reviewers',201,editor,'POST',{reviewerId:reviewers[2].id})).assignment;
   await request('/reviews/'+third.id,200,reviewers[2],'POST',{action:'accept',declaration:true});await submitReview(third.id,reviewers[2],'accept');
   assert.equal((await state(p.sid,editor)).status,'editor_decision');checks++;
   await request('/submissions/'+p.sid+'/actions',400,editor,'POST',{action:'recommend'});
   await request('/submissions/'+p.sid+'/actions',200,editor,'POST',{action:'recommend',note:'The additional independent review resolves the methodological concern; two reviewers now recommend approval.'});
  }
 }
 // Structured declines and reminders remain private and cannot be forged or spammed.
 const toolsPaper=await draft(author,'Research paper');await request('/submissions/'+toolsPaper+'/actions',200,author,'POST',{action:'submit',declaration:true});
 const first=(await request('/submissions/'+toolsPaper+'/reviewers',201,editor,'POST',{reviewerId:reviewers[0].id})).assignment;
 const second=(await request('/submissions/'+toolsPaper+'/reviewers',201,editor,'POST',{reviewerId:reviewers[1].id})).assignment;
 const blindPending=(await state(toolsPaper,blindStaff)).reviews;assert.equal(blindPending.length,2);assert.ok(blindPending.every((row:any)=>/^Reviewer [1-9]\d*$/.test(row.label)));assert.equal(new Set(blindPending.map((row:any)=>row.label)).size,2);for(const reviewer of reviewers)assert.ok(!JSON.stringify(blindPending).includes(reviewer.email));checks+=6;
 const remind='/submissions/'+toolsPaper+'/reviewers/'+first.id+'/remind';
 await request(remind,403,author,'POST',{});await request(remind,200,editor,'POST',{});await request(remind,409,editor,'POST',{});
 await request('/submissions/'+toolsPaper+'/reviewers/'+good.assignments[0].id+'/remind',404,editor,'POST',{});
 await request('/reviews/'+first.id,200,reviewers[0],'POST',{action:'decline',reason:'expertise',note:'This topic is outside my particular specialism.',suggestedReviewer:'Private replacement suggestion'});
 const staffView=await state(toolsPaper,editor);assert.equal(staffView.reviews[0].declineReason,'expertise');assert.equal(staffView.reviews[0].suggestedReviewer,'Private replacement suggestion');checks+=2;
 assert.ok(!JSON.stringify(await state(toolsPaper,author)).includes('Private replacement'));checks++;
 await request(remind,409,editor,'POST',{});
 await db.query("update review_assignments set created_at=now()-interval '6 days' where id=$1",[second.id]);
 await request('/reviews/'+second.id,404,reviewers[1]);
 const worker=await import('../backend/src/server/review-reminders.ts');servicePool=(await import('../backend/src/db/client.ts')).pool;
 await worker.processResearchDeadlines();const expired=(await db.query('select status,reassignment_reason from review_assignments where id=$1',[second.id])).rows[0];assert.equal(expired.status,'cancelled');assert.equal(expired.reassignment_reason,'invitation_expired');checks+=2;
 const third=(await request('/submissions/'+toolsPaper+'/reviewers',201,editor,'POST',{reviewerId:reviewers[2].id})).assignment;await request('/reviews/'+third.id,200,reviewers[2],'POST',{action:'accept',declaration:true});
 await db.query("update review_assignments set due_at=now()+interval '7 days'-interval '1 minute' where id=$1",[third.id]);
 await worker.processResearchDeadlines();await worker.processResearchDeadlines();let reminder=(await db.query('select reminder_keys,last_reminder_at,accepted_at from review_assignments where id=$1',[third.id])).rows[0];assert.deepEqual(reminder.reminder_keys,['seven_days']);assert.ok(reminder.last_reminder_at);assert.ok(reminder.accepted_at);checks+=3;
 for(const [interval,key] of [["1 day",'two_days'],["-1 minute",'due'],["-2 days",'overdue']]){await db.query("update review_assignments set last_reminder_at=now()-interval '25 hours',due_at=now()+$1::interval where id=$2",[interval,third.id]);await worker.processResearchDeadlines();reminder=(await db.query('select reminder_keys from review_assignments where id=$1',[third.id])).rows[0];assert.ok(reminder.reminder_keys.includes(key));checks++;}
 const pool=await request('/staff/reviewers',200,editor);const workload=pool.reviewers.find((x:any)=>x.id===reviewers[2].id);assert.equal(workload.active,1);assert.equal(workload.overdue,1);assert.ok(workload.averageDays!==null);checks+=3;
 // A full batch of already-notified overdue work must not starve a later due review.
 const settled=(await db.query(`insert into submissions(author_id,type,title,area_topic,code,status) select $1,'Research paper','Settled reminder fixture','defence',$2||'-settled-'||n,'in_review' from generate_series(1,205) n returning id`,[author.id,marker])).rows;
 submissionIds.push(...settled.map((x:any)=>x.id));
 await db.query(`insert into review_assignments(submission_id,reviewer_id,version,status,due_at,last_reminder_at,reminder_keys) select id,$2,1,'accepted',now()-interval '30 days',now()-interval '25 hours',ARRAY['seven_days','two_days','due','overdue'] from submissions where id=any($1::uuid[])`,[settled.map((x:any)=>x.id),reviewers[2].id]);
 await db.query("update review_assignments set due_at=now()+interval '1 day',last_reminder_at=now()-interval '25 hours',reminder_keys='{}' where id=$1",[third.id]);
 await worker.processResearchDeadlines();assert.deepEqual((await db.query('select reminder_keys from review_assignments where id=$1',[third.id])).rows[0].reminder_keys,['two_days']);checks++;
 const oldReminders=(await db.query("select count(*)::int n from notifications where review_id=$1 and kind='review_reminder'",[third.id])).rows[0].n;
 await db.query("update review_assignments set created_at=now()+interval '1 second',due_at=now()+interval '1 day',last_reminder_at=null,reminder_keys='{}' where id=$1",[third.id]);
 await worker.processResearchDeadlines();assert.equal((await db.query("select count(*)::int n from notifications where review_id=$1 and kind='review_reminder'",[third.id])).rows[0].n,oldReminders+1);checks++;
 // Revoked reviewers must not retain an open assignment or keep consuming each batch.
 await db.query('delete from platform_role_grants where user_id=$1',[reviewers[2].id]);
 await db.query("update review_assignments set due_at=now()-interval '1 minute',last_reminder_at=now()-interval '25 hours' where id=$1",[third.id]);
 await worker.processResearchDeadlines();const unavailable=(await db.query('select status,reassignment_reason from review_assignments where id=$1',[third.id])).rows[0];assert.equal(unavailable.status,'cancelled');assert.equal(unavailable.reassignment_reason,'reviewer_unavailable');checks+=2;
 const myReviews=(await request('/reviews',200,reviewers[0])).reviews;for(const review of myReviews){assert.equal(review.reviewerId,undefined);assert.equal(review.invitedBy,undefined);assert.ok(review.round>=1);checks+=3;}
 // Role revocation and session revocation are rechecked on mutation, not inherited from a previously opened screen.
 const restricted=await draft(author);await db.query('delete from platform_role_grants where user_id=$1',[other.id]);
 await request('/submissions/'+restricted,403,other,'DELETE',{editRevision:1});
 await db.query('update sessions set revoked_at=now() where user_id=$1',[final.id]);await request('/submissions/'+good.sid,401,final);
 assert.deepEqual(await baseline(),before);checks++;
 const receipt={at:new Date().toISOString(),passed:checks,archiveRows:before.n,archiveChecksumUnchanged:true,productionChanged:false,scope:'Local lifecycle/access API checks: withdrawal, soft delete/restore, immutable versions, MFA/ownership, automatic research decisions, formatting/final minor edits, screening, rich and anchored feedback, review reminders, resubmission and anonymous previous-round access.'};
 await fs.writeFile('../docs/platform-v1/lifecycle-verification.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt,null,2));
}finally{
 await cleanupTestNotifications(db,submissionIds);
 for(const id of submissionIds)await db.query('delete from submissions where id=$1',[id]);
 for(const id of userIds){await db.query('delete from sessions where user_id=$1',[id]);await db.query('delete from platform_role_grants where user_id=$1',[id]);await db.query('delete from users where id=$1',[id]);}
 for(const id of roleIds)await db.query('delete from platform_roles where id=$1',[id]);
 await db.query('delete from email_outbox where "to" like $1',[marker+'%']);await resources.cleanup();await db.end();if(servicePool)await servicePool.end();await resources.close();
}
