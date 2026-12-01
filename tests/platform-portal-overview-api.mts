/** Isolated regression and reusable browser fixture for contributor dashboard tasks. */
import assert from 'node:assert/strict';
import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
const require=createRequire(path.resolve('package.json'));
const {Client}=require('pg'),{hash}=require('@node-rs/argon2'),{generateSecret}=require('otplib');
const {encrypt}=await import(path.resolve('src/server/crypto.ts'));
assertIsolatedPlatformTarget(process.env.DATABASE_URL);
const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();
const credentials=path.resolve('dev-accounts.local.md'),begin='<!-- PSF-DASHBOARD-QA-START -->',end='<!-- PSF-DASHBOARD-QA-END -->';
const previous=await fs.readFile(credentials,'utf8');
let state:any=previous.includes(begin)?JSON.parse(previous.split(begin)[1].split(end)[0].trim().slice(8,-3).trim()):null;
let checks=0,keep=false;
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
async function persist(){const original=await fs.readFile(credentials,'utf8');const clean=original.includes(begin)?original.slice(0,original.indexOf(begin))+original.slice(original.indexOf(end)+end.length):original;await fs.writeFile(credentials,clean.trimEnd()+'\n'+(state?'\n'+begin+'\n```json\n'+JSON.stringify(state,null,2)+'\n```\n'+end+'\n':''),{mode:0o600});}
async function fixture(key:string,permissions:string[],mfa=true){
 const id=randomUUID(),roleId=randomUUID(),token=randomBytes(32).toString('base64url'),password=randomBytes(24).toString('base64url'),secret=generateSecret();
 const user={id,roleId,token,password,secret,email:state.marker+'-'+key+'@example.invalid',name:'Local Dashboard '+key};state.users[key]=user;await persist();
 await db.query('insert into users(id,email,password_hash,name,email_verified_at,mfa_enabled,mfa_secret) values($1,$2,$3,$4,now(),$5,$6)',[id,user.email,await hash(password,{memoryCost:19456,timeCost:2,parallelism:1}),user.name,mfa,encrypt(secret)]);
 await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$3,$4,2)',[roleId,state.marker+'-'+key,'QA '+key,permissions]);
 await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,roleId]);
 await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,createHash('sha256').update(token).digest('hex')]);return user;
}
async function submission(owner:any,status:string,title:string,type='Analysis',days=0){
 const id=randomUUID();state.submissions.push(id);await persist();
 await db.query("insert into submissions(id,code,author_id,type,title,area_topic,area_sub,status,updated_at) values($1,$2,$3,$4,$5,'defence','air',$6,now()-$7*interval '1 day')",[id,state.marker+'-'+state.submissions.length,owner.id,type,title,status,days]);
 await db.query("insert into submission_versions(submission_id,version,body) values($1,1,'A private local QA manuscript.')",[id]);return id;
}
async function request(route:string,status=200,token=state.users.author.token,method='GET',body?:unknown){
 const r=await fetch('http://localhost:4000/v1'+route,{method,headers:{Origin:'http://www.localhost:3001',...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(30000)});const value=await r.json();assert.equal(r.status,status,JSON.stringify(value.error));checks++;if(status===200){assert.equal(r.headers.get('cache-control'),'no-store');checks++;}return value;
}
async function cleanup(){
 if(!state)return;
 assert.match(state.marker,/^qa-dashboard-/);
 for(const id of state.submissions)await db.query('delete from submissions where id=$1 and code like $2',[id,state.marker+'%']);
 for(const id of state.posts)await db.query("delete from posts where id=$1 and source='studio' and slug like $2",[id,state.marker+'%']);
 for(const u of Object.values(state.users) as any[]){await db.query('delete from users where id=$1 and email=$2',[u.id,u.email]);await db.query('delete from platform_roles where id=$1 and key like $2',[u.roleId,state.marker+'%']);}
 assert.deepEqual(await digest(),state.archiveBefore);state=null;await persist();
}
try{
 if(process.argv[2]==='cleanup'){await cleanup();console.log(JSON.stringify({cleaned:true,productionChanged:false}));}
 else{
  assert.equal(state,null,'Clean up the previous dashboard fixture first.');
  state={marker:'qa-dashboard-'+Date.now(),users:{},submissions:[],posts:[],archiveBefore:await digest()};await persist();
  const author=await fixture('author',['articles.submit','reports.submit','research.submit']);
  const other=await fixture('other',['articles.submit']);const reviewer=await fixture('reviewer',['research.review']);const outsider=await fixture('outsider',[]);const noMfa=await fixture('noMfa',['research.review'],false);
  state.revisions=[];
  for(let i=0;i<10;i++)state.revisions.push(await submission(author,'revisions_requested','Older revision request '+String(i+1).padStart(2,'0'),i===9?'Report':'Analysis',20-i));
  for(let i=0;i<9;i++)await submission(author,'draft','Recent draft '+(i+1));
  for(const status of ['submitted','desk_review','in_review','awaiting_approval','approved'])await submission(author,status,'Pipeline '+status,'Analysis',2);
  state.publications={};
  for(const [postStatus,workflowStatus] of [['published','published'],['archived','published'],['scheduled','approved']]){
    const id=randomUUID();state.posts.push(id);await persist();
    await db.query("insert into posts(id,slug,source,status,title,topic,subtopic,author_id,byline,published_at) values($1,$2,'studio',$3,$4,'defence','air',$5,$6,case when $3::post_status='scheduled' then null else now() end)",[id,state.marker+'-'+postStatus,postStatus,'Dashboard publication '+postStatus,author.id,author.name]);
    const sid=await submission(author,workflowStatus,'Publication '+postStatus,'Analysis',1);await db.query('update submissions set published_post_id=$2 where id=$1',[sid,id]);state.publications[postStatus]=sid;
  }
  const removed=await submission(author,'removed_ban','Removed private record');
  const foreign=await submission(other,'revisions_requested','Another author private task');
  await db.query("insert into submission_events(submission_id,kind,note,visible_to_author) values($1,'revision_requested','Visible editorial request',true),($1,'reviewer_assigned','Private reviewer identity',false),($2,'banned','Removed private activity',true),($3,'revision_requested','Other author activity',true)",[state.revisions[0],removed,foreign]);
  state.activeAssignments=[];state.assignments={};
  for(const [key,submissionStatus,assignmentStatus,version,currentVersion,dueDays] of [
   ['overdue','in_review','accepted',1,1,-2],['invitation','desk_review','invited',1,1,3],['no deadline','submitted','invited',1,1,null],['stale round','in_review','accepted',1,2,-3],['withdrawn','withdrawn','accepted',1,1,-4],['complete','in_review','submitted',1,1,-1],['cancelled','in_review','cancelled',1,1,-5],['expired','in_review','invited',1,1,2],['declined','in_review','declined',1,1,3],
  ] as const){
    const sid=await submission(other,submissionStatus,'Anonymous manuscript '+key,'Research paper');await db.query('update submissions set current_version=$2 where id=$1',[sid,currentVersion]);
    const id=randomUUID();state.assignments[key]=id;await db.query("insert into review_assignments(id,submission_id,reviewer_id,version,status,due_at) values($1,$2,$3,$4,$5,case when $6::int is null then null else now()+$6*interval '1 day' end)",[id,sid,reviewer.id,version,assignmentStatus,dueDays]);if(key==='expired')await db.query("update review_assignments set created_at=now()-interval '6 days' where id=$1",[id]);
    if(['stale round','complete'].includes(key))await db.query("update review_assignments set comments_to_author='Retained anonymous feedback.',comments_to_editor='Retained confidential feedback.',scores=$2 where id=$1",[id,{originality:3,methodology:4,evidence:3,clarity:4,relevance:5}]);
    if(['overdue','invitation','no deadline'].includes(key))state.activeAssignments.push(id);
  }
  await db.query("update review_assignments set created_at=now()-interval '4 days',accepted_at=now()-interval '3.5 days',submitted_at=now()-interval '1 day' where id=$1",[state.assignments.complete]);
  await persist();
  await request('/portal/overview',401,'');await request('/portal/overview',403,outsider.token);await request('/portal/overview',403,noMfa.token);
  const overview=await request('/portal/overview');
  assert.equal(overview.recent.length,8);assert.ok(overview.recent.every((s:any)=>s.status==='draft'));checks+=2;
  assert.deepEqual(overview.revisions.map((s:any)=>s.id),state.revisions.slice(0,8));checks++;
  const count=(status:string)=>overview.counts.filter((c:any)=>c.status===status).reduce((n:number,c:any)=>n+c.count,0);
  for(const [status,total] of [['published',1],['unpublished',1],['scheduled',1],['draft',9],['revisions_requested',10],['removed_ban',0]]){assert.equal(count(status as string),total);checks++;}
  assert.deepEqual(overview.activity.map((e:any)=>e.note),['Visible editorial request']);assert.equal(overview.assignments.length,0);checks+=2;
  assert.ok(!JSON.stringify(overview).includes('Another author'));assert.ok(!JSON.stringify(overview).includes('Private reviewer'));checks+=2;
  const pipeline=await request('/submissions?family=articles&page=1&status=submitted,desk_review,in_review,awaiting_approval,approved');assert.equal(pipeline.total,5);assert.equal(pipeline.submissions.length,5);assert.ok(!pipeline.submissions.some((s:any)=>s.status==='scheduled'));checks+=3;
  const revisions=await request('/submissions?family=articles&page=1&status=revisions_requested');assert.equal(revisions.total,9);checks++;
  const reports=await request('/submissions?family=reports&page=1&status=revisions_requested');assert.equal(reports.total,1);checks++;
  const review=await request('/portal/overview',200,reviewer.token);assert.deepEqual(review.assignments.map((r:any)=>r.id),state.activeAssignments);assert.deepEqual(review.counts,[]);assert.deepEqual(review.recent,[]);assert.deepEqual(review.revisions,[]);checks+=4;
  assert.ok(!JSON.stringify(review).includes(other.email));assert.ok(!JSON.stringify(review).includes(other.name));checks+=2;
  assert.equal(review.reviewerSummary.assigned,6);assert.equal(review.reviewerSummary.pending,3);assert.equal(review.reviewerSummary.invitations,2);assert.equal(review.reviewerSummary.accepted,1);assert.equal(review.reviewerSummary.completed,1);assert.equal(review.reviewerSummary.completionSamples,1);assert.equal(review.reviewerSummary.completionDays,2.5);checks+=7;
  assert.deepEqual(review.reviewerSummary.pipeline,{submitted:1,screening:1,under_review:3,changes_requested:0,awaiting_approval:0,published:0});assert.equal(review.reviewerSummary.period.timezone,'Asia/Karachi');assert.ok(review.reviewerSummary.activity.length<=10);assert.ok(review.reviewerSummary.activity.some((event:any)=>event.kind==='review_submit'));checks+=4;
  assert.equal(overview.reviewerSummary,null);checks++;
  const weekStart=new Date(review.reviewerSummary.period.from+'T00:00:00+05:00'),weekEnd=new Date(weekStart.getTime()+7*86400000);
  const originalDue=(await db.query('select id,due_at from review_assignments where id=any($1::uuid[])',[[state.assignments.overdue,state.assignments.invitation]])).rows;
  await db.query('update review_assignments set due_at=$2 where id=$1',[state.assignments.overdue,weekStart]);await db.query('update review_assignments set due_at=$2 where id=$1',[state.assignments.invitation,weekEnd]);assert.equal((await request('/portal/overview',200,reviewer.token)).reviewerSummary.dueThisWeek,1);checks++;
  await db.query('update review_assignments set due_at=$2 where id=$1',[state.assignments.invitation,new Date(weekEnd.getTime()-1)]);assert.equal((await request('/portal/overview',200,reviewer.token)).reviewerSummary.dueThisWeek,2);checks++;
  for(const row of originalDue)await db.query('update review_assignments set due_at=$2 where id=$1',[row.id,row.due_at]);

  const target=(await db.query('select submission_id from review_assignments where id=$1',[state.activeAssignments[0]])).rows[0].submission_id;
  for(const frozen of [false,true]){
   const details={coauthors:[{name:'Private co-author',email:reviewer.email,institution:'Local institution'}]};
   if(frozen)await db.query('update submission_versions set metadata=$2 where submission_id=$1',[target,{title:'Secret conflicted title',details}]);
   else await db.query('update submissions set details=$2 where id=$1',[target,details]);
   const denied=await request('/portal/overview',200,reviewer.token);assert.ok(!denied.assignments.some((a:any)=>a.id===state.activeAssignments[0]));assert.ok(!JSON.stringify(denied).includes('Secret conflicted title'));assert.equal(denied.reviewerSummary.assigned,5);assert.equal(denied.reviewerSummary.pending,2);assert.equal(denied.reviewerSummary.pipeline.under_review,2);checks+=5;
   await db.query("update submissions set details='{}' where id=$1",[target]);await db.query("update submission_versions set metadata='{}' where submission_id=$1",[target]);
  }
  const list=await request('/reviews',200,reviewer.token);
  assert.equal(list.reviews.length,9);checks++;
  for(const [key,expected] of [['overdue','open'],['invitation','open'],['no deadline','open'],['stale round','closed'],['withdrawn','closed'],['complete','completed'],['cancelled','closed'],['expired','closed'],['declined','closed']]){
    const item=list.reviews.find((r:any)=>r.id===state.assignments[key]);assert.equal(item.availability.state,expected);assert.equal(item.availability.canRespond,expected==='open');checks+=2;
  }
  assert.ok(!JSON.stringify(list).includes(other.email));assert.ok(!JSON.stringify(list).includes(other.name));checks+=2;
  for(const key of ['expired','cancelled','declined'])await request('/reviews/'+state.assignments[key],404,reviewer.token);
  for(const key of ['stale round','withdrawn','complete']){
    const data=await request('/reviews/'+state.assignments[key],200,reviewer.token);assert.equal(data.review.availability.canRespond,false);checks++;
    if(key!=='withdrawn'){assert.equal(data.review.commentsToAuthor,'Retained anonymous feedback.');assert.equal(data.review.scores.clarity,4);checks+=2;}
  }
  for(const key of ['stale round','withdrawn'])await request('/reviews/'+state.assignments[key],409,reviewer.token,'POST',{action:'save',draftRevision:1,commentsToAuthor:'Must not replace historical feedback.'});
  await request('/reviews/'+state.assignments.expired,409,reviewer.token,'POST',{action:'accept',declaration:true});
  // Real listing filters operate on all eligible own metadata before paging.
  for(const token of ['',outsider.token,noMfa.token])await request('/reviews?view=listing',token?403:401,token);
  const listing=await request('/reviews?view=listing',200,reviewer.token);assert.equal(listing.total,9);assert.equal(listing.reviews.length,9);assert.equal(listing.counts[''],9);assert.equal(listing.counts.accepted,1);assert.equal(listing.counts.closed,4);assert.equal(listing.timezone,'Asia/Karachi');checks+=6;
  const byReference=await request('/reviews?view=listing&q='+encodeURIComponent(listing.reviews[0].submission.code),200,reviewer.token);assert.equal(byReference.total,1);assert.equal(byReference.reviews[0].id,listing.reviews[0].id);checks+=2;
  assert.equal((await request('/reviews?view=listing&q=UNMATCHED_REFERENCE',200,reviewer.token)).total,0);checks++;
  assert.equal((await request('/reviews?view=listing&due=overdue',200,reviewer.token)).total,1);assert.equal((await request('/reviews?view=listing&due=none',200,reviewer.token)).total,1);checks+=2;
  assert.equal((await request('/reviews?view=listing&topic=defence',200,reviewer.token)).total,9);assert.equal((await request('/reviews?view=listing&topic=not-a-private-topic',200,reviewer.token)).total,0);checks+=2;
  for(const invalid of ['page=0','page=1.5','page=1000000','pageSize=500','due=invalid','status=invalid','q='+('x'.repeat(101))])await request('/reviews?view=listing&'+invalid,400,reviewer.token);
  const historyIds=[];
  for(let i=0;i<27;i++){const sid=await submission(other,'in_review','Listing history '+String(i+1).padStart(2,'0'),'Research paper'),id=randomUUID();historyIds.push(id);await db.query("insert into review_assignments(id,submission_id,reviewer_id,version,status,recommendation,submitted_at) values($1,$2,$3,1,'submitted','accept',now())",[id,sid,reviewer.id]);}
  const firstPage=await request('/reviews?view=listing&q=Listing%20history&page=1',200,reviewer.token),secondPage=await request('/reviews?view=listing&q=Listing%20history&page=2',200,reviewer.token);
  assert.equal(firstPage.total,27);assert.equal(firstPage.reviews.length,25);assert.equal(firstPage.pageCount,2);assert.equal(secondPage.reviews.length,2);assert.equal(new Set([...firstPage.reviews,...secondPage.reviews].map((item:any)=>item.id)).size,27);assert.equal(firstPage.counts['completed-accept'],27);checks+=6;
  assert.equal((await request('/reviews?view=listing&q=Listing%20history&page=999',200,reviewer.token)).page,2);assert.equal((await request('/reviews?view=listing&q=Listing%20history&pageSize=50',200,reviewer.token)).reviews.length,27);checks+=2;
  for(const frozen of [false,true]){const details={coauthors:[{name:'Private conflicted co-author',email:reviewer.email,institution:'Local institution'}]};if(frozen)await db.query('update submission_versions set metadata=$2 where submission_id=$1',[target,{title:'Private conflicted title',details}]);else await db.query('update submissions set details=$2 where id=$1',[target,details]);const result=await request('/reviews?view=listing',200,reviewer.token);assert.equal(result.total,35);assert.ok(!result.reviews.some((item:any)=>item.id===state.activeAssignments[0]));assert.ok(!JSON.stringify(result).includes('Private conflicted'));checks+=3;await db.query("update submissions set details='{}' where id=$1",[target]);await db.query("update submission_versions set metadata='{}' where submission_id=$1",[target]);}
  for(const field of [other.email,other.name,'Retained confidential feedback.','A private local QA manuscript.']){assert.ok(!JSON.stringify(firstPage).includes(field));checks++;}
  // Both list and summary authority are rechecked after waiting, never inferred from a rendered link.
  await db.query('begin');let listWaiting:Promise<any>|undefined;
  try{await db.query("select pg_advisory_xact_lock(hashtext('psf-role-management'))");listWaiting=request('/reviews?view=listing',403,reviewer.token).catch(error=>error);let blocked=false;for(let attempt=0;attempt<120;attempt++){blocked=(await db.query("select exists(select 1 from pg_locks where locktype='advisory' and objid=hashtext('psf-role-management')::oid and not granted) waiting")).rows[0].waiting;if(blocked)break;await new Promise(resolve=>setTimeout(resolve,50));}assert.ok(blocked);checks++;await db.query('delete from platform_role_grants where user_id=$1',[reviewer.id]);await db.query('commit');const revoked=await listWaiting;if(revoked instanceof Error)throw revoked;assert.ok(!revoked.reviews&&!revoked.counts);checks++;}catch(error){await db.query('rollback');if(listWaiting)await listWaiting;throw error;}
  await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[reviewer.id,reviewer.roleId]);
  // A reviewer role revoked while the read waits must not return either identities or aggregates.
  await db.query('begin');let waiting:Promise<any>|undefined;
  try{await db.query("select pg_advisory_xact_lock(hashtext('psf-role-management'))");waiting=request('/portal/overview',403,reviewer.token).catch(error=>error);let blocked=false;for(let attempt=0;attempt<120;attempt++){blocked=(await db.query("select exists(select 1 from pg_locks where locktype='advisory' and objid=hashtext('psf-role-management')::oid and not granted) waiting")).rows[0].waiting;if(blocked)break;await new Promise(resolve=>setTimeout(resolve,50));}assert.ok(blocked);checks++;await db.query('delete from platform_role_grants where user_id=$1',[reviewer.id]);await db.query('commit');const revoked=await waiting;if(revoked instanceof Error)throw revoked;assert.ok(!revoked.reviewerSummary&&!revoked.assignments);checks++;}catch(error){await db.query('rollback');if(waiting)await waiting;throw error;}
  await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[reviewer.id,reviewer.roleId]);
  // In-progress includes accepted revision rounds, while the original first-round filter stays available.
  const revised = await submission(other,'in_review','Returning reviewer round comparison','Research paper');
  await db.query('update submissions set current_version=2 where id=$1',[revised]);
  await db.query("insert into submission_versions(submission_id,version,body) values($1,2,'Revised local manuscript')",[revised]);
  await db.query("insert into review_assignments(submission_id,reviewer_id,version,status) values($1,$2,1,'submitted'),($1,$2,2,'accepted')",[revised,reviewer.id]);
  const ongoing = await request('/reviews?view=listing&q=Returning%20reviewer%20round%20comparison&status=in-progress',200,reviewer.token);
  assert.equal(ongoing.total,1);
  assert.equal(ongoing.reviews[0].round,2);
  assert.equal(ongoing.counts.accepted,0);
  assert.equal(ongoing.counts.resubmitted,1);
  checks+=4;
  // Publication changes must be reflected without altering the workflow approval.
  await db.query("update submissions set updated_at=now()+interval '1 minute' where id=any($1::uuid[])",[Object.values(state.publications)]);
  const refreshed=await request('/portal/overview');
  for(const [key,expected] of [['published','published'],['archived','unpublished'],['scheduled','scheduled']]){assert.equal(refreshed.recent.find((s:any)=>s.id===state.publications[key]).status,expected);checks++;}
  assert.deepEqual(await digest(),state.archiveBefore);checks++;
  const receipt={passed:true,checks,checkedAt:new Date().toISOString(),coverage:['old revision requests survive newer drafts','bounded oldest-first tasks with complete family counts','actual published/unpublished/scheduled statuses','all five review stages included in article/report In review','other authors and invisible events excluded','MFA and permission denial','current active review tasks only, earliest deadline first','reviewer author identity remains private','expired invitations are closed and cannot be opened or accepted','old rounds retain feedback and scores without offering write actions','closed-round mutation remains denied','five own-review summary metrics with recorded completion samples','distinct assigned-paper status board, no author identifiers','inclusive/exclusive PKT Monday-week due boundaries','current/frozen co-author conflicts excluded from summaries and activity','role revocation while waiting on authority lock denies all private projections','reviewer list search, topic and deadline filters before 25/50/100 paging','complete tab totals and stable non-overlapping pages beyond 25 rows','combined in-progress list includes accepted later review rounds while first-round and resubmitted filters keep separate totals','list conflict and current-authority denial without manuscript or private-note projection'],archiveRowsUnchanged:state.archiveBefore.n,archiveChecksumUnchanged:true,productionChanged:false};
  if(!process.argv.includes('--stdout-only'))await fs.writeFile('../docs/platform-v1/portal-overview-verification.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
  keep=process.argv[2]==='keep';
 }
}finally{if(!keep)await cleanup();await db.end();}
