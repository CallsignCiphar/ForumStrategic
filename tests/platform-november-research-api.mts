/** Real isolated research HTTP/scanner/transition regressions; native/legal/provider acceptance is separate. */
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import {EditorialFixture} from './editorial-fixture.mts';
const require=createRequire(new URL('../backend/package.json',import.meta.url)),{Client}=require('pg'),{PDFDocument}=require('pdf-lib'),{zipSync,unzipSync,strToU8,strFromU8}=require('fflate'),sharp=require('sharp');
import path from 'node:path';
const url=new URL(process.env.DATABASE_OWNER_URL!);assert.equal(url.hostname,'127.0.0.1');assert.equal(url.port,'15433');assert.equal(url.pathname,'/psf_platform_v1');
const db=new Client({connectionString:url.href});await db.connect();
const marker='nov-research-'+Date.now(),actors:any[]=[],submissions:string[]=[],posts:string[]=[],files:string[]=[];const resources=new EditorialFixture(db,marker);let checks=0,seq=0;
const base='http://127.0.0.1:4000/v1',sha=(s:string)=>createHash('sha256').update(s).digest('hex');
const original=(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];assert.ok(original.n>0,'Load an archive into the isolated QA database before checking publication isolation');
const originalCards=(await db.query("select count(*)::int n,md5(coalesce(string_agg(row_to_json(c)::text,'' order by id),'')) digest from id_cards c")).rows[0];
const originalModules=(await db.query("select * from platform_settings where key='modules'")).rows[0];
async function req(path:string,status:number,actor?:any,data?:unknown,method=data===undefined?'GET':'POST'){
 const response=await fetch(base+path,{method,signal:AbortSignal.timeout(30000),headers:{Origin:'http://www.localhost:3001','Content-Type':'application/json','x-forwarded-for':'127.81.'+(Math.floor(++seq/250)+1)+'.'+(seq%250+1),...actor?{Authorization:'Bearer '+actor.token}:{}},body:data===undefined?undefined:JSON.stringify(data)});
 const result=await response.json();assert.equal(response.status,status,`${path}: ${result.error?.code} ${result.error?.message}`);checks++;return result;
}
async function upload(purpose:string,actor:any,status=201,content?:Uint8Array,filename=marker+'-private-name.pdf'){
 const pdf=await PDFDocument.create();pdf.addPage([595,842]).drawText('Isolated research file access verification',{x:50,y:740,size:12});pdf.setAuthor(actor.name);
 const response=await fetch(base+'/me/files',{method:'POST',signal:AbortSignal.timeout(30000),headers:{Origin:'http://www.localhost:3001',Authorization:'Bearer '+actor.token,'Content-Type':'application/octet-stream','X-Upload-Purpose':purpose,'X-File-Name':encodeURIComponent(filename)},body:new Uint8Array(content||await pdf.save())});
 const result=await response.json();if(result.file?.id)files.push(result.file.id);assert.equal(response.status,status,'Upload '+purpose+': '+JSON.stringify(result.error||{}));checks++;return result.file;
}
async function scanned(purpose:string,actor:any,bytes?:Uint8Array,filename?:string){const file=await upload(purpose,actor,201,bytes,filename);const {processPrivateFiles}=await import('../backend/src/server/private-files.ts');await processPrivateFiles(20);const detail=(await req('/files/'+file.id,200,actor)).file;assert.equal(detail.status,'ready');checks++;return file.id;}
async function documentContent(id:string,status:number,actor?:any){const response=await fetch(base+'/files/'+id+'/content',{headers:{Origin:'http://www.localhost:3001',...(actor?{Authorization:'Bearer '+actor.token}:{})},signal:AbortSignal.timeout(30000)});assert.equal(response.status,status,'Document content access');checks++;if(status===200){const bytes=new Uint8Array(await response.clone().arrayBuffer());assert.equal(new TextDecoder().decode(bytes.slice(0,5)),'%PDF-');assert.equal(response.headers.get('cache-control'),'private, no-store');assert.match(response.headers.get('content-disposition')||'',/Research%20manuscript|Annotated%20review|Ethics%20approval%20letter|private-name/);checks+=3;}return response;}
async function documentPreview(id:string,status:number,actor?:any){
 const response=await fetch(base+'/files/'+id+'/preview?page=1',{headers:{Origin:'http://www.localhost:3001',...(actor?{Authorization:'Bearer '+actor.token}:{})},signal:AbortSignal.timeout(30000)});
 assert.equal(response.status,status,'Document preview access');checks++;
 if(status===200){assert.match(response.headers.get('content-type')||'',/^image\/png/);assert.equal(response.headers.get('cache-control'),'private, no-store');const metadata=await sharp(new Uint8Array(await response.arrayBuffer())).metadata();assert.ok((metadata.width||0)>0&&(metadata.height||0)>0);checks+=3;}
}
async function person(legacy='reader',typed?:string){
 const id=randomUUID(),email=marker+'-'+actors.length+'@example.invalid',name='Disposable '+(typed||legacy)+' '+actors.length;
 await db.query('insert into users(id,email,password_hash,name,email_verified_at,mfa_enabled) values($1,$2,$3,$4,now(),true)',[id,email,'!',name]);
 await db.query('insert into profiles(user_id,slug,affiliation,title,bio) values($1,$2,$3,$4,$5)',[id,marker+'-'+actors.length,'QA professional institution','QA designation','Disposable local professional biography']);
 if(legacy!=='reader')await db.query('insert into user_roles(user_id,role) values($1,$2)',[id,legacy]);
 if(typed)await db.query('insert into platform_role_grants(user_id,role_id) select $1,id from platform_roles where key=$2',[id,typed]);
 const token=randomBytes(32).toString('base64url');await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '4 hours',now()+interval '1 hour',true)",[id,sha(token)]);
 const actor={id,email,name,token};actors.push(actor);return actor;
}
async function modules(enabled:boolean,actor:any){const setting=await req('/admin/settings/modules',200,actor);return req('/admin/settings/modules',200,actor,{version:setting.version,value:{research:{enabled}},reason:'Disposable integration test of research module visibility'},'PUT');}
async function draft(author:any,title=marker){const d=await req('/submissions',201,author,{type:'Research paper',title,abstract:'A disposable research API fixture.',areaTopic:'defence',areaSub:'air',keywords:['security','evidence','analysis'],details:{humanParticipants:false}});submissions.push(d.submission.id);return d.submission.id;}
async function screening(id:string,editor:any){await db.query("update submissions set status='desk_review',editor_id=$2 where id=$1",[id,editor.id]);}
const score={originality:4,methodology:4,evidence:4,clarity:4,relevance:4};
try{
 const admin=await person('super_admin'),editor=await person('editor'),final=await person('moderator'),author=await person('contributor'),academic=await person('reviewer','academic_reviewer'),psf=await person('reviewer','psf_reviewer'),replacement=await person('reviewer','academic_reviewer'),legacyReviewer=await person('reviewer'),other=await person(),regularAdmin=await person('admin');
 const config=await req('/platform/config',200);assert.equal(config.modules.research.enabled,false);checks++;
 await req('/research',404);await req('/reviews',404,academic);
await req('/submissions',404,author,{type:'Research paper',title:marker,areaTopic:'defence'});
 await req('/admin/roles',403,regularAdmin);await req('/admin/roles',403,other);
 await req('/admin/roles',403,admin,{name:marker+' forbidden',rank:2,permissions:['roles.view']});
 const visible=(await req('/admin/roles',200,admin)).items;assert.ok(visible.some((r:any)=>r.key==='academic_reviewer'));assert.ok(visible.some((r:any)=>r.key==='psf_reviewer'));checks+=2;
 await modules(true,admin);assert.equal((await req('/platform/config',200)).modules.research.enabled,true);checks++;
 const id=await draft(author);assert.equal((await req('/submissions/'+id,200,author)).submission.reviewModel,'academic_psf');checks++;
 const manuscript=await scanned('research_manuscript',author),ethics=await scanned('research_ethics',author),annotation=await scanned('review_annotation',academic);
 for(const purpose of ['research_manuscript','research_ethics','research_response','research_title_page','research_supplement'])await upload(purpose,author,413,new Uint8Array(10*1024*1024+1));await upload('review_annotation',academic,413,new Uint8Array(10*1024*1024+1));
 await req('/submissions/'+id,400,author,{editRevision:1,details:{humanParticipants:true,manuscriptFileId:ethics}},'PATCH');
 await req('/submissions/'+id,200,author,{editRevision:1,details:{humanParticipants:true,manuscriptFileId:manuscript,ethicsFileId:ethics}},'PATCH');
 await documentContent(manuscript,401);await documentContent(manuscript,404,other);await documentContent(ethics,200,author);

 await screening(id,editor);
 await req(`/submissions/${id}/reviewers`,400,editor,{reviewerId:academic.id});
 await req(`/submissions/${id}/reviewers`,400,editor,{reviewerId:legacyReviewer.id,slot:'academic'});
 await req(`/submissions/${id}/reviewers`,400,editor,{reviewerId:psf.id,slot:'academic'});
 const a=(await req(`/submissions/${id}/reviewers`,201,editor,{reviewerId:academic.id,slot:'academic'})).assignment;
 await req(`/submissions/${id}/reviewers`,409,editor,{reviewerId:replacement.id,slot:'academic'});
 await req(`/submissions/${id}/actions`,400,editor,{action:'send_to_review',screening:{inScope:true,formatting:true,references:true,wordCount:true}});
 const b=(await req(`/submissions/${id}/reviewers`,201,editor,{reviewerId:psf.id,slot:'psf'})).assignment;
 await documentContent(manuscript,200,academic);await documentPreview(manuscript,200,academic);await documentPreview(manuscript,404,other);await req('/files/'+ethics,404,academic);await documentContent(ethics,404,academic);await documentPreview(ethics,404,academic);
 const named=(await req('/files/'+manuscript,200,academic)).file;assert.equal(named.name,'Research manuscript.pdf');assert.equal(named.authorMetadataWarning,false);checks+=2;
 const cleanPdf=await PDFDocument.load(new Uint8Array(await (await documentContent(manuscript,200,academic)).arrayBuffer()));assert.ok(!cleanPdf.getAuthor());checks++;
 const review=await req('/reviews/'+a.id,200,academic);assert.equal(review.submission.author.name,author.name);assert.equal(review.submission.author.institution,'QA professional institution');assert.ok(!JSON.stringify(review).includes(author.email));checks+=3;
 await req('/reviews/'+a.id,403,other);
 const submissionView=(await req('/submissions/'+id,200,academic)).submission;assert.equal(submissionView.author.name,author.name);assert.ok(!JSON.stringify(submissionView).includes(author.email));checks+=2;
 // New-slot role revocation takes effect even if generic review permission remains.
 await db.query("delete from platform_role_grants where user_id=$1 and role_id=(select id from platform_roles where key='academic_reviewer')",[academic.id]);
 await req('/reviews/'+a.id,404,academic);await req('/submissions/'+id,404,academic);await req('/files/'+manuscript,404,academic);await documentContent(manuscript,404,academic);await documentPreview(manuscript,404,academic);
 await db.query("insert into platform_role_grants(user_id,role_id) select $1,id from platform_roles where key='academic_reviewer'",[academic.id]);
 for(const [assignment,actor] of [[a,academic],[b,psf]] as const)await req('/reviews/'+assignment.id,200,actor,{action:'accept',declaration:true});
 await req('/reviews/'+a.id,200,academic,{action:'save',draftRevision:1,annotatedFileId:annotation,commentsToAuthor:'An annotated local review draft.'});await req('/files/'+annotation,404,author);await documentContent(annotation,404,author);
 await req(`/submissions/${id}/actions`,200,editor,{action:'send_to_review',screening:{inScope:true,formatting:true,references:true,wordCount:true}});
 for(const [assignment,actor] of [[a,academic],[b,psf]] as const)await req('/reviews/'+assignment.id,200,actor,{action:'submit',draftRevision:(await req('/reviews/'+assignment.id,200,actor)).review.draftRevision,recommendation:'accept',scores:score,commentsToAuthor:'The evidence and analysis are clearly presented and the manuscript can proceed to independent editorial approval.',commentsToEditor:'CONFIDENTIAL-'+actor.id,declaration:true});
 await documentContent(annotation,200,author);await documentContent(annotation,404,other);
 const assessed=(await req('/submissions/'+id,200,author)).submission;
 assert.deepEqual(assessed.reviews.map((r:any)=>r.label).sort(),['Reviewer 1 (academic)','Reviewer 2 (PSF)']);checks++;
 for(const actor of [academic,psf])for(const value of [actor.id,actor.email,actor.name,'CONFIDENTIAL-'+actor.id])assert.ok(!JSON.stringify(assessed).includes(value));checks++;
 assert.equal(assessed.status,'awaiting_approval');checks++;
 await req(`/submissions/${id}/actions`,403,editor,{action:'approve'});
 await req(`/submissions/${id}/actions`,200,final,{action:'approve'});
 // Full real-scan new-model submit, human-participant guard and written revision cycle.
 const legalVersions=await req('/platform/legal-versions',200);
 const docx=zipSync({'[Content_Types].xml':strToU8('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),'word/document.xml':strToU8('<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Isolated manuscript content</w:t></w:r></w:p></w:body></w:document>'),'_rels/.rels':strToU8('<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),'docProps/core.xml':strToU8('<?xml version="1.0"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:creator>'+author.name+'</dc:creator></cp:coreProperties>')});
 const fullManuscript=await scanned('research_manuscript',author,docx,marker+'-manuscript.docx');
 const imageEthics=await scanned('research_ethics',author,await sharp({create:{width:700,height:1000,channels:3,background:'#e8efe8'}}).withExif({IFD0:{Artist:author.name}}).png().toBuffer(),marker+'-ethics.png');
 const jpegEthics=await scanned('research_ethics',author,await sharp({create:{width:700,height:1000,channels:3,background:'#dce7dc'}}).jpeg().toBuffer(),marker+'-ethics.jpg');
 const download=await fetch(base+'/files/'+fullManuscript+'/content',{headers:{Authorization:'Bearer '+author.token}});assert.equal(download.status,200);const cleanOffice=unzipSync(new Uint8Array(await download.arrayBuffer()));assert.ok(!strFromU8(cleanOffice['docProps/core.xml']).includes(author.name));assert.ok(strFromU8(cleanOffice['docProps/core.xml']).includes('Contributor'));checks+=3;
 const imageDownload=await fetch(base+'/files/'+imageEthics+'/content',{headers:{Authorization:'Bearer '+author.token}});assert.equal(imageDownload.status,200);const imageMetadata=await sharp(new Uint8Array(await imageDownload.arrayBuffer())).metadata();assert.ok(!imageMetadata.exif);checks+=2;
 const fullInput=await resources.input(author,'Research paper',{title:marker+' complete research cycle',keywords:['security','evidence','methods'],details:{humanParticipants:true,funding:'',manuscriptFileId:fullManuscript}});
 const complete=(await req('/submissions',201,author,fullInput)).submission;submissions.push(complete.id);
 const missingEthics=await req('/submissions/'+complete.id+'/actions',400,author,{action:'submit',declaration:true,legalVersions});assert.equal(missingEthics.error.field,'ethicsFileId');checks++;
 let working=(await req('/submissions/'+complete.id,200,author)).submission;
 await req('/submissions/'+complete.id,400,author,{editRevision:working.editRevision,details:{...working.details,ethicsFileId:manuscript}},'PATCH');
 const supplement=await scanned('research_supplement',author);
 await req('/submissions/'+complete.id,400,author,{editRevision:working.editRevision,details:{...working.details,supplementaryFileIds:Array(6).fill(supplement)}},'PATCH');
 await req('/submissions/'+complete.id,200,author,{editRevision:working.editRevision,details:{...working.details,ethicsFileId:imageEthics,supplementaryFileIds:[supplement]}},'PATCH');
 working=(await req('/submissions/'+complete.id,200,author)).submission;
 await req('/submissions/'+complete.id,200,author,{editRevision:working.editRevision,keywords:['one','two','three','four','five','six','seven']},'PATCH');
 const keywordsError=await req('/submissions/'+complete.id+'/actions',400,author,{action:'submit',declaration:true,legalVersions});assert.equal(keywordsError.error.field,'keywords');checks++;
 working=(await req('/submissions/'+complete.id,200,author)).submission;
 await req('/submissions/'+complete.id,200,author,{editRevision:working.editRevision,keywords:['one','two','three','four','five','six']},'PATCH');
 await req('/submissions/'+complete.id+'/actions',200,author,{action:'submit',declaration:true,legalVersions});
 await req('/submissions/'+complete.id+'/actions',200,editor,{action:'claim'});
 const fullAssignments=[];for(const [reviewer,slot]of [[academic,'academic'],[psf,'psf']] as const){const assignment=(await req('/submissions/'+complete.id+'/reviewers',201,editor,{reviewerId:reviewer.id,slot})).assignment;fullAssignments.push({assignment,reviewer});await req('/reviews/'+assignment.id,200,reviewer,{action:'accept',declaration:true});}
 await req('/submissions/'+complete.id+'/actions',200,editor,{action:'send_to_review',screening:{inScope:true,formatting:true,references:true,wordCount:true}});
 for(const {assignment,reviewer} of fullAssignments){
  const reminderPath='/submissions/'+complete.id+'/reviewers/'+assignment.id+'/remind';
  await req(reminderPath,200,editor,{});
  await req(reminderPath,409,editor,{});
  assert.equal((await req('/reviews/'+assignment.id,200,reviewer)).review.status,'accepted');checks++;
 }
 for(const {assignment,reviewer}of fullAssignments){const response=await req('/reviews/'+assignment.id,200,reviewer);assert.ok(response.submission.files.some((file:any)=>file.id===fullManuscript));assert.ok(response.submission.files.some((file:any)=>file.id===supplement));assert.ok(!JSON.stringify(response.submission.files).includes(imageEthics));checks+=3;await req('/reviews/'+assignment.id,200,reviewer,{action:'submit',draftRevision:response.review.draftRevision,scores:score,recommendation:reviewer.id===academic.id?'minor_revisions':'accept',commentsToAuthor:'Please document how the evidence selection criteria influence the interpretation and discuss the limits of comparing observations from different contexts.',commentsToEditor:'PRIVATE EDITORIAL NOTE '+reviewer.id,declaration:true});}
 working=(await req('/submissions/'+complete.id,200,author)).submission;assert.equal(working.status,'revisions_requested');checks++;
 const responsePdf=await scanned('research_response',author);
 await req('/submissions/'+complete.id,200,author,{editRevision:working.editRevision,details:{...working.details,responseToReviewers:'',responseFileId:responsePdf}},'PATCH');
 const fileOnly=await req('/submissions/'+complete.id+'/actions',400,author,{action:'resubmit',declaration:true,legalVersions});assert.equal(fileOnly.error.field,'responseToReviewers');assert.ok(!fileOnly.error.message.includes('or upload'));checks+=2;
 working=(await req('/submissions/'+complete.id,200,author)).submission;
 await req('/submissions/'+complete.id,200,author,{editRevision:working.editRevision,details:{...working.details,responseToReviewers:'We clarified the evidence selection method and added an explicit discussion of limits and alternative interpretations.'}},'PATCH');
 await req('/submissions/'+complete.id+'/actions',200,author,{action:'resubmit',declaration:true,legalVersions});
 working=(await req('/submissions/'+complete.id,200,author)).submission;assert.equal(working.status,'in_review');assert.ok(working.currentVersion>1);checks+=2;
 const repeated=(await db.query('select id,reviewer_id,slot from review_assignments where submission_id=$1 and version=$2',[complete.id,working.currentVersion])).rows;assert.equal(repeated.length,2);assert.deepEqual(repeated.map((row:any)=>row.slot).sort(),['academic','psf']);checks+=2;
 for(const row of repeated){const reviewer=row.reviewer_id===academic.id?academic:psf;let view=await req('/reviews/'+row.id,200,reviewer);assert.ok(view.previousRound);assert.match(view.responseToReviewers,/clarified/);assert.ok(view.submission.files.some((file:any)=>file.id===responsePdf));assert.ok(!JSON.stringify(view.submission.files).includes(imageEthics));checks+=4;await req('/reviews/'+row.id,200,reviewer,{action:'accept',declaration:true});view=await req('/reviews/'+row.id,200,reviewer);await req('/reviews/'+row.id,200,reviewer,{action:'submit',draftRevision:view.review.draftRevision,scores:score,recommendation:'accept',commentsToAuthor:'The response addresses the evidence selection and limitations clearly.',declaration:true});}
 working=(await req('/submissions/'+complete.id,200,author)).submission;assert.equal(working.status,'awaiting_approval');checks++;
 await req('/submissions/'+complete.id+'/actions',403,editor,{action:'approve'});await req('/submissions/'+complete.id+'/actions',200,final,{action:'approve'});
 assert.equal((await req('/submissions/'+complete.id,200,author)).submission.status,'approved');checks++;
 // Pre-existing legacy drafts keep their eight-keyword/funding/anonymisation contract.
 const legacyInput=await resources.input(author,'Research paper',{title:marker+' retained legacy draft',keywords:['one','two','three','four','five','six','seven','eight'],details:{manuscriptFileId:manuscript,funding:''}});
 const retained=(await db.query("insert into submissions(code,author_id,type,title,abstract,area_topic,area_sub,status,keywords,details) values($1,$2,$3,$4,$5,$6,$7,'draft',$8,$9) returning id,review_model",[marker+'-retained',author.id,legacyInput.type,legacyInput.title,legacyInput.abstract,legacyInput.areaTopic,legacyInput.areaSub,legacyInput.keywords,legacyInput.details])).rows[0];submissions.push(retained.id);assert.equal(retained.review_model,'legacy_double_blind');checks++;
 await db.query('insert into submission_versions(submission_id,version,body,metadata) values($1,1,$2,$3)',[retained.id,legacyInput.body,{...legacyInput,reviewModel:'legacy_double_blind'}]);
 const fundingError=await req('/submissions/'+retained.id+'/actions',400,author,{action:'submit',declaration:true,legalVersions});assert.equal(fundingError.error.field,'funding');checks++;
 let legacyWorking=(await req('/submissions/'+retained.id,200,author)).submission;
 await req('/submissions/'+retained.id,200,author,{editRevision:legacyWorking.editRevision,details:{...legacyWorking.details,funding:'No funding',anonymised:false}},'PATCH');
 const anonymityError=await req('/submissions/'+retained.id+'/actions',400,author,{action:'submit',declaration:true,legalVersions});assert.match(anonymityError.error.message,/anonymised/);checks++;
 legacyWorking=(await req('/submissions/'+retained.id,200,author)).submission;
 await req('/submissions/'+retained.id,200,author,{editRevision:legacyWorking.editRevision,details:{...legacyWorking.details,anonymised:true}},'PATCH');
 await req('/submissions/'+retained.id+'/actions',200,author,{action:'submit',declaration:true,legalVersions});legacyWorking=(await req('/submissions/'+retained.id,200,author)).submission;assert.equal(legacyWorking.keywords.length,8);assert.equal(legacyWorking.reviewModel,'legacy_double_blind');assert.equal(legacyWorking.status,'submitted');checks+=3;
 // Legacy data is not converted, and no reviewer may obtain its author/coauthor identities.
 const old=(await db.query("insert into submissions(code,author_id,type,title,abstract,area_topic,area_sub,status,editor_id,details) values($1,$2,'Research paper',$3,$4,'defence','air','desk_review',$5,$6) returning id,review_model",[marker+'-legacy',author.id,'Anonymous legacy manuscript','Anonymous legacy abstract',editor.id,{anonymised:true,coauthors:[{name:'LEGACY PRIVATE COAUTHOR',email:'legacy-private@example.invalid',institution:'PRIVATE INSTITUTION'}]}])).rows[0];submissions.push(old.id);assert.equal(old.review_model,'legacy_double_blind');checks++;
 await db.query('insert into submission_versions(submission_id,version,body,metadata) values($1,1,$2,$3)',[old.id,'Anonymous manuscript body',{title:'Anonymous legacy manuscript',details:{coauthors:[{name:'LEGACY PRIVATE COAUTHOR',email:'legacy-private@example.invalid',institution:'PRIVATE INSTITUTION'}]}}]);
 const oldA=(await req(`/submissions/${old.id}/reviewers`,201,editor,{reviewerId:legacyReviewer.id})).assignment;
 for(const response of [await req('/reviews/'+oldA.id,200,legacyReviewer),(await req('/submissions/'+old.id,200,legacyReviewer)).submission]){
  assert.equal('submission' in response?response.submission.author:response.author,null);
  for(const sensitive of [author.name,author.email,'LEGACY PRIVATE COAUTHOR','legacy-private@example.invalid','PRIVATE INSTITUTION'])assert.ok(!JSON.stringify(response).includes(sensitive));checks++;
 }
 // Undo is real and guarded against expiry and a replacement already occupying the slot.
 const declineId=await draft(author,marker+' decline');await screening(declineId,editor);
 const declined=(await req(`/submissions/${declineId}/reviewers`,201,editor,{reviewerId:academic.id,slot:'academic'})).assignment;
 await req('/reviews/'+declined.id,200,academic,{action:'decline',reason:'unavailable',note:'Unable to complete this review during the test period.'});
 await req('/reviews/'+declined.id,200,academic,{action:'undo_decline'});
 await req('/reviews/'+declined.id,200,academic,{action:'decline',reason:'expertise',note:'A replacement academic reviewer should assess this manuscript.'});
 await req(`/submissions/${declineId}/reviewers`,201,editor,{reviewerId:replacement.id,slot:'academic'});
 await req('/reviews/'+declined.id,409,academic,{action:'undo_decline'});
 // Public fixture deliberately starts published; this section tests real projection invalidation, not publication workflow.
 const postId=randomUUID(),slug=marker+'-public',publication={kind:'research',version:1,type:'Research paper',authors:[{name:author.name,institution:'QA professional institution'}],takeaways:[],references:[],files:[],receivedAt:null,acceptedAt:null,reviewerCount:2};
 const doc={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Disposable research publication visibility fixture.'}]}]};
 await db.query("insert into posts(id,slug,source,status,title,summary,format,topic,subtopic,byline,doc,publication,live,published_at) values($1,$2,'studio','published',$3,$4,'Research paper','defence','air',$5,$6,$7,$8,now())",[postId,slug,marker+' PUBLIC RESEARCH','Disposable publication projection for module gating.',author.name,doc,publication,{publication,title:marker+' PUBLIC RESEARCH',summary:'Disposable publication projection for module gating.',format:'Research paper',topic:'defence',subtopic:'air',tags:[],byline:author.name,doc,featuredMediaId:null}]);posts.push(postId);
 await db.query("update submissions set status='published',published_post_id=$2 where id=$1",[id,postId]);
 await req('/articles/'+slug,200);assert.ok(JSON.stringify(await req('/search?q='+encodeURIComponent(marker),200)).includes(slug));checks++;
 await modules(false,admin);
 for(const purpose of ['research_manuscript','research_ethics','research_response','research_title_page','research_supplement'])await upload(purpose,author,404);await upload('review_annotation',academic,404);
 for(const [path,actor] of [['/research',undefined],['/reviews',academic],['/reviews/'+a.id,academic],['/submissions?family=research',author],['/submissions/'+id,author],['/submissions/'+id,academic],['/me/applications/research',author]] as const)await req(path,404,actor);
 await req('/submissions/'+id,200,admin);
 await req('/auth/signup/start',404,undefined,{track:'research',firstName:'Local',lastName:'Applicant',email:marker+'-new@example.invalid',password:'Testing'+randomBytes(20).toString('hex')+'8',expertise:['defence/air'],institution:'Local QA institution',designation:'Researcher',acceptTerms:true});
 await req('/articles/'+slug,404);assert.equal((await req('/articles/'+slug+'/availability',200)).state,'hidden');checks++;
 for(const path of ['/home','/browse?q='+marker,'/search?q='+marker,'/discovery','/navigation'])assert.ok(!JSON.stringify(await req(path,200)).includes(slug));checks++;
 assert.deepEqual((await req('/taxonomy',200)).researchCategories,[]);checks++;
 const portal=await req('/portal/overview',200,author);assert.ok(!JSON.stringify(portal).includes(id));checks++;
 const after=(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];assert.deepEqual(after,original);checks++;const afterCards=(await db.query("select count(*)::int n,md5(coalesce(string_agg(row_to_json(c)::text,'' order by id),'')) digest from id_cards c")).rows[0];assert.deepEqual(afterCards,originalCards);checks++;
 const receipt={observedAt:new Date().toISOString(),environment:'separate-loopback-QA',passed:true,checks,archiveRowsUnchanged:original.n,cardsFingerprintUnchanged:true,coverage:['real scanned DOCX manuscript plus PNG/JPEG ethics letters accepted; Office author metadata and image EXIF stripped from viewing copies','new-model funding blank accepted and six keywords accepted; seven keywords denied without rewriting legacy rules','full real-scanned new-model create-submit-screen-two-slots-revisions-resubmit-previous-round-independent-approval cycle','human-participant ethics required, wrong-purpose and six supplements denied','PDF-only response cannot satisfy new-model written revision requirement; optional response PDF reaches eligible reviewers without ethics identity data','real scanned PDF upload and stripped author metadata; protected manuscript/ethics/annotation read projections','all six research document purposes reject over10MB bytes','off-module author/reviewer uploads rejected before storage','typed reviewer grant removal immediately blocks metadata, content and rendered-page downloads','annotation remains private until the review is submitted','default-off research; real saved toggle and current queries','Super Admin-only role viewing/manage grant denial','new draft model and two typed slots; slot/role/conflict denial','fresh typed-role revocation','assigned reviewer sees professional author identity only','authors see slot labels without reviewer identity/confidential feedback','legacy manuscript identity remains hidden; actual legacy draft submission retains eight-keyword/funding/anonymisation rules','independent final approval preserved','guarded decline undo and replaced-slot denial','warmed public search/home/discovery/navigation immediately hide disabled research','signup and private contributor/reviewer routes close while administration remains','Original article rows and their fingerprint are unchanged'],limits:['Early privacy fixtures simulate pre-existing screened/published state; the additional full manuscript reaches approved through real scanned uploads and actual workflow APIs. No final public publication, native legal-agreement or provider acceptance is claimed.'],productionChanged:false,stagingChanged:false};
 await fs.writeFile(new URL('../docs/platform-november-2026/RESEARCH-API-VERIFICATION.json',import.meta.url),JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{
 for(const id of posts)await db.query('delete from posts where id=$1',[id]);
 for(const id of submissions)await db.query('delete from submissions where id=$1',[id]);
 for(const id of files){await db.query('delete from private_files where id=$1',[id]);assert.match(id,/^[0-9a-f-]{36}$/);await fs.rm(path.resolve(process.env.MEDIA_DIR!,'documents',id),{recursive:true,force:true});}
 await db.query('delete from email_outbox where "to" like $1',[marker+'%']);
 await resources.cleanup();for(const actor of actors)await db.query('delete from users where id=$1',[actor.id]);
 if(originalModules)await db.query("update platform_settings set value=$1,version=$2,updated_at=$3,updated_by=$4 where key='modules'",[originalModules.value,originalModules.version,originalModules.updated_at,originalModules.updated_by]);else await db.query("delete from platform_settings where key='modules'");
 await db.end();await resources.close();const {pool}=await import('../backend/src/db/client.ts');if(!pool.ended)await pool.end();
}
