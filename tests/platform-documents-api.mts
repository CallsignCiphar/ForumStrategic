import assert from "node:assert/strict";
import {EditorialFixture,cleanupTestNotifications} from "./editorial-fixture.mts";
import { randomUUID,randomBytes,createHash } from "node:crypto";
import { createRequire } from "node:module";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
process.env.MEDIA_DIR ??= fileURLToPath(new URL("../media/",import.meta.url));
const require=createRequire(new URL("../backend/package.json",import.meta.url)),{Pool}=require("pg"),{PDFDocument,PDFName,PDFString}=require("pdf-lib"),{zipSync,strToU8}=require("fflate"),sharp=require("sharp");
const destination=new URL(process.env.DATABASE_URL!);
assert.equal(destination.hostname,"127.0.0.1");assert.equal(destination.port,"5433");assert.equal(destination.pathname,"/psf_platform_v1");
const db=new Pool({connectionString:process.env.DATABASE_URL}),users:string[]=[],roles:string[]=[],files:string[]=[],subs:string[]=[],posts:string[]=[];
const marker="documents-test-"+Date.now();let checks=0,servicePool:any;
const resources=new EditorialFixture(db,marker);
const sha=(s:string)=>createHash("sha256").update(s).digest("hex");
async function request(p:string,status:number,token="",method="GET",data?:unknown){const r=await fetch("http://localhost:4000/v1"+p,{method,headers:{Origin:"http://www.localhost:3001",...token?{Authorization:"Bearer "+token}:{},...data?{"Content-Type":"application/json"}:{}},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(20000)});const v=await r.json();assert.equal(r.status,status,`${method} ${p}: ${v.error?.message||r.status}`);checks++;return v;}
async function fixture(permissions:string[]){const id=randomUUID(),roleId=randomUUID(),email=marker+"-"+users.length+"@example.invalid",token=randomBytes(32).toString("base64url");users.push(id);roles.push(roleId);await db.query("insert into users(id,email,password_hash,name,email_verified_at,mfa_enabled) values($1,$2,'!',$3,now(),true)",[id,email,"Private Document Author "+users.length]);await db.query("insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)",[roleId,marker+"-"+users.length,permissions]);await db.query("insert into platform_role_grants(user_id,role_id) values($1,$2)",[id,roleId]);await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,sha(token)]);return {id,email,token};}
async function upload(purpose:string,name:string,bytes:Uint8Array,token:string,status=201){const r=await fetch("http://localhost:4000/v1/me/files",{method:"POST",headers:{Origin:"http://www.localhost:3001",Authorization:"Bearer "+token,"X-Upload-Purpose":purpose,"X-File-Name":encodeURIComponent(name),"Content-Type":"application/octet-stream"},body:new Uint8Array(bytes),signal:AbortSignal.timeout(20000)});const v=await r.json();assert.equal(r.status,status,v.error?.message||"Upload status");checks++;if(v.file)files.push(v.file.id);return v.file;}
async function preview(id:string,status:number,token='',suffix=''){const response=await fetch('http://localhost:4000/v1/files/'+id+'/preview'+suffix,{headers:token?{Authorization:'Bearer '+token}:{},signal:AbortSignal.timeout(30000)});assert.equal(response.status,status);checks++;if(status===200){assert.equal(response.headers.get('content-type'),'image/png');assert.equal(response.headers.get('cache-control'),'private, no-store');assert.match(response.headers.get('x-robots-tag')||'',/noindex/);const image=await sharp(Buffer.from(await response.arrayBuffer())).metadata();assert.equal(image.format,'png');assert.ok(Math.max(image.width,image.height)<=1800);checks+=5;}else await response.body?.cancel();}
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];const before=await digest();
try{
 const {prepareDocument}=await import("../backend/src/server/document-format.ts");
 const nested=await PDFDocument.create(),nestedPage=nested.addPage();
 nestedPage.node.set(PDFName.of("Annots"),nested.context.obj([{Type:"Annot",Subtype:"Link",Rect:[0,0,100,20],A:{S:"JavaScript",JS:PDFString.of("app.alert('unsafe')")}}]));
 const awaitBytes=await nested.save();
 await assert.rejects(()=>prepareDocument(Buffer.from(awaitBytes),"pdf","research_manuscript","Owner"));
 const privatePdf=await PDFDocument.create(),privatePage=privatePdf.addPage();
 privatePage.node.set(PDFName.of("Annots"),privatePdf.context.obj([{Type:"Annot",Subtype:"Text",Rect:[0,0,100,20],T:PDFString.of("Secret author"),NM:PDFString.of("Secret annotation")} ]));
 const scrubbed=await prepareDocument(Buffer.from(await privatePdf.save()),"pdf","research_manuscript","Owner");
 const inspected=await PDFDocument.load(scrubbed.bytes),pdfAnnotation=inspected.getPages()[0].node.Annots().get(0);
 assert.equal(pdfAnnotation.get(PDFName.of("T")),undefined);assert.equal(pdfAnnotation.get(PDFName.of("NM")),undefined);checks+=3;
 const office=(rels:string)=>Buffer.from(zipSync({"[Content_Types].xml":strToU8('<Types/>'),"word/document.xml":strToU8('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"/>'),"word/_rels/document.xml.rels":strToU8(rels)}));
 const safeRel='<Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://example.org" TargetMode="External"/>';
 await prepareDocument(office('<Relationships>'+safeRel+'</Relationships>'),"docx","research_supplement","Owner");checks++;
 for(const dangerous of ['<Relationship Id="r2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="https://example.org/pixel" TargetMode="External"/>','<Relationship Id="r2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="https://example.org/pixel" TargetMode="&#69;xternal"/>']){
  await assert.rejects(()=>prepareDocument(office('<Relationships>'+safeRel+dangerous+'</Relationships>'),"docx","research_supplement","Owner"));checks++;
 }
 const author=await fixture(["research.submit","reports.submit"]),other=await fixture(["research.submit"]),staff=await fixture(["research.view_all","research.see_identities","research.screen","research.assign"]),blindStaff=await fixture(["research.view_all","research.screen"]),reviewer=await fixture(["research.review"]),coauthor=await fixture(["research.review"]);
 const pdf=await PDFDocument.create();pdf.addPage([595,842]).drawText("Anonymous methods and evidence",{x:50,y:750});pdf.setAuthor("Private Document Author 1");pdf.setTitle("Private identity metadata");const bytes=await pdf.save();
 await upload("research_manuscript","manuscript.pdf",bytes,other.token,201);const unrelated=files[0];
 await upload("report","fake.pdf",Buffer.from("Not a PDF"),author.token,400);
 await upload("report","report.csv",Buffer.from("a,b\n1,2"),author.token,400);
 await upload("report","report.pdf",bytes,reviewer.token,403);
 const over=Buffer.alloc(20*1024*1024+1);over.write("%PDF-1.7");await upload("research_manuscript","large.pdf",over,author.token,413);
 const manuscript=await upload("research_manuscript","Private Document Author manuscript.pdf",bytes,author.token);
 const title=await upload("research_title_page","Confidential author title page.pdf",bytes,author.token);
 const supplement=await upload("research_supplement","Private author data.csv",Buffer.from("method,value\na,1\nb,2\n"),author.token);
 const response=await upload("research_response","Private response author.pdf",bytes,author.token);
 const nextVersion=await upload("research_manuscript","Later version.pdf",bytes,author.token);
 const eicar=Buffer.from('X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*');
 const rejected=await upload("research_supplement","scan-test.csv",eicar,author.token);
 await db.query("update private_files set next_scan_at=now()+interval '1 hour' where id=any($1::uuid[])",[files]);
 await request("/files/"+manuscript.id,401);
 await request("/files/"+manuscript.id,404,other.token);
 await request("/files/"+manuscript.id+"/content",409,author.token);await preview(manuscript.id,401);await preview(manuscript.id,404,other.token);await preview(manuscript.id,409,author.token);
 const guessed=await fetch("http://localhost:4000/media/uploads/documents/"+manuscript.id+"/source.pdf");assert.equal(guessed.status,404);checks++;
 // The scanner runs against its real local ClamAV service, with no test bypass.
 await db.query("update private_files set next_scan_at=now()-interval '1 second' where id=any($1::uuid[])",[files]);
 const service=await import("../backend/src/server/private-files.ts");servicePool=(await import("../backend/src/db/client.ts")).pool;
 await service.processPrivateFiles(20);
 const ready=(await request("/files/"+manuscript.id,200,author.token)).file;assert.equal(ready.status,"ready");assert.equal(ready.pageCount,1);assert.equal(ready.authorMetadataWarning,true);checks+=3;
 await preview(manuscript.id,200,author.token);for(const suffix of ['?page=0','?page=2','?page=1&other=1'])await preview(manuscript.id,400,author.token,suffix);
 const infected=(await request("/files/"+rejected.id,200,author.token)).file;assert.equal(infected.status,"rejected");checks++;
 await request("/files/"+rejected.id+"/content",409,author.token);
 const clean=await fetch("http://localhost:4000/v1/files/"+manuscript.id+"/content",{headers:{Authorization:"Bearer "+author.token}});assert.equal(clean.status,200);assert.equal(clean.headers.get("cache-control"),"private, no-store");const copy=await PDFDocument.load(await clean.arrayBuffer());assert.equal(copy.getAuthor(),undefined);assert.equal(copy.getTitle(),undefined);checks+=4;
 const base=await resources.input(author,"Research paper",{title:"Private document access acceptance check",body:"Anonymous methods and evidence. ".repeat(60),coverNote:"PRIVATE COVER LETTER",details:{manuscriptFileId:manuscript.id,titlePageFileId:title.id,supplementaryFileIds:[supplement.id],responseFileId:response.id,coauthors:[{name:"PRIVATE COAUTHOR",email:coauthor.email,institution:"PRIVATE INSTITUTION"}]}});
 await request("/submissions",400,author.token,"POST",{...base,details:{manuscriptFileId:unrelated}});
 await request("/submissions",400,author.token,"POST",{...base,details:{manuscriptFileId:title.id}});
 const paper=(await request("/submissions",201,author.token,"POST",base)).submission;subs.push(paper.id);
 await request("/submissions/"+paper.id+"/actions",200,author.token,"POST",{action:"submit",declaration:true});
 await request("/submissions/"+paper.id+"/reviewers",400,staff.token,"POST",{reviewerId:coauthor.id});
 const a=(await request("/submissions/"+paper.id+"/reviewers",201,staff.token,"POST",{reviewerId:reviewer.id})).assignment;
 const blinded=(await request("/submissions/"+paper.id,200,blindStaff.token)).submission;for(const text of [author.email,coauthor.email,"PRIVATE COAUTHOR","PRIVATE INSTITUTION","PRIVATE COVER LETTER",title.id]){assert.ok(!JSON.stringify(blinded).includes(text),"Identity must not leak through historical snapshots");checks++;}
 await preview(title.id,200,staff.token);await preview(title.id,404,reviewer.token);await preview(nextVersion.id,404,reviewer.token);await preview(rejected.id,404,author.token);
 await request("/files/"+title.id,200,staff.token);await request("/files/"+title.id,404,blindStaff.token);await request("/files/"+title.id,404,reviewer.token);
 const review=(await request("/reviews/"+a.id,200,reviewer.token));assert.equal(review.submission.files.length,3);assert.ok(!JSON.stringify(review).includes("Private Document Author"));assert.ok(!JSON.stringify(review).includes("Private author data.csv"));assert.ok(!JSON.stringify(review).includes(title.id));checks+=4;
 await preview(manuscript.id,200,reviewer.token);await preview(supplement.id,404,reviewer.token);await request("/files/"+manuscript.id,200,reviewer.token);await request("/files/"+supplement.id,200,reviewer.token);await request("/files/"+response.id,200,reviewer.token);await request("/files/"+response.id,404,other.token);await request("/files/"+nextVersion.id,404,reviewer.token);await request("/files/"+manuscript.id,404,coauthor.token);
 await db.query("update review_assignments set status='cancelled' where id=$1",[a.id]);await preview(manuscript.id,404,reviewer.token);await request("/files/"+manuscript.id,404,reviewer.token);
 await db.query("update review_assignments set status='invited',created_at=now()-interval '6 days' where id=$1",[a.id]);await preview(manuscript.id,404,reviewer.token);await request("/reviews/"+a.id,404,reviewer.token);await request("/files/"+manuscript.id,404,reviewer.token);await request("/submissions/"+paper.id,404,reviewer.token);
 await db.query("update review_assignments set status='accepted',created_at=now() where id=$1",[a.id]);await db.query("update submissions set status='in_review' where id=$1",[paper.id]);
 // Revoke current review access while a page read is blocked; the second check must deny bytes.
 const hold=await db.connect();await hold.query('begin');await hold.query('lock table private_files in access exclusive mode');
 try{const pending=fetch('http://localhost:4000/v1/files/'+manuscript.id+'/preview',{headers:{Authorization:'Bearer '+reviewer.token}});let waiting=false;for(let attempt=0;attempt<80;attempt++){waiting=!!(await db.query("select 1 from pg_locks where relation='private_files'::regclass and not granted")).rowCount;if(waiting)break;await new Promise(resolve=>setTimeout(resolve,50));}assert.ok(waiting);checks++;await db.query('delete from platform_role_grants where user_id=$1',[reviewer.id]);await hold.query('commit');assert.equal((await pending).status,404);checks++;}finally{await hold.query('rollback');hold.release();}
 const reviewerRole=roles[users.indexOf(reviewer.id)];await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[reviewer.id,reviewerRole]);
 const annotation=await upload("review_annotation","Reviewer secret name.pdf",bytes,reviewer.token);await service.processPrivateFiles(20);
 await request("/reviews/"+a.id,400,reviewer.token,"POST",{action:"save",draftRevision:1,annotatedFileId:manuscript.id});
 const scores={originality:4,methodology:4,evidence:4,clarity:4,relevance:4};
 await request("/reviews/"+a.id,200,reviewer.token,"POST",{action:"save",draftRevision:1,annotatedFileId:annotation.id,recommendation:"accept",scores});await request("/files/"+annotation.id,404,author.token);
 await request("/reviews/"+a.id,200,reviewer.token,"POST",{action:"submit",draftRevision:2,annotatedFileId:annotation.id,recommendation:"accept",scores,declaration:true});
 await preview(annotation.id,200,author.token);
 const annotationForAuthor=(await request("/files/"+annotation.id,200,author.token)).file;assert.equal(annotationForAuthor.name,"Annotated review.pdf");checks++;
 const secondReviewer=await fixture(["research.review"]),publisher=await fixture(["research.view_all","research.final_decide","research.publish"]);
 const second=(await request("/submissions/"+paper.id+"/reviewers",201,staff.token,"POST",{reviewerId:secondReviewer.id})).assignment;
 await request("/reviews/"+second.id,200,secondReviewer.token,"POST",{action:"accept",declaration:true});
 await request("/reviews/"+second.id,200,secondReviewer.token,"POST",{action:"submit",draftRevision:1,recommendation:"accept",scores,declaration:true});
 assert.equal((await request("/submissions/"+paper.id,200,staff.token)).submission.status,"awaiting_approval");checks++;
 await request("/submissions/"+paper.id+"/actions",409,staff.token,"POST",{action:"recommend"});
 await request("/submissions/"+paper.id+"/actions",200,publisher.token,"POST",{action:"approve"});
 const publicDocument=(id:string)=>fetch("http://localhost:4000/media/documents/"+id);
 assert.equal((await publicDocument(manuscript.id)).status,404);checks++;
 await request("/submissions/"+paper.id+"/actions",200,publisher.token,"POST",{action:"publish"});
 const post=(await db.query("select p.* from posts p join submissions s on s.published_post_id=p.id where s.id=$1",[paper.id])).rows[0];posts.push(post.id);
 assert.equal(post.publication.kind,"research");assert.equal(post.publication.reviewerCount,2);assert.ok(!JSON.stringify(post.publication).includes(coauthor.email));assert.ok(!JSON.stringify(post.publication).includes(title.id));assert.ok(!JSON.stringify(post.publication).includes(annotation.id));checks+=5;
 assert.equal((await publicDocument(manuscript.id)).status,200);assert.equal((await publicDocument(supplement.id)).status,200);assert.equal((await publicDocument(title.id)).status,404);assert.equal((await publicDocument(annotation.id)).status,404);assert.equal((await publicDocument(response.id)).status,404);checks+=5;
 // Private manuscript edits must not change the public library search index.
 await db.query("update submissions set title='Unpublished private title',abstract='Unpublished private summary',keywords=array['neverpublickeyword'] where id=$1",[paper.id]);
 const library=await request('/research?slug='+post.slug,200);assert.equal(library.items[0].title,post.title);assert.equal(library.items[0].abstract,post.publication.abstract);checks+=2;
 const privateSearch=await request('/research?q=neverpublickeyword',200);assert.ok(!privateSearch.items.some((item:{slug:string})=>item.slug===post.slug));checks++;
 const originalSearch=await request('/research?q='+encodeURIComponent(post.title),200);assert.ok(originalSearch.items.some((item:{slug:string})=>item.slug===post.slug));checks++;
 await db.query("update posts set status='draft' where id=$1",[post.id]);assert.equal((await publicDocument(manuscript.id)).status,404);checks++;
 // Restoring a live snapshot cannot expose newer working-copy files.
 await db.query("update posts set status='published',live=jsonb_set(live,'{publication}',publication),publication=jsonb_set(publication,'{files}',jsonb_build_array(jsonb_build_object('id',$2::text))) where id=$1",[post.id,nextVersion.id]);
 assert.equal((await publicDocument(manuscript.id)).status,200);assert.equal((await publicDocument(nextVersion.id)).status,404);checks+=2;
 const exported=await request("/me/export",200,author.token);assert.ok(exported.documents.some((d:{id:string})=>d.id===manuscript.id));assert.ok(!JSON.stringify(exported.documents).includes("sourceKey"));checks+=2;
 const oldPort=process.env.CLAMD_PORT;process.env.CLAMD_PORT="1";
 const {scanDocument,ScanUnavailable}=await import("../backend/src/server/file-scanner.ts");await assert.rejects(()=>scanDocument(Buffer.from("test")),ScanUnavailable);checks++;process.env.CLAMD_PORT=oldPort;
 await db.query("update private_files set created_at=now()-interval '8 days' where id=any($1::uuid[])",[[manuscript.id,unrelated]]);
 await service.purgeUnusedPrivateFiles();await request("/files/"+unrelated,404,other.token);await request("/files/"+manuscript.id,200,author.token);
 assert.deepEqual(await digest(),before);checks++;
 const previewReceipt={checkedAt:new Date().toISOString(),passed:true,checks,scope:'isolated psf_platform_v1 production API',coverage:['first-party real PNG raster previews with bounded page/dimensions/no-store','current user and frozen assignment authorization','title-page and unrelated-version denial','cancelled/expired and revoked-review denial','source scan readiness and rejected/unsupported file handling','author access to submitted anonymous review annotations','existing document processing/publication/export/cleanup regressions'],archiveRowsUnchanged:before.n,archiveChecksumUnchanged:true,productionChanged:false};await fs.writeFile('../docs/platform-v1/private-document-preview-verification.json',JSON.stringify(previewReceipt,null,2)+'\n');
 console.log(JSON.stringify({at:new Date().toISOString(),passed:checks,scanner:"real local ClamAV; clean and EICAR paths",archiveRows:before.n,archiveChecksumUnchanged:true,scope:"isolated psf_platform_v1",productionChanged:false},null,2));
}finally{
 await cleanupTestNotifications(db,subs);
 for(const id of subs)await db.query("delete from submissions where id=$1",[id]);
 for(const id of posts)await db.query("delete from posts where id=$1",[id]);
 for(const id of files){await db.query("delete from private_files where id=$1",[id]);await fs.rm(path.join(path.resolve(process.env.MEDIA_DIR||"../media"),"documents",id),{recursive:true,force:true});}
 for(const id of users){await db.query("delete from sessions where user_id=$1",[id]);await db.query("delete from platform_role_grants where user_id=$1",[id]);await db.query("delete from users where id=$1",[id]);}
 for(const id of roles)await db.query("delete from platform_roles where id=$1",[id]);
 await db.query('delete from email_outbox where "to" like $1',[marker+"%"]);await resources.cleanup();await db.end();if(servicePool)await servicePool.end();await resources.close();
}
