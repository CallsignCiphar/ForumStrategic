import {cleanupTestApplications} from './test-application-cleanup.mts';
import {testLegalVersions} from './test-legal-versions.mts';
/** Local-only acceptance for private optional Article Writer application samples. */
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
process.env.MEDIA_DIR??=fileURLToPath(new URL('../media/',import.meta.url));
const {processPrivateFiles,purgeUnusedPrivateFiles}=await import('../backend/src/server/private-files.ts');
const {pool}=await import('../backend/src/db/client.ts');
const {COOKIE}=await import('../backend/src/server/session.ts');
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg'),{PDFDocument}=require('../backend/node_modules/pdf-lib'),{zipSync,strToU8,unzipSync,strFromU8}=require('../backend/node_modules/fflate');
const url=new URL(process.env.DATABASE_URL!);
assert.ok(['localhost','127.0.0.1'].includes(url.hostname)&&url.port==='5433'&&url.pathname==='/psf_platform_v1','Isolated local database required');
const base=process.env.QA_API_BASE||'http://localhost:4000';
assert.ok(['http://localhost:4000','http://127.0.0.1:4000','http://localhost:4012'].includes(base));
const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();
const marker='application-sample-'+Date.now(),users:string[]=[],roles:string[]=[],files:string[]=[],emails:string[]=[];
const media=path.resolve(process.env.MEDIA_DIR!),sha=(v:string)=>createHash('sha256').update(v).digest('hex');let checks=0;
type Actor={id:string;email:string;token:string};
async function actor(permissions:string[]=[],mfa=true,verified=true):Promise<Actor>{
 const id=randomUUID(),email=marker+'-'+users.length+'@example.invalid',token=randomBytes(32).toString('base64url');users.push(id);emails.push(email);
 await db.query("insert into users(id,email,password_hash,name,mfa_enabled,email_verified_at) values($1,$2,'!','Local sample applicant',$3,$4)",[id,email,mfa,verified?new Date():null]);
 if(permissions.length){const role=randomUUID();roles.push(role);await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)',[role,marker+'-'+users.length,permissions]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,role]);}
 await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,sha(token)]);return{id,email,token};
}
async function application(a:Actor,track='article'){
 return(await db.query("insert into contributor_applications(user_id,track,profile,terms_version,agreement_version) values($1,$2,$3,$4,$5) returning *",[a.id,track,{track,firstName:'Local',lastName:'Sample Applicant',institution:'',designation:'Writer',expertise:['defence/air']},(await testLegalVersions()).terms,(await testLegalVersions()).agreement])).rows[0];
}
async function request(route:string,status:number,a?:Actor,method='GET',body?:unknown){
 const response=await fetch(base+'/v1'+route,{method,headers:{Origin:'http://www.localhost:3001',...(a?{Authorization:'Bearer '+a.token}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(30000)});
 const data=await response.json();assert.equal(response.status,status,route+': '+data.error?.message);checks++;return data;
}
async function upload(a:Actor|undefined,bytes:Uint8Array,name='Sample.pdf',status=201,purpose='application_writing_sample'){
 const response=await fetch(base+'/v1/me/files',{method:'POST',headers:{Origin:'http://www.localhost:3001',...(a?{Authorization:'Bearer '+a.token}:{}),'Content-Type':'application/octet-stream','X-File-Name':encodeURIComponent(name),'X-Upload-Purpose':purpose},body:new Uint8Array(bytes),signal:AbortSignal.timeout(30000)});
 const data=await response.json();assert.equal(response.status,status,data.error?.message);checks++;if(data.file){files.push(data.file.id);await db.query("update private_files set next_scan_at=now()+interval '10 minutes' where id=$1",[data.file.id]);}return data.file;
}
async function content(id:string,status:number,a?:Actor){
 const response=await fetch(base+'/v1/files/'+id+'/content',{headers:a?{Authorization:'Bearer '+a.token}:{},signal:AbortSignal.timeout(30000)});assert.equal(response.status,status,'content access');checks++;return response;
}
async function scan(ids:string[]){
 await db.query("update private_files set next_scan_at=now()-interval '1 second' where id=any($1::uuid[])",[ids]);
 for(let n=0;n<50;n++){await processPrivateFiles(20);const pending=(await db.query("select id from private_files where id=any($1::uuid[]) and status='processing'",[ids])).rowCount;if(!pending)return;await new Promise(r=>setTimeout(r,100));}
 throw Error('Local scanner did not finish sample acceptance');
}
const archive=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
const before=await archive();assert.equal(before.n,421);
try{
 const applicant=await actor(['media.manage']),other=await actor(),research=await actor(),staff=await actor(['applications.view']),reviewer=await actor(['research.review']),mixed=await actor(['applications.view','research.review']),noMfa=await actor(['applications.view'],false),noApp=await actor(),unverified=await actor([],false,false);
 const app=await application(applicant);await application(other);await application(research,'research');await application(unverified);
 const guestJoin=await fetch('http://www.localhost:3001/join/article',{redirect:'manual'});assert.equal(guestJoin.status,200);assert.ok((await guestJoin.text()).includes('Loading your application'));checks+=2;
 const crossTrack=await fetch('http://www.localhost:3001/join/research',{headers:{Cookie:COOKIE+'='+other.token},redirect:'manual'});assert.equal(crossTrack.status,307);assert.ok(crossTrack.headers.get('location')?.endsWith('/portal/application?track=article'));checks+=2;
 const staffJoin=await fetch('http://www.localhost:3001/join/article',{headers:{Cookie:COOKIE+'='+staff.token},redirect:'manual'});assert.equal(staffJoin.status,200);const staffJoinText=await staffJoin.text();assert.ok(staffJoinText.includes('already signed in'));assert.ok(!staffJoinText.includes('Create your account'));checks+=3;
 const mfaJoin=await fetch('http://www.localhost:3001/join/article',{headers:{Cookie:COOKIE+'='+noMfa.token},redirect:'manual'});assert.equal(mfaJoin.status,307);assert.ok(mfaJoin.headers.get('location')?.endsWith('/portal/account?setup=2fa'));checks+=2;
 const contributor=await actor(['articles.submit']);
 const approvedApplication=await application(contributor);await db.query("update contributor_applications set status='approved' where id=$1",[approvedApplication.id]);
 for(const [track,destination] of [['article','/portal'],['research','/portal/apply-role']]){const response=await fetch('http://www.localhost:3001/join/'+track,{headers:{Cookie:COOKIE+'='+contributor.token},redirect:'manual'});assert.equal(response.status,307);assert.ok(response.headers.get('location')?.endsWith(destination));checks+=2;}
 await db.query('update sessions set mfa_passed=false where user_id=$1',[contributor.id]);const incompleteMfa=await fetch('http://www.localhost:3001/join/research',{headers:{Cookie:COOKIE+'='+contributor.token},redirect:'manual'});assert.equal(incompleteMfa.status,307);assert.ok(incompleteMfa.headers.get('location')?.includes('/sign-in?next='));checks+=2;

 const signedOutConfirmation=await fetch('http://www.localhost:3001/join/submitted?track=article',{redirect:'manual'});assert.equal(signedOutConfirmation.status,307);assert.ok(signedOutConfirmation.headers.get('location')?.includes('/sign-in?next='));checks+=2;
 const draftConfirmation=await fetch('http://www.localhost:3001/join/submitted?track=article',{headers:{Cookie:COOKIE+'='+other.token},redirect:'manual'});assert.equal(draftConfirmation.status,307);assert.ok(draftConfirmation.headers.get('location')?.endsWith('/portal/application?track=article'));checks+=2;
 const academic={institution:'Local University',designation:'Writer',programme:'International Relations',graduationStatus:'graduated',graduationYear:new Date().getFullYear()+1,interests:'This isolated application checks graduation requirements without changing real personal records.',purpose:'Validate conditional application fields and current server constraints with disposable local data.'};
 const future=await request('/me/applications/research',400,research,'PATCH',{version:1,action:'submit',details:academic});assert.equal(future.error.field,'graduationYear');checks++;
 await request('/me/applications/research',400,research,'PATCH',{version:1,action:'submit',details:{...academic,graduationStatus:'enrolled'}});
 const enrolled=(await request('/me/applications/research',200,research,'PATCH',{version:1,action:'submit',details:{...academic,graduationStatus:'enrolled',registrationNumber:'LOCAL-ENROLLED'}})).item;
 const editable=(await request('/me/applications/research',200,research,'PATCH',{version:enrolled.version,action:'withdraw'})).item;
 await request('/me/applications/research',200,research,'PATCH',{version:editable.version,action:'submit',details:{...academic,graduationStatus:'professional',graduationYear:null}});

 const pdf=await PDFDocument.create();pdf.addPage().drawText('A private local writing sample, never a publication.');pdf.setAuthor('Local sample applicant');const bytes=await pdf.save();
 await upload(undefined,bytes,'Anonymous.pdf',401);
 await upload(noApp,bytes,'No application.pdf',403);await upload(research,bytes,'Wrong track.pdf',403);await upload(unverified,bytes,'Unverified.pdf',403);
 await upload(applicant,strToU8('not a PDF'),'Invalid.pdf',400);await upload(applicant,bytes,'Invalid.png',400);
 await upload(applicant,new Uint8Array(5*1024*1024+1),'Too large.pdf',413);
 const first=await upload(applicant,bytes),foreign=await upload(other,bytes);
 await request('/files/'+first.id,401);await request('/files/'+first.id,200,applicant);await request('/files/'+first.id,404,other);await request('/files/'+first.id,404,staff);await content(first.id,409,applicant);
 const denied=await request('/me/applications/article',400,applicant,'PATCH',{version:1,action:'save',details:{writingSampleFileId:foreign.id}});assert.equal(denied.error.field,'writingSampleFileId');checks++;
 await db.query("update private_files set purpose='application_id' where id=$1",[first.id]);
 await request('/me/applications/article',400,applicant,'PATCH',{version:1,action:'save',details:{writingSampleFileId:first.id}});
 await db.query("update private_files set purpose='application_writing_sample',delete_after=now()-interval '1 second' where id=$1",[first.id]);
 await request('/me/applications/article',400,applicant,'PATCH',{version:1,action:'save',details:{writingSampleFileId:first.id}});await request('/files/'+first.id,404,applicant);
 await db.query('update private_files set delete_after=null where id=$1',[first.id]);
 let saved=(await request('/me/applications/article',200,applicant,'PATCH',{version:1,action:'save',details:{writingSampleFileId:first.id}})).item;
 await request('/files/'+first.id,200,staff);await request('/files/'+first.id,404,reviewer);await request('/files/'+first.id,404,mixed);await request('/files/'+first.id,403,noMfa);
 const details={statement:'An isolated application acceptance test checks ownership, safe document processing and private review access without changing any real publication.',publications:['https://example.org/writing'],profileUrl:''};
 await request('/me/applications/article',409,applicant,'PATCH',{version:saved.version,action:'submit',details});
 const library=await request('/admin/cms/media?type=document&uploader='+applicant.id,200,applicant);assert.ok(!JSON.stringify(library).includes(first.id));checks++;
 const raw=await fetch(base+'/media/uploads/documents/'+first.id+'/source.pdf');assert.equal(raw.status,404);checks++;
 const office=zipSync({'[Content_Types].xml':strToU8('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),'word/document.xml':strToU8('<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Private local sample.</w:t></w:r></w:p></w:body></w:document>'),'docProps/core.xml':strToU8('<?xml version="1.0"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:creator>Private test author</dc:creator></cp:coreProperties>')});
 const docx=await upload(applicant,office,'Sample.docx');
 const active=await upload(applicant,zipSync({...unzipSync(office),'word/vbaProject.bin':strToU8('Macro content is prohibited')}),'Active.docx');
 const infected=await upload(other,zipSync({...unzipSync(office),'word/eicar.com':strToU8('X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*')}),'Scanner test.docx');
 await scan([first.id,foreign.id,docx.id,active.id,infected.id]);
 for(const id of [first.id,docx.id])assert.equal((await request('/files/'+id,200,applicant)).file.status,'ready');checks+=2;
 assert.equal((await request('/files/'+active.id,200,applicant)).file.status,'rejected');assert.equal((await request('/files/'+infected.id,200,other)).file.status,'rejected');checks+=2;
 await request('/me/applications/article',400,applicant,'PATCH',{version:saved.version,action:'save',details:{writingSampleFileId:active.id}});
 const pdfView=await content(first.id,200,staff);assert.equal(pdfView.headers.get('cache-control'),'private, no-store');assert.match(pdfView.headers.get('content-security-policy')||'',/sandbox/);assert.equal((await PDFDocument.load(await pdfView.arrayBuffer())).getAuthor(),undefined);assert.match(pdfView.headers.get('x-robots-tag')||'',/noindex/);checks+=4;
 const proxied=await fetch('http://www.localhost:3001/api/v1/files/'+first.id+'/content',{headers:{Authorization:'Bearer '+staff.token}});assert.equal(proxied.status,200);assert.match(proxied.headers.get('content-security-policy')||'',/sandbox/);checks+=2;
 const officeView=await content(docx.id,200,applicant);assert.match(officeView.headers.get('content-disposition')||'',/^attachment;/);assert.ok(!strFromU8(unzipSync(new Uint8Array(await officeView.arrayBuffer()))['docProps/core.xml']).includes('Private test author'));checks+=2;
 saved=(await request('/me/applications/article',200,applicant,'PATCH',{version:saved.version,action:'save',details})).item;assert.equal(saved.details.writingSampleFileId,first.id);checks++;
 saved=(await request('/me/applications/article',200,applicant,'PATCH',{version:saved.version,action:'submit',details})).item;assert.equal(saved.status,'pending');assert.equal(saved.details.writingSampleFileId,first.id);checks+=2;
 const pendingJoin=await fetch('http://www.localhost:3001/join/article',{headers:{Cookie:COOKIE+'='+applicant.token},redirect:'manual'});assert.equal(pendingJoin.status,307);assert.ok(pendingJoin.headers.get('location')?.endsWith('/join/submitted?track=article'));checks+=2;
 const confirmed=await fetch('http://www.localhost:3001/join/submitted?track=article',{headers:{Cookie:COOKIE+'='+applicant.token},redirect:'manual'});assert.equal(confirmed.status,200);const confirmationText=await confirmed.text();assert.ok(confirmationText.includes('Application submitted!'));assert.ok(confirmationText.includes(applicant.email));assert.ok(!confirmationText.includes(other.email));assert.ok(!confirmationText.includes('Withdraw application'));assert.match(confirmed.headers.get('x-robots-tag')||'',/noindex/);checks+=6;
 const invalidTrack=await fetch('http://www.localhost:3001/join/submitted?track=unknown',{headers:{Cookie:COOKIE+'='+applicant.token},redirect:'manual'});assert.equal(invalidTrack.status,404);checks++;

 await upload(applicant,bytes,'Read-only application.pdf',403);
 const review=await request('/admin/contributor-applications/'+app.id,200,staff);assert.equal(review.item.details.writingSampleFileId,first.id);assert.deepEqual(review.profileLabels.expertise,['Defence / Air']);assert.deepEqual(review.item.profile.expertise,['defence/air']);checks+=3;
 const exported=await request('/me/export',200,applicant);assert.ok(exported.documents.some((d:any)=>d.id===first.id&&d.purpose==='application_writing_sample'));assert.ok(!JSON.stringify(exported.documents).includes('sourceKey'));checks+=2;
 await db.query("update private_files set created_at=now()-interval '8 days' where id=$1",[first.id]);await purgeUnusedPrivateFiles();await request('/files/'+first.id,200,staff);await fs.access(path.join(media,'documents',first.id,'source.pdf'));checks++;
 await db.query("update users set status='suspended' where id=$1",[staff.id]);await request('/files/'+first.id,401,staff);await db.query("update users set status='active' where id=$1",[staff.id]);
 saved=(await request('/me/applications/article',200,applicant,'PATCH',{version:saved.version,action:'withdraw'})).item;
 saved=(await request('/me/applications/article',200,applicant,'PATCH',{version:saved.version,action:'save',details:{...details,writingSampleFileId:null}})).item;assert.equal(saved.details.writingSampleFileId,null);checks++;
 await request('/files/'+first.id,404,staff);await content(first.id,404,staff);await request('/files/'+first.id,200,applicant);
 await purgeUnusedPrivateFiles();assert.equal((await db.query('select id from private_files where id=$1',[first.id])).rowCount,0);await assert.rejects(fs.access(path.join(media,'documents',first.id)));checks+=2;
 assert.deepEqual(await archive(),before);checks++;
 const receipt={schemaVersion:1,journeyId:'identity.application-writing-sample',observedAt:new Date().toISOString(),passed:true,checks,environment:process.env.NODE_ENV==='production'?'isolated-local-production-api':'isolated-local-api',scanner:'real local ClamAV',archiveRowsUnchanged:421,archiveChecksumUnchanged:true,productionChanged:false,coverage:['verified editable article application only','PDF/DOCX5MB and content-signature limits','owner/purpose/deleted/expiry checks','processing permits save and blocks submit','rejected/malicious Office and EICAR denial','unattached/foreign/public/raw/media-catalogue denial','application staff MFA and peer-review/mixed-role denial','processed PDF/Office metadata removal','legacy omitted field preserves reference and explicit null removes it','read-only submitted applications','owner export without storage paths','attached reference survives7-day cleanup','detachment immediately revokes staff fetch','unattached original/processed bytes are purged','confirmation requires current own pending application and rejects signed-out/draft/invalid-track URLs','logged-in signup respects MFA, existing applications and current/extra contributor access','future completed graduation year denied; enrolled ID/year remain conditional','all421 original records unchanged']};
 await fs.writeFile('../docs/platform-v1/application-sample-api-verification.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{
 await cleanupTestApplications(db,users,emails);
 const targets=(await db.query('select id from contributor_applications where user_id=any($1::uuid[])',[users])).rows.map((a:any)=>'/admin/applications/'+a.id),notices=targets.length?(await db.query('select id from notifications where href=any($1::text[])',[targets])).rows.map((n:any)=>n.id):[];
 if(notices.length){await db.query('delete from email_outbox where notification_ids && $1::uuid[]',[notices]);await db.query('delete from notifications where id=any($1::uuid[])',[notices]);}
 for(const id of users)await db.query('delete from contributor_applications where user_id=$1',[id]);
 for(const id of files){await db.query('delete from private_files where id=$1',[id]);await fs.rm(path.join(media,'documents',id),{recursive:true,force:true});}
 for(const id of users)await db.query('delete from users where id=$1',[id]);for(const id of roles)await db.query('delete from platform_roles where id=$1',[id]);for(const email of emails)await db.query('delete from email_outbox where "to"=$1',[email]);
 await db.end();await pool.end();
}
