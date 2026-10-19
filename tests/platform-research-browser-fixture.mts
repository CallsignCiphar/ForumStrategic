import assert from 'node:assert/strict';
import {EditorialFixture,completeText,cleanupTestNotifications} from './editorial-fixture.mts';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import path from 'node:path';
import fs from 'node:fs/promises';
const require=createRequire(path.resolve('package.json')),{Pool}=require('pg'),{hash}=require('@node-rs/argon2'),{generateSecret}=require('otplib');
const {encrypt}=await import(path.resolve('src/server/crypto.ts'));
const url=new URL(process.env.DATABASE_URL!);assert.equal(url.hostname,'127.0.0.1');assert.equal(url.port,'5433');assert.equal(url.pathname,'/psf_platform_v1');assert.match(process.env.SMTP_URL||'',/localhost:1025|127\.0\.0\.1:1025/);
const db=new Pool({connectionString:process.env.DATABASE_URL}),file=path.resolve('dev-accounts.local.md'),begin='<!-- PSF-RESEARCH-BROWSER-START -->',end='<!-- PSF-RESEARCH-BROWSER-END -->';
const previous=await fs.readFile(file,'utf8').catch(()=>''),saved=previous.includes(begin)?JSON.parse(previous.split(begin)[1].split(end)[0].trim().slice(8,-3).trim()):null;
let state:any=saved;const marker=saved?.marker||'research-browser-'+Date.now(),resources=new EditorialFixture(db,marker);if(saved?.resources)resources.restore(saved.resources);
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
async function persist(){const old=await fs.readFile(file,'utf8').catch(()=>''),clean=old.includes(begin)?old.slice(0,old.indexOf(begin))+old.slice(old.indexOf(end)+end.length):old;await fs.writeFile(file,clean.trimEnd()+'\n\n'+begin+'\n```json\n'+JSON.stringify(state,null,2)+'\n```\n'+end+'\n',{mode:0o600});}
async function api(p:string,user:string,method='GET',data?:unknown){const r=await fetch('http://localhost:4000/v1'+p,{method,headers:{Authorization:'Bearer '+state.users[user].token,Origin:'http://www.localhost:3001','Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)});const v=await r.json();assert.ok(r.ok,v.error?.message||r.status);return v;}
const body='The framework distinguishes observed evidence from interpretation. Its comparison method makes the limitations explicit and supports an independent assessment. '.repeat(12);
const base={type:'Research paper',title:'Comparing evidence across strategic assessments',abstract:'This local research fixture checks anonymous review, passage comments and revision comparisons within the protected workspace.',areaTopic:'defence',areaSub:'air',body};
const scores={originality:4,methodology:4,evidence:4,clarity:4,relevance:4},feedback='Please explain the evidence selection method and distinguish direct observations from interpretation. Clarify how the limitations affect the conclusions.';
try{
 if(process.argv[2]==='setup'){
  assert.equal(saved,null);state={marker,users:{},submissions:[],archive:await digest()};await persist();
  for(const [key,permissions] of Object.entries({author:['articles.submit','research.submit'],reviewer:['research.review'],second:['research.review'],final:['dashboard.view','research.view_all','research.final_decide'],editor:['dashboard.view','articles.view_all','articles.delete','research.view_all','research.see_identities','research.screen','research.assign','research.final_decide']})){
   const id=randomUUID(),role=randomUUID(),password=randomBytes(24).toString('base64url'),secret=generateSecret(),token=randomBytes(32).toString('base64url'),email=state.marker+'-'+key+'@example.invalid';state.users[key]={id,role,password,secret,token,email};await persist();
   await db.query('insert into users(id,email,name,password_hash,email_verified_at,mfa_enabled,mfa_secret) values($1,$2,$3,$4,now(),true,$5)',[id,email,'Local Research '+key,await hash(password,{memoryCost:19456,timeCost:2,parallelism:1}),encrypt(secret)]);
   await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)',[role,state.marker+'-'+key,permissions]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,role]);await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '6 hours',now()+interval '6 hours',true)",[id,createHash('sha256').update(token).digest('hex')]);
  }
  const input=await resources.input(state.users.author,'Research paper',base);state.resources=resources.snapshot();await persist();
  const p=(await api('/submissions','author','POST',input)).submission;state.paper=p.id;state.submissions.push(p.id);await persist();
  await api('/submissions/'+p.id+'/actions','author','POST',{action:'submit',declaration:true});await api('/submissions/'+p.id+'/actions','editor','POST',{action:'claim'});
  for(const user of ['reviewer','second']){const a=(await api('/submissions/'+p.id+'/reviewers','editor','POST',{reviewerId:state.users[user].id})).assignment;state.users[user].first=a.id;await api('/reviews/'+a.id,user,'POST',{action:'accept',declaration:true});}
  await api('/submissions/'+p.id+'/actions','editor','POST',{action:'send_to_review',screening:{inScope:true,anonymised:true,formatting:true,references:true,wordCount:true}});
  for(const user of ['reviewer','second'])await api('/reviews/'+state.users[user].first,user,'POST',{action:'submit',draftRevision:1,scores,recommendation:user==='reviewer'?'minor_revisions':'accept',commentsToAuthor:feedback,commentsToEditor:'Confidential local editorial context',declaration:true});
  let s=(await api('/submissions/'+p.id,'author')).submission;await api('/submissions/'+p.id,'author','PATCH',{editRevision:s.editRevision,body:completeText('The revised framework documents how evidence is selected and separates the observation from its interpretation.\n\n'+body+'\n\nThe conclusions are limited to the sources described above.',3000),details:{...s.details,responseToReviewers:'We expanded the evidence selection method and clarified the limitations. The revised concluding section now distinguishes observed events from our interpretation.'},saveKind:'manual'});await api('/submissions/'+p.id+'/actions','author','POST',{action:'resubmit',declaration:true});
  const rows=(await db.query('select id,reviewer_id from review_assignments where submission_id=$1 and version=2',[p.id])).rows;
  for(const user of ['reviewer','second'])state.users[user].assignment=rows.find((a:any)=>a.reviewer_id===state.users[user].id).id;
  await api('/reviews/'+state.users.reviewer.assignment,'reviewer','POST',{action:'accept',declaration:true});
  const d=(await api('/submissions','author','POST',await resources.input(state.users.author,'Analysis',{title:'Local version restoration check'}))).submission;state.draft=d.id;state.submissions.push(d.id);await persist();
  await api('/submissions/'+d.id,'author','PATCH',{editRevision:1,title:'Earlier saved analysis',saveKind:'manual'});s=(await api('/submissions/'+d.id,'author')).submission;await api('/submissions/'+d.id,'author','PATCH',{editRevision:s.editRevision,title:'Current saved analysis',body:'A revised opening explains the analysis.\n\n'+body,saveKind:'manual'});
  const screen=(await api('/submissions','author','POST',{...input,title:'Local screening checklist check'})).submission;state.screening=screen.id;state.submissions.push(screen.id);await persist();await api('/submissions/'+screen.id+'/actions','author','POST',{action:'submit',declaration:true});
  for(const user of ['reviewer','second'])await api('/submissions/'+screen.id+'/reviewers','editor','POST',{reviewerId:state.users[user].id});
  const complete=(await api('/submissions','author','POST',await resources.input(state.users.author,'Analysis',{title:'Local complete submission browser check'}))).submission;state.complete=complete.id;state.submissions.push(complete.id);state.resources=resources.snapshot();
  const finalPaper=(await api('/submissions','author','POST',{...input,title:'Final wording acceptance check'})).submission;state.finalPaper=finalPaper.id;state.submissions.push(finalPaper.id);await persist();
  await api('/submissions/'+finalPaper.id+'/actions','author','POST',{action:'submit',declaration:true});await api('/submissions/'+finalPaper.id+'/actions','editor','POST',{action:'claim'});
  const finalAssignments:Record<string,string>={};
  for(const user of ['reviewer','second']){const a=(await api('/submissions/'+finalPaper.id+'/reviewers','editor','POST',{reviewerId:state.users[user].id})).assignment;finalAssignments[user]=a.id;await api('/reviews/'+a.id,user,'POST',{action:'accept',declaration:true});}
  await api('/submissions/'+finalPaper.id+'/actions','editor','POST',{action:'send_to_review',screening:{inScope:true,anonymised:true,formatting:true,references:true,wordCount:true}});
  for(const user of ['reviewer','second'])await api('/reviews/'+finalAssignments[user],user,'POST',{action:'submit',draftRevision:1,scores,recommendation:'accept',commentsToAuthor:feedback,declaration:true});
  await persist();console.log(JSON.stringify({ready:true,complete:state.complete,paper:state.paper,review:state.users.reviewer.assignment,draft:state.draft,screening:state.screening,credentials:'private local development file'}));
 }else if(process.argv[2]==='expire'){
  assert.ok(state);await db.query("update review_assignments set created_at=now()-interval '6 days' where submission_id=$1 and reviewer_id=$2",[state.screening,state.users.second.id]);
  const {processResearchDeadlines}=await import('../backend/src/server/review-reminders.ts');await processResearchDeadlines();await (await import('../backend/src/db/client.ts')).pool.end();console.log(JSON.stringify({expired:true}));
}else if(process.argv[2]==='reinvite'){
  assert.ok(state);await api('/submissions/'+state.screening+'/reviewers','editor','POST',{reviewerId:state.users.second.id});console.log(JSON.stringify({reinvited:true}));
}else if(process.argv[2]==='advance'){
  assert.ok(state);const s=(await api('/submissions/'+state.finalPaper,'author')).submission;assert.equal(s.status,'minor_edits');
  await api('/submissions/'+state.finalPaper,'author','PATCH',{editRevision:s.editRevision,body:completeText('The final wording distinguishes observation from interpretation and retains the original evidence.',3000),saveKind:'manual'});
  await api('/submissions/'+state.finalPaper+'/actions','author','POST',{action:'resubmit',declaration:true});
  await db.query("update review_assignments set created_at=now()-interval '6 days' where submission_id=$1 and reviewer_id=$2",[state.screening,state.users.second.id]);
  const {processResearchDeadlines}=await import('../backend/src/server/review-reminders.ts');await processResearchDeadlines();await (await import('../backend/src/db/client.ts')).pool.end();
  console.log(JSON.stringify({advanced:true,status:(await api('/submissions/'+state.finalPaper,'author')).submission.status}));
}else if(process.argv[2]==='inspect'){
  assert.ok(state);const rows=await db.query('select id,status,title,current_version from submissions where id=any($1::uuid[])',[state.submissions]);const reviews=await db.query('select id,status,decline_reason,suggested_reviewer,last_reminder_at,reassignment_reason from review_assignments where submission_id=$1 and reviewer_id=$2 order by version',[state.paper,state.users.reviewer.id]);console.log(JSON.stringify({submissions:rows.rows,reviews:reviews.rows,archiveUnchanged:JSON.stringify(await digest())===JSON.stringify(state.archive)}));
 }else if(process.argv[2]==='cleanup'){
  assert.ok(state);await cleanupTestNotifications(db,state.submissions);for(const id of state.submissions)await db.query('delete from submissions where id=$1',[id]);for(const user of Object.values(state.users) as any[]){await db.query('delete from sessions where user_id=$1',[user.id]);await db.query('delete from platform_role_grants where user_id=$1',[user.id]);await db.query('delete from users where id=$1',[user.id]);await db.query('delete from platform_roles where id=$1',[user.role]);}await resources.cleanup();await db.query('delete from email_outbox where "to" like $1',[state.marker+'%']);const old=await fs.readFile(file,'utf8');await fs.writeFile(file,old.slice(0,old.indexOf(begin))+old.slice(old.indexOf(end)+end.length),{mode:0o600});assert.deepEqual(await digest(),state.archive);console.log(JSON.stringify({cleaned:true,archiveRows:state.archive.n,archiveUnchanged:true}));
 }else throw Error('Choose setup, inspect or cleanup');
}finally{if(state&&process.argv[2]==='setup'){state.resources=resources.snapshot();await persist();}await db.end();await resources.close();}
