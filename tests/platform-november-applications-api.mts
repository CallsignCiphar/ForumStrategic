/** Isolated real HTTP signup, OTP, private scanning and reviewed permissions; never a live seed. */
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
const require=createRequire(new URL('../backend/package.json',import.meta.url)),{Client}=require('pg'),sharp=require('sharp'),{hash}=require('@node-rs/argon2');
const url=new URL(process.env.DATABASE_OWNER_URL!);assert.equal(url.hostname,'127.0.0.1');assert.equal(url.port,'15433');assert.equal(url.pathname,'/psf_platform_v1');assert.ok(process.env.MEDIA_DIR?.startsWith('/private/tmp/psf-november-integration-'));
const db=new Client({connectionString:url.href});await db.connect();
const marker='nov-applications-'+Date.now(),base='http://127.0.0.1:4000/v1',ids:string[]=[],emails:string[]=[],privateIds:string[]=[],priorModules=(await db.query("select * from platform_settings where key='modules'")).rows[0];let checks=0,n=0,pollRequests=0,moduleAdmin:any;
const check=(value:unknown,label:string)=>{assert.ok(value,label);checks++;};
const fingerprint=async()=>(await db.query("select (select md5(string_agg(row_to_json(p)::text,'' order by id)) from posts p where source='archive') archive,(select count(*)::int from posts where source='archive') count,(select md5(coalesce(string_agg(row_to_json(c)::text,'' order by id),'')) from id_cards c) cards")).rows[0];
const before=await fingerprint();assert.equal(before.count,421);
async function req(route:string,status:number,{method='GET',data,cookie,token,headers={},raw}:{method?:string;data?:any;cookie?:string;token?:string;headers?:Record<string,string>;raw?:Buffer}={}){
 const res=await fetch(base+route,{method,headers:{Origin:'http://www.localhost:3001','x-forwarded-for':`127.82.${Math.floor(++n/240)+1}.${n%240+1}`,...cookie?{Cookie:cookie}:{},...token?{Authorization:'Bearer '+token}:{},...data?{'Content-Type':'application/json'}:{},...headers},body:raw|| (data?JSON.stringify(data):undefined),signal:AbortSignal.timeout(30000)});
 const bytes=Buffer.from(await res.arrayBuffer()),value=res.headers.get('content-type')?.includes('application/json')?JSON.parse(bytes.toString()):null;
 assert.equal(res.status,status,route+': '+(value?.error?.message||res.status));checks++;return {res,value,bytes};
}
async function modules(enabled:boolean){const setting=(await req('/admin/settings/modules',200,{token:moduleAdmin.token})).value;await req('/admin/settings/modules',200,{method:'PUT',token:moduleAdmin.token,data:{version:setting.version,value:{research:{enabled}},reason:'Exercise isolated new-application research visibility; restore the original setting afterward.'}});}
const topics=(await req('/topics',200)).value;const topic=(Array.isArray(topics)?topics:topics.items||topics.topics)[0].slug;
const legal=(await req('/platform/legal-versions',200)).value;
function input(track:string,extra:Record<string,unknown>={}){const email=marker+'-'+emails.length+'@example.invalid';emails.push(email);return {track,firstName:'Application',lastName:'Tester',email,password:randomBytes(24).toString('base64url')+'4x',expertise:track==='photographer'?[]:[topic],institution:track==='research'?'QA Institute':'',designation:track==='research'?'Researcher':'',affiliationType:track==='research'?'institution':'independent',acceptTerms:true,legalVersions:legal,...extra};}
async function signup(track:string,extra:Record<string,unknown>={}){
 const data=input(track,extra),pending=(await req('/auth/signup/start',202,{method:'POST',data})).value;
 check(!(await db.query('select id from users where email=$1',[data.email])).rowCount,'No account exists before OTP');
 const mail=(await db.query('select body from email_outbox where "to"=$1 order by created_at desc limit 1',[data.email])).rows[0];check(!!mail,'Real OTP notification queued');const code=mail.body.match(/code is (\d{6})/)?.[1];assert.ok(code);
 await req('/auth/signup/verify',400,{method:'POST',data:{challenge:pending.challenge,code:code==='000000'?'000001':'000000'}});
 const verified=await req('/auth/signup/verify',201,{method:'POST',data:{challenge:pending.challenge,code}});const cookie=verified.res.headers.get('set-cookie')!.split(';')[0],user=verified.value.user;ids.push(user.id);
 await req('/auth/signup/verify',400,{method:'POST',data:{challenge:pending.challenge,code}});
 const view=(await req('/me/applications/'+track,200,{cookie})).value;check(view.item.applicationModel==='november_2026','New model persisted');check(!view.item.signupContext&&!view.item.submissionContext&&!view.item.ip,'Applicant view omits private context');
 const me=(await req('/auth/me',200,{cookie})).value.user;check(!me.permissions.includes('gallery.submit')&&!me.permissions.includes('articles.submit')&&!me.permissions.includes('research.submit'),'No self-granted contribution permission');
 return {data,cookie,user,item:view.item,profileRevision:view.profileRevision,editableProfile:view.editableProfile};
}
async function admin(){const email=marker+'-admin@example.invalid';emails.push(email);const user=(await db.query('insert into users(email,name,password_hash,email_verified_at,mfa_enabled) values($1,$2,$3,now(),true) returning id',[email,'Disposable Application Reviewer',await hash(randomBytes(24).toString('base64url'))])).rows[0];ids.push(user.id);await db.query("insert into user_roles(user_id,role) values($1,'super_admin')",[user.id]);const token=randomBytes(32).toString('base64url');await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[user.id,createHash('sha256').update(token).digest('hex')]);return {...user,token};}
async function update(actor:any,track:string,action:string,details:any,status=200,extra={}){const view=(await req('/me/applications/'+track,200,{cookie:actor.cookie})).value;return (await req('/me/applications/'+track,status,{method:'PATCH',cookie:actor.cookie,data:{version:view.item.version,action,details,...extra}})).value?.item;}
async function decision(admin:any,item:any,action:string,status=200,note='Application reviewed against the actual submitted background.') {return (await req('/admin/contributor-applications/'+item.id,status,{method:'PATCH',token:admin.token,data:{version:item.version,action,note}})).value?.item;}
try{
 const reviewer=await admin();moduleAdmin=reviewer;
 await modules(false);
 await req('/auth/signup/start',404,{method:'POST',data:input('research')});
 for(const extra of [{expertise:[topic]},{institution:'Not collected'},{city:'Not collected'},{designation:'Not collected'}])await req('/auth/signup/start',400,{method:'POST',data:input('photographer',extra)});
 for(const extra of [{expertise:[]},{affiliationType:'institution',institution:''},{expertise:[topic,topic]}])await req('/auth/signup/start',400,{method:'POST',data:input('article',extra)});
 await req('/auth/signup/start',409,{method:'POST',data:input('article',{legalVersions:{terms:'stale',privacy:'stale',agreement:'stale'}})});
 const photo=await signup('photographer'),writer=await signup('article'),institutional=await signup('article',{affiliationType:'institution',institution:'QA Institute'});
 check(institutional.item.profile.affiliationType==='institution','Institutional affiliation persists');
 await req('/me/photos',403,{cookie:photo.cookie});
 await req('/me/applications/photographer',401);
 const photoDraft=(await req('/me/applications/photographer',200,{cookie:photo.cookie})).value;
 const {track:_track,applicationModel:_model,...editable}=photoDraft.editableProfile;
 await req('/me/applications/photographer',200,{method:'PATCH',cookie:photo.cookie,data:{version:photoDraft.item.version,action:'save',details:{socialLinks:[],declarations:{}},profile:editable,profileRevision:photoDraft.profileRevision}});
 const social={socialLinks:[{platform:'instagram',url:'https://instagram.com/psf-qa'}],declarations:{ownWork:true,noSensitiveContent:true,licenceToPublish:true,contributorAgreement:true}};
 for(const details of [{...social,socialLinks:[]},{...social,socialLinks:[{platform:'other',url:'http://example.com/portfolio'}]},{...social,socialLinks:[{platform:'instagram',url:'https://x.com/psf-qa'}]},{...social,socialLinks:[{platform:'other',url:'https://127.0.0.1/'}]},{...social,socialLinks:Array(5).fill(social.socialLinks[0])},{...social,city:'Never collected'},{...social,declarations:{...social.declarations,ownWork:false}},{...social,declarations:{...social.declarations,contributorAgreement:false}}])await update(photo,'photographer','submit',details,400);
 await update(photo,'photographer','save',{socialLinks:social.socialLinks});
 let submitted=await update(photo,'photographer','submit',social);check(submitted.status==='pending','Photographer waits for review');check(Object.values(submitted.details.declarationAcceptedAt).every(value=>typeof value==='string'&&Number.isFinite(Date.parse(value))),'Four server declaration times recorded');check(Object.keys(submitted.details.declarationAcceptedAt).length===4,'All declarations recorded');
 await req('/admin/contributor-applications/'+submitted.id,403,{cookie:photo.cookie});
 const review=(await req('/admin/contributor-applications/'+submitted.id,200,{token:reviewer.token})).value;check(review.item.details.socialLinks[0].platform==='instagram','Staff sees actual submitted social link');
 const queue=(await req('/admin/contributor-applications?track=photographer&status=pending&q='+marker,200,{token:reviewer.token})).value;check(queue.items.length===1&&queue.items[0].id===submitted.id,'Photographer review filter is accurate');
 await decision(reviewer,{...submitted,version:submitted.version-1},'approve',409);
 let returned=await decision(reviewer,submitted,'return');check(returned.status==='returned','Staff feedback returns the application');
 await update(photo,'photographer','submit',social);submitted=(await req('/me/applications/photographer',200,{cookie:photo.cookie})).value.item;
 const approved=await decision(reviewer,submitted,'approve');check(approved.status==='approved','Staff approves actual submitted application');
 await decision(reviewer,submitted,'approve',409);
 const photoMe=(await req('/auth/me',200,{cookie:photo.cookie})).value.user;check(photoMe.permissions.includes('gallery.submit'),'Reviewed photographer receives gallery submission');check(!photoMe.permissions.includes('articles.submit')&&!photoMe.permissions.includes('research.submit')&&!photoMe.permissions.includes('gallery.publish'),'Photographer gains no writer or publishing power');
 await req('/me/photos',200,{cookie:photo.cookie});
 const approvedProfile=(await req('/me/profile',200,{cookie:photo.cookie})).value;check(approvedProfile.profile.socialLinks[0].url===social.socialLinks[0].url,'Reviewed social links populate the private saved profile');check(!approvedProfile.profile.isPublic,'Approval does not silently make profile details public');
 await req('/me/applications/photographer',403,{method:'PATCH',cookie:photo.cookie,data:{version:approved.version,action:'save',details:social}});
 const writerDetails={statement:'This is a disposable application used only to verify the new writer flow, including optional professional designation and publication links.',publications:[],profileUrl:''};
 await update(writer,'article','submit',{...writerDetails,writingSampleFileId:null},400);
 await req('/me/files',403,{method:'POST',cookie:writer.cookie,headers:{'x-upload-purpose':'application_writing_sample','x-file-name':'sample.pdf','Content-Type':'application/octet-stream'},raw:Buffer.from('%PDF-1.7')});
 const pendingWriter=await update(writer,'article','submit',writerDetails);await decision(reviewer,pendingWriter,'approve');
 const writerMe=(await req('/auth/me',200,{cookie:writer.cookie})).value.user;check(writerMe.permissions.includes('articles.submit')&&writerMe.permissions.includes('reports.submit'),'Writer receives article/report permissions only after approval');
 await req('/me/applications/article',409,{method:'POST',cookie:writer.cookie,data:{acceptTerms:true,legalVersions:legal}});
 await req('/me/applications/article',400,{method:'POST',cookie:photo.cookie,data:{acceptTerms:true,legalVersions:legal}});
 // Complete only professional profile details; permissions still require application review.
 const profile=(await req('/me/profile',200,{cookie:photo.cookie})).value;
 await req('/me/profile',200,{method:'PATCH',cookie:photo.cookie,data:{revision:profile.revision,expertise:[topic],affiliationType:'independent'}});
 const roleStart=(await req('/me/applications/article',201,{method:'POST',cookie:photo.cookie,data:{acceptTerms:true,legalVersions:legal}})).value.item;check(roleStart.applicationModel==='november_2026'&&roleStart.kind==='role_upgrade','Additional writer role follows new reviewed model');
 const rolePending=await update(photo,'article','submit',writerDetails);
 const photoRole=(await db.query("select role_id from platform_role_grants g join platform_roles r on r.id=g.role_id where g.user_id=$1 and r.key='photographer'",[photo.user.id])).rows[0];
 await db.query('delete from platform_role_grants where user_id=$1 and role_id=$2',[photo.user.id,photoRole.role_id]);
 await decision(reviewer,rolePending,'approve',409);
 await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[photo.user.id,photoRole.role_id]);
 await decision(reviewer,rolePending,'approve');
 const upgraded=(await req('/auth/me',200,{cookie:photo.cookie})).value.user;check(upgraded.permissions.includes('gallery.submit')&&upgraded.permissions.includes('articles.submit'),'Additional reviewed role preserves original photographer access');
 console.log('Writer and photographer signup, review and role-upgrade checks passed.');
 await modules(true);
 for(const extra of [{institution:''},{designation:''},{expertise:[]}])await req('/auth/signup/start',400,{method:'POST',data:input('research',extra)});
 const researcher=await signup('research'),otherResearcher=await signup('research');
 const researchDetails={institution:'QA Institute',designation:'Researcher',programme:'Strategic Studies',department:'',graduationStatus:'enrolled',graduationYear:new Date().getFullYear()+1,registrationNumber:'LOCAL-QA-ONLY',idFileId:null,profileUrls:[],interests:'This synthetic research background is used exclusively for isolated application validation.',purpose:'Verify that contributor identity documents and research prerequisites are enforced by the server.',publications:''};
 await update(researcher,'research','submit',researchDetails,400);
 await req('/me/files',413,{method:'POST',cookie:researcher.cookie,headers:{'x-upload-purpose':'application_id','x-file-name':'oversized-qa-identity.jpg','Content-Type':'application/octet-stream'},raw:Buffer.alloc(5*1024*1024+1)});
 const fakeId=await sharp({create:{width:800,height:600,channels:3,background:'#dcebe1'}}).jpeg().toBuffer();
 const uploaded=(await req('/me/files',201,{method:'POST',cookie:researcher.cookie,headers:{'x-upload-purpose':'application_id','x-file-name':'disposable-qa-identity.jpg','Content-Type':'application/octet-stream'},raw:fakeId})).value.file;privateIds.push(uploaded.id);
 let ready=false;for(let i=0;i<55;i++){const value=(await req('/files/'+uploaded.id,200,{cookie:researcher.cookie})).value.file;checks--;pollRequests++;if(value.status==='ready'){ready=true;break;}assert.notEqual(value.status,'rejected','Actual ID scan must accept clean fixture');await new Promise(resolve=>setTimeout(resolve,1000));}check(ready,'Real security worker processed the clean private ID');
 await req('/files/'+uploaded.id,404,{cookie:otherResearcher.cookie});await req('/files/'+uploaded.id,401);
 const validResearch={...researchDetails,idFileId:uploaded.id};
 for(const details of [{...validResearch,graduationYear:new Date().getFullYear()-1},{...validResearch,registrationNumber:''},{...validResearch,graduationStatus:'graduated',graduationYear:new Date().getFullYear()+1},{...validResearch,graduationStatus:'professional'},{...validResearch,orcid:'0000-0002-1825-0097'},{...validResearch,institution:'Different Institute'}])await update(researcher,'research','submit',details,400);
 await update(otherResearcher,'research','submit',validResearch,400);
 // Legacy applications keep their optional-ID and recorded ORCID contract.
 await db.query("update contributor_applications set application_model='legacy' where id=$1",[otherResearcher.item.id]);
 const legacy=await update(otherResearcher,'research','submit',{...researchDetails,orcid:'0000-0002-1825-0097'});check(legacy.status==='pending'&&legacy.details.orcid==='0000-0002-1825-0097','Historical application model preserves its fields');
 const pendingResearch=await update(researcher,'research','submit',validResearch);
 const privateMetadata=(await req('/admin/contributor-applications/'+pendingResearch.id,200,{token:reviewer.token})).value;check(privateMetadata.item.details.idFileId===uploaded.id,'Staff review references actual private file');
 const roleResearch=await decision(reviewer,pendingResearch,'approve');check(roleResearch.status==='approved','Research application passes independent review');
 const file=(await db.query('select delete_after from private_files where id=$1',[uploaded.id])).rows[0];check(file.delete_after&&new Date(file.delete_after).getTime()<=Date.now()+30*86400000+1000,'ID receives bounded decision-based retention');
 const researcherMe=(await req('/auth/me',200,{cookie:researcher.cookie})).value.user;check(researcherMe.permissions.includes('research.submit'),'Reviewed researcher receives research contributor role');
 const professional=await signup('research');
 await update(professional,'research','save',{...researchDetails,graduationStatus:'professional',graduationYear:null,registrationNumber:''});
 // A missing ID is still denied for a professional, despite graduation fields being inapplicable.
 await update(professional,'research','submit',{...researchDetails,graduationStatus:'professional',graduationYear:null,registrationNumber:''},400);
 await modules(false);await req('/me/applications/research',404,{cookie:professional.cookie});
 await req('/me/files',404,{method:'POST',cookie:professional.cookie,headers:{'x-upload-purpose':'application_id','x-file-name':'disposable-qa-identity.jpg','Content-Type':'application/octet-stream'},raw:fakeId});
 assert.deepEqual(await fingerprint(),before);checks++;
 const receipt={authority:'Actual isolated HTTP signup/OTP/permissions/scanner workers with disposable accounts',observedAt:new Date().toISOString(),environment:'separate-loopback-QA',passed:true,checks,pollRequests,verified:['No user before OTP; one-use OTP, neutral signup and no permission self-grant','Independent/institutional writers and optional designation; no new writing sample','Photographer social platform/domain/bounds/declarations and four server acceptance times','Current-version staff review, return/resubmit, staff-only role grant and previous-role revocation guard','Required owner-bound scanned private 5MB research ID and decision retention','Enrolled/graduate/professional field rules and no new ORCID','Legacy application fields retained; research-off guards','421 archive rows and all existing ID-card records unchanged'],limits:['Native/source signup visuals, full permission matrix, optimized builds, exact-head CI and staging still pending'],productionChanged:false,stagingChanged:false};
 await fs.writeFile(new URL('../docs/platform-november-2026/APPLICATION-API-VERIFICATION.json',import.meta.url),JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{
 if(moduleAdmin)await modules(priorModules?.value?.research?.enabled===true);
 await db.query('delete from contributor_applications where user_id=any($1::uuid[])',[ids]);
 const files=(await db.query('select id from private_files where uploaded_by=any($1::uuid[])',[ids])).rows;
 await db.query('delete from private_files where uploaded_by=any($1::uuid[])',[ids]);
 for(const file of files){const dir=path.resolve(process.env.MEDIA_DIR!,'documents',file.id);assert.ok(dir.startsWith(path.resolve(process.env.MEDIA_DIR!,'documents')+'/'));await fs.rm(dir,{recursive:true,force:true});}
 await db.query('delete from users where id=any($1::uuid[])',[ids]);await db.query('delete from pending_signups where email=any($1::text[])',[emails]);await db.query('delete from email_outbox where "to"=any($1::text[])',[emails]);
 if(priorModules)await db.query('update platform_settings set value=$1,version=$2,updated_by=$3,updated_at=$4,locked=$5 where key=$6',[priorModules.value,priorModules.version,priorModules.updated_by,priorModules.updated_at,priorModules.locked,'modules']);else await db.query("delete from platform_settings where key='modules'");
 await db.end();
}
