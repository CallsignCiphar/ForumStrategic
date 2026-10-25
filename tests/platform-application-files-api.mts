import {cleanupTestApplications} from './test-application-cleanup.mts';
import {testLegalVersions} from './test-legal-versions.mts';
import assert from 'node:assert/strict';import {randomBytes,randomUUID,createHash} from 'node:crypto';import {createRequire} from 'node:module';import fs from 'node:fs/promises';import path from 'node:path';
import {fileURLToPath} from 'node:url';
process.env.MEDIA_DIR ??= fileURLToPath(new URL('../media/',import.meta.url));
const {processPrivateFiles,purgeUnusedPrivateFiles}=await import('../backend/src/server/private-files.ts'),{pool}=await import('../backend/src/db/client.ts'),{prepareDocument}=await import('../backend/src/server/document-format.ts');
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg'),{PDFDocument}=require('../backend/node_modules/pdf-lib'),sharp=require('../backend/node_modules/sharp');
const url=new URL(process.env.DATABASE_URL!);assert.ok(['localhost','127.0.0.1'].includes(url.hostname)&&url.port==='5433'&&url.pathname==='/psf_platform_v1');
const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();
const marker='application-files-'+Date.now(),users:string[]=[],roles:string[]=[],files:string[]=[],emails:string[]=[];let checks=0;
const sha=(s:string)=>createHash('sha256').update(s).digest('hex'),media=path.resolve(process.env.MEDIA_DIR||'../media');
async function fixture(permissions:string[]=[],mfa=true){const id=randomUUID(),email=marker+'-'+users.length+'@example.invalid',token=randomBytes(32).toString('base64url');users.push(id);emails.push(email);await db.query("insert into users(id,email,password_hash,name,mfa_enabled,email_verified_at) values($1,$2,'!','Local application fixture',$3,now())",[id,email,mfa]);if(permissions.length){const role=randomUUID();roles.push(role);await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,$4)',[role,marker+'-'+users.length,permissions,permissions.includes('applications.decide')?4:1]);await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,role]);}await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,sha(token)]);return{id,email,token};}
const profile={track:'research',firstName:'Local',lastName:'Applicant',institution:'Local University',designation:'Student',expertise:['defence/air']};
const details={institution:'Local University',designation:'Student',department:'Local Studies',programme:'Local Degree',graduationStatus:'enrolled',graduationYear:2028,registrationNumber:'LOCAL-TEST-ONLY',orcid:'',profileUrls:[],interests:'A local test of research interest and source verification for the application workflow.',purpose:'This disposable local application tests private document retention and access control.',publications:''};
async function application(user:{id:string}){return(await db.query("insert into contributor_applications(user_id,track,profile,terms_version,agreement_version) values($1,'research',$2,$3,$4) returning *",[user.id,profile,(await testLegalVersions()).terms,(await testLegalVersions()).agreement])).rows[0];}
async function req(p:string,status:number,token='',method='GET',body?:unknown){const r=await fetch('http://localhost:4000/v1'+p,{method,headers:{Origin:'http://www.localhost:3001',...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});const data=await r.json();assert.equal(r.status,status,`${p}: ${data.error?.message}`);checks++;return data;}
async function upload(user:{token:string},bytes:Uint8Array,purpose='application_id',name='Local application verification.pdf',status=201){const r=await fetch('http://localhost:4000/v1/me/files',{method:'POST',headers:{Origin:'http://www.localhost:3001',Authorization:'Bearer '+user.token,'Content-Type':'application/octet-stream','X-File-Name':encodeURIComponent(name),'X-Upload-Purpose':purpose},body:new Uint8Array(bytes)});const data=await r.json();assert.equal(r.status,status,data.error?.message);checks++;if(data.file)files.push(data.file.id);return data.file;}
const digest=async()=> (await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];const before=await digest();
try{
 const author=await fixture(),other=await fixture(),staff=await fixture(['applications.view','applications.decide','users.edit']),reviewer=await fixture(['research.review']),mixed=await fixture(['research.review','applications.view']),noMfa=await fixture(['applications.view'],false);
 const app=await application(author);await application(other);
 const pdf=await PDFDocument.create();pdf.addPage().drawText('Disposable local application document. No real identity data.');pdf.setAuthor('Private fixture metadata');const bytes=await pdf.save();
 await upload(reviewer,bytes,'application_id','No application.pdf',403);await upload(author,bytes,'research_manuscript','Not a contributor.pdf',403);
 const file=await upload(author,bytes),otherFile=await upload(other,bytes);
 await db.query("update private_files set next_scan_at=now()+interval '5 minutes' where id=any($1::uuid[])",[files]);
 await req('/files/'+file.id,401);await req('/files/'+file.id,404,other.token);await req('/files/'+file.id,404,staff.token);await req('/files/'+file.id+'/content',409,author.token);
 await req('/me/applications/research',400,author.token,'PATCH',{version:1,action:'save',details:{idFileId:otherFile.id}});
 let saved=(await req('/me/applications/research',200,author.token,'PATCH',{version:1,action:'save',details:{idFileId:file.id}})).item;
 for(const [who,status] of [[staff,200],[noMfa,403],[reviewer,404],[mixed,404]] as const)await req('/files/'+file.id,status,who.token);
 await req('/me/applications/research',409,author.token,'PATCH',{version:saved.version,action:'submit',details:{...details,idFileId:file.id}});
 await db.query("update private_files set next_scan_at=now()-interval '1 second' where id=any($1::uuid[])",[files]);await processPrivateFiles(20);
 const ready=(await req('/files/'+file.id,200,author.token)).file;assert.equal(ready.status,'ready');assert.equal(ready.authorMetadataWarning,false);checks+=2;
 const content=await fetch('http://localhost:4000/v1/files/'+file.id+'/content',{headers:{Authorization:'Bearer '+staff.token}});assert.equal(content.status,200);assert.equal(content.headers.get('cache-control'),'private, no-store');assert.equal((await PDFDocument.load(await content.arrayBuffer())).getAuthor(),undefined);checks+=3;
 assert.equal((await fetch('http://localhost:4000/media/documents/'+file.id)).status,404);assert.equal((await fetch('http://localhost:4000/media/uploads/documents/'+file.id+'/source.pdf')).status,404);checks+=2;
 saved=(await req('/me/applications/research',200,author.token,'PATCH',{version:saved.version,action:'submit',details:{...details,idFileId:file.id}})).item;
 await upload(author,bytes,'application_id','Pending application.pdf',403);
 const decided=(await req('/admin/contributor-applications/'+app.id,200,staff.token,'PATCH',{version:saved.version,action:'return',note:'Please expand the description of the intended research contribution.'})).item;
 const deadline=(await db.query('select delete_after from private_files where id=$1',[file.id])).rows[0].delete_after;assert.ok(Math.abs(deadline.getTime()-new Date(decided.decidedAt).getTime()-30*86400000)<5);checks++;
 await db.query("update private_files set created_at=now()-interval '8 days' where id=$1",[file.id]);await purgeUnusedPrivateFiles();await req('/files/'+file.id,200,author.token);
 const again=(await req('/me/applications/research',200,author.token,'PATCH',{version:decided.version,action:'submit',details:{...details,idFileId:file.id}})).item;
 await req('/admin/contributor-applications/'+app.id,200,staff.token,'PATCH',{version:again.version,action:'approve'});
 assert.equal((await db.query('select delete_after from private_files where id=$1',[file.id])).rows[0].delete_after.getTime(),deadline.getTime());checks++;
 const exported=(await req('/me/export',200,author.token)).documents;assert.equal(exported.find((d:any)=>d.id===file.id).purpose,'application_id');assert.ok(!JSON.stringify(exported).includes('sourceKey'));checks+=2;
 await db.query("update private_files set delete_after=now()-interval '1 second' where id=$1",[file.id]);await req('/files/'+file.id,404,author.token);await req('/files/'+file.id+'/content',404,staff.token);
 await purgeUnusedPrivateFiles();assert.equal((await db.query('select id from private_files where id=$1',[file.id])).rowCount,0);checks++;await assert.rejects(fs.access(path.join(media,'documents',file.id)));checks++;
 const retained=(await req('/admin/contributor-applications/'+app.id,200,staff.token)).item;assert.equal(retained.status,'approved');assert.equal(retained.details.idFileId,undefined);assert.ok(retained.details.idDocumentRemovedAt);checks+=3;
 const small=await sharp({create:{width:500,height:700,channels:3,background:'#ffffff'}}).png().toBuffer();await assert.rejects(prepareDocument(small,'png','application_id',''),/600 pixels/);checks++;
 const good=await sharp({create:{width:600,height:800,channels:3,background:'#ffffff'}}).withMetadata({exif:{IFD0:{Artist:'Private applicant'}}}).png().toBuffer();const prepared=await prepareDocument(good,'png','application_id','');assert.equal((await sharp(prepared.bytes).metadata()).exif,undefined);checks++;
 await upload(other,new Uint8Array(5*1024*1024+1),'application_id','Too large.pdf',413);
 await db.query("insert into user_roles(user_id,role) values($1,'super_admin')",[staff.id]);
 const priorDeletion=(await db.query('select delete_after from private_files where id=$1',[otherFile.id])).rows[0].delete_after;
 await req('/admin/users/'+other.id,409,staff.token,'DELETE');
 assert.deepEqual((await db.query('select delete_after from private_files where id=$1',[otherFile.id])).rows[0].delete_after,priorDeletion);checks++;
 await fs.access(path.join(media,'documents',otherFile.id));checks++;
 assert.deepEqual(await digest(),before);checks++;
 const receipt={passed:true,checks,archiveRowsUnchanged:before.n,archiveChecksumUnchanged:true,checkedAt:new Date().toISOString(),scanner:'real local ClamAV',coverage:['optional pending-app upload','ownership/purpose checks','processing blocks submit but permits draft','unattached staff denial','staff MFA enforcement','reviewer and mixed-role denial','private processed copy and metadata removal','public/raw file denial','30-day deadline cannot extend','attached file retained','expiry denies access before cleanup','cleanup removes bytes and reference','application remains intact','image dimensions and 5MB limit','export omits storage keys','legacy direct account erasure refused without reviewed deletion request; document retained']};await fs.writeFile('/tmp/psf-application-files-results.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{
 await cleanupTestApplications(db,users,emails);
 for(const id of users)await db.query('delete from contributor_applications where user_id=$1',[id]);for(const id of files){await db.query('delete from private_files where id=$1',[id]);await fs.rm(path.join(media,'documents',id),{recursive:true,force:true});}for(const id of users)await db.query('delete from users where id=$1',[id]);for(const id of roles)await db.query('delete from platform_roles where id=$1',[id]);for(const email of emails)await db.query('delete from email_outbox where "to"=$1',[email]);await db.end();await pool.end();
}
