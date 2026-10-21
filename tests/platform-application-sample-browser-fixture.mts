import {cleanupTestMailpit} from './test-mailpit-cleanup.mts';
/** Existing-credential local accounts for scoped application UI QA; no real identities or mail. */
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
const require=createRequire(new URL('../backend/package.json',import.meta.url)),{Pool}=require('pg'),{hash}=require('@node-rs/argon2'),{generateSecret}=require('otplib'),{PDFDocument}=require('pdf-lib');
const url=new URL(process.env.DATABASE_URL!);assert.equal(url.hostname,'127.0.0.1');assert.equal(url.port,'5433');assert.equal(url.pathname,'/psf_platform_v1');assert.ok(!process.env.RESEND_API_KEY);
const {encrypt}=await import('../backend/src/server/crypto.ts'),{processPrivateFiles}=await import('../backend/src/server/private-files.ts'),{pool}=await import('../backend/src/db/client.ts');
const db=new Pool({connectionString:process.env.DATABASE_OWNER_URL||process.env.DATABASE_URL}),file=path.resolve('dev-accounts.local.md'),begin='<!-- PSF-APPLICATION-SAMPLE-BROWSER-START -->',end='<!-- PSF-APPLICATION-SAMPLE-BROWSER-END -->',fence=String.fromCharCode(96).repeat(3);
const old=await fs.readFile(file,'utf8').catch(()=>''),saved=old.includes(begin)?JSON.parse(old.split(begin)[1].split(end)[0].trim().slice(8,-3).trim()):null;let state:any=saved;
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
async function persist(){const current=await fs.readFile(file,'utf8').catch(()=>''),clean=current.includes(begin)?current.slice(0,current.indexOf(begin))+current.slice(current.indexOf(end)+end.length):current;await fs.writeFile(file,clean.trimEnd()+'\n\n'+begin+'\n'+fence+'json\n'+JSON.stringify(state,null,2)+'\n'+fence+'\n'+end+'\n',{mode:0o600});}
try{
 const action=process.argv[2];
 if(action==='setup'){
  assert.equal(saved,null,'Clean the existing fixture first.');state={marker:'application-sample-browser-'+Date.now(),users:{},files:[],archive:await digest()};assert.equal(state.archive.n,421);await persist();
  for(const key of ['article','research','staff']){
   const id=randomUUID(),password='LocalSample'+randomBytes(24).toString('base64url')+'9',secret=generateSecret(),email=state.marker+'-'+key+'@example.invalid',token=randomBytes(32).toString('base64url');
   state.users[key]={id,password,secret,email,token};await persist();
   await db.query('insert into users(id,email,name,password_hash,email_verified_at,mfa_enabled,mfa_secret) values($1,$2,$3,$4,now(),$5,$6)',[id,email,key==='staff'?'Local Application Staff':key==='article'?'Local Writing Applicant':'Local Research Applicant',await hash(password,{memoryCost:19456,timeCost:2,parallelism:1}),key==='staff',key==='staff'?encrypt(secret):null]);
   await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '2 hours',now()+interval '2 hours',true)",[id,createHash('sha256').update(token).digest('hex')]);
   if(key==='staff'){const role=randomUUID();state.users[key].role=role;await persist();await db.query("insert into platform_roles(id,key,name,permissions,rank) values($1,$2,'Local application QA',ARRAY['applications.view','users.view','users.edit'],3)",[role,state.marker+'-staff']);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,role]);}
   else{
    await db.query("insert into profiles(user_id,slug,first_name,last_name,title,affiliation,expertise,is_public) values($1,$2,'Local',$3,'Writer','Local University',ARRAY['defence/air'],false)",[id,state.marker+'-'+key,key==='article'?'Writing Applicant':'Research Applicant']);
    const details=key==='article'?{statement:'This disposable local writing application checks file feedback, URL controls and recovery without using any real identity or publication.',publications:['https://example.org/local-writing'],profileUrl:''}:{institution:'Local University',designation:'Writer',department:'Strategic Studies',programme:'MPhil, International Relations',graduationStatus:'enrolled',graduationYear:2028,registrationNumber:'LOCAL-QA-2028',orcid:'',profileUrls:['https://example.org/research-profile'],interests:'A disposable local research application checks conditional fields and readable validation messages.',purpose:'Verify application controls, draft persistence and private files without using real personal data.',publications:''};
    const row=(await db.query("insert into contributor_applications(user_id,track,profile,details,terms_version,agreement_version) values($1,$2,$3,$4,'local-test','local-test') returning id",[id,key,{track:key,firstName:'Local',lastName:key==='article'?'Writing Applicant':'Research Applicant',institution:'Local University',designation:'Writer',expertise:['defence/air']},details])).rows[0];state.users[key].application=row.id;await persist();
   }
  }
  const pdf=await PDFDocument.create();pdf.addPage().drawText('Disposable local application writing sample.\nNo real identity or published content.',{x:40,y:760,size:14,lineHeight:20});const response=await fetch('http://localhost:4000/v1/me/files',{method:'POST',headers:{Origin:'http://www.localhost:3001',Authorization:'Bearer '+state.users.article.token,'Content-Type':'application/octet-stream','X-File-Name':'Local writing sample.pdf','X-Upload-Purpose':'application_writing_sample'},body:new Uint8Array(await pdf.save())}),data=await response.json();assert.equal(response.status,201,data.error?.message);state.files.push(data.file.id);await persist();
  for(let n=0;n<50;n++){await processPrivateFiles(20);const row=(await db.query('select status from private_files where id=$1',[data.file.id])).rows[0];if(row.status==='ready')break;assert.notEqual(row.status,'rejected');await new Promise(r=>setTimeout(r,100));}
  assert.equal((await db.query('select status from private_files where id=$1',[data.file.id])).rows[0].status,'ready');
  await db.query("update contributor_applications set details=details||jsonb_build_object('writingSampleFileId',$2::text) where id=$1",[state.users.article.application,data.file.id]);await persist();assert.deepEqual(await digest(),state.archive);console.log(JSON.stringify({ready:true,archiveUnchanged:true,credentials:'private local file'}));
 }else if(action==='cleanup'){
  assert.ok(state);
  const targets=(Object.values(state.users) as any[]).filter(u=>u.application).map(u=>'/admin/applications/'+u.application),notices=targets.length?(await db.query('select id from notifications where href=any($1::text[])',[targets])).rows.map((n:any)=>n.id):[];
  if(notices.length){await db.query('delete from email_outbox where notification_ids && $1::uuid[]',[notices]);await db.query('delete from notifications where id=any($1::uuid[])',[notices]);}
  for(const u of Object.values(state.users) as any[])await db.query('delete from contributor_applications where user_id=$1',[u.id]);for(const id of state.files){await db.query('delete from private_files where id=$1',[id]);await fs.rm(path.resolve(process.env.MEDIA_DIR||'../media','documents',id),{recursive:true,force:true});}for(const u of Object.values(state.users) as any[]){await db.query('delete from users where id=$1',[u.id]);if(u.role)await db.query('delete from platform_roles where id=$1',[u.role]);await db.query('delete from email_outbox where "to"=$1',[u.email]);}await cleanupTestMailpit((Object.values(state.users) as any[]).map(user=>user.email));assert.deepEqual(await digest(),state.archive);const current=await fs.readFile(file,'utf8');await fs.writeFile(file,current.slice(0,current.indexOf(begin))+current.slice(current.indexOf(end)+end.length),{mode:0o600});console.log(JSON.stringify({cleaned:true,archiveUnchanged:true}));
 }else throw Error('Use setup or cleanup.');
}finally{await db.end();await pool.end();}
