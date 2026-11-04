import {and,desc,eq,isNull,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {bad,conflict,forbidden,notFound} from './http';
import {requireUser,type AuthUser} from './session';
import {lockRoleManagement} from './role-management';
import {lockAccount} from './account-security';
import {targetUser} from './guard';
import {limit} from './rate-limit';
import {accountIsAvailable} from './account-state';
import {requireResearchEnabled} from './research-module';
import {appendAudit} from './audit';
import {notify,notifyStaff} from './notifications';
import {publicApplication} from './contributor-applications';
import {readUpload,storePrivateFileBytes,discardUncommittedDocument,presentFile,type PrivateFile} from './private-files';
import {contributorTracks,type ContributorTrack} from '../../../shared/contributor-tracks';
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Reader=Pick<typeof db,'select'>;
export const ApplicationInfoReply=z.object({version:z.number().int().positive(),requestId:z.uuid(),reply:z.string().trim().min(1,'Write your reply.').max(2000),fileId:z.uuid().nullable().optional()}).strict();
/** Staff identity stays in the audit/review system; the applicant receives only the thread. */
export async function applicationInformation(applicationId:string,reader:Reader=db){
 const r=schema.applicationInfoRequests,f=schema.privateFiles;
 const rows=await reader.select({id:r.id,message:r.message,allowAttachments:r.allowAttachments,askedAt:r.askedAt,reply:r.reply,repliedAt:r.repliedAt,replyFileId:r.replyFileId,hadAttachment:r.hadAttachment,closedAt:r.closedAt,fileDeletedAt:f.deletedAt,fileDeleteAfter:f.deleteAfter,fileId:f.id}).from(r).leftJoin(f,eq(f.id,r.replyFileId)).where(eq(r.applicationId,applicationId)).orderBy(desc(r.askedAt),desc(r.id)).limit(101);
 return {infoRequests:rows.slice(0,100).map(({fileDeletedAt,fileDeleteAfter,fileId,...row})=>({...row,replyFileId:fileId&&!fileDeletedAt&&(!fileDeleteAfter||fileDeleteAfter>new Date())?row.replyFileId:null,attachmentRemoved:row.hadAttachment&&(!fileId||!!fileDeletedAt||!!fileDeleteAfter&&fileDeleteAfter<=new Date())})),infoRequestsHasMore:rows.length>100};
}
export async function requestApplicationInformation(req:Request,id:string,version:number,message:string,allowAttachments=true){
 const actor=await requireUser(req,'applications.decide');
 await limit('application-info-ask:'+actor.id,30,3600);
 return db.transaction(async tx=>{
  const staff=await lockRoleManagement(tx,actor,'applications.decide');
  const [before]=await tx.select().from(schema.contributorApplications).where(eq(schema.contributorApplications.id,id)).for('update');
  if(!before)throw notFound();if(before.track==='research')await requireResearchEnabled(tx);if(before.version!==version||before.status!=='pending')throw conflict('This application changed or is no longer awaiting review. Reload it.');
  const {user}=await targetUser(staff,before.userId,false,tx);
  if(!accountIsAvailable(user)||user.deletedAt||!user.emailVerifiedAt)throw conflict('The applicant must have an active, verified account before requesting more information.');
  const parsed=z.string().trim().min(20).max(2000).parse(message),now=new Date();
  const [question]=await tx.insert(schema.applicationInfoRequests).values({applicationId:id,message:parsed,allowAttachments:z.boolean().parse(allowAttachments),askedBy:staff.id}).returning();
  const [item]=await tx.update(schema.contributorApplications).set({status:'info_requested',version:before.version+1,updatedAt:now}).where(eq(schema.contributorApplications.id,id)).returning();
  await appendAudit(req,{actorId:staff.id,actorEmail:staff.email,action:'application.info_requested',targetType:'application',targetId:id,after:{requestId:question.id,version:item.version,allowAttachments:question.allowAttachments}},tx);
  await notify(tx,{userId:user.id,kind:'application_info_requested',category:'account',template:{key:'application_info_requested',variables:{firstName:user.name.split(' ')[0],comment:parsed}},title:'More information needed for your PSF application',body:parsed+'\n\nReply through your application status page. Your application details remain read-only while this question is open.',href:'/portal/application?track='+item.track,dedupeKey:'application-info:'+question.id+':asked'});
  return {item:publicApplication(item),...await applicationInformation(id,tx)};
 });
}
/** Lock order matches the existing account/application workflow before touching a file. */
async function ownedOpenRequest(tx:Tx,actor:AuthUser,track:ContributorTrack,requestId:string,version?:number){
 const user=await lockRoleManagement(tx,actor,'account.self'),account=await lockAccount(tx,user);
 if(!account.emailVerifiedAt)throw forbidden('Verify your email before replying.','emailVerification');
 if(track==='research')await requireResearchEnabled(tx);
 const [application]=await tx.select().from(schema.contributorApplications).where(and(eq(schema.contributorApplications.userId,user.id),eq(schema.contributorApplications.track,track))).for('update');
 if(!application)throw notFound();
 if(version!==undefined&&application.version!==version)throw conflict('This application changed. Reload before replying.','version');
 if(application.kind==='role_upgrade'&&!contributorTracks(user.permissions).some(value=>value!==track))throw forbidden('Your previous contributor access is no longer active. Contact PSF before replying.','applicationAccess');
 if(application.status!=='info_requested')throw conflict('This application has no open information request. Reload its current status.');
 const [question]=await tx.select().from(schema.applicationInfoRequests).where(and(eq(schema.applicationInfoRequests.id,requestId),eq(schema.applicationInfoRequests.applicationId,application.id))).for('update');
 if(!question)throw notFound();if(question.repliedAt||question.closedAt)throw conflict('This question has already been answered or closed. Reload the application.');
 return {user,application,question};
}
export async function replyToApplicationInformation(req:Request,actor:AuthUser,track:ContributorTrack,input:z.infer<typeof ApplicationInfoReply>){
 return db.transaction(async tx=>{
  const {user,application,question}=await ownedOpenRequest(tx,actor,track,input.requestId,input.version);
  if(input.fileId&&!question.allowAttachments)throw bad('Attachments are not enabled for this information request. Reply with text.','fileId');
  if(input.fileId){
   const [file]=await tx.select().from(schema.privateFiles).where(eq(schema.privateFiles.id,input.fileId)).for('share');
   if(!file||file.uploadedBy!==user.id||file.purpose!=='application_response'||file.applicationInfoRequestId!==question.id||file.deletedAt||file.deleteAfter&&file.deleteAfter<=new Date())throw bad('Choose a file you uploaded for this question.','fileId');
   if(file.status==='rejected')throw bad(file.rejectionReason||'Replace or remove the rejected attachment.','fileId');
   if(file.status!=='ready')throw conflict('Wait for the attachment to finish its security check, or remove it before replying.','fileId');
  }
  const now=new Date();
  await tx.update(schema.applicationInfoRequests).set({reply:input.reply,repliedAt:now,replyFileId:input.fileId||null,hadAttachment:!!input.fileId}).where(eq(schema.applicationInfoRequests.id,question.id));
  const [item]=await tx.update(schema.contributorApplications).set({status:'pending',version:application.version+1,updatedAt:now}).where(eq(schema.contributorApplications.id,application.id)).returning();
  await appendAudit(req,{actorId:user.id,actorEmail:user.email,action:'application.info_replied',targetType:'application',targetId:item.id,after:{requestId:question.id,version:item.version,attachment:!!input.fileId}},tx);
  await notify(tx,{userId:user.id,kind:'application_info_received',category:'account',template:{key:'application_info_received',variables:{firstName:user.name.split(' ')[0]}},title:'Your application response was received',body:'Thank you. Our team will continue reviewing your application and email you when a decision is made.',href:'/portal/application?track='+track,dedupeKey:'application-info:'+question.id+':received'});
  await notifyStaff(tx,'applications.decide',{kind:'application_info_replied',category:'editorial',title:'An applicant replied to an information request',body:'Open the application review to read the reply and its private supporting attachment, if supplied.',href:'/admin/applications/'+item.id,dedupeKey:'application-info:'+question.id+':staff'});
  return {item:publicApplication(item),...await applicationInformation(item.id,tx)};
 });
}
export async function uploadApplicationInformationFile(req:Request,actor:AuthUser,track:ContributorTrack,requestId:string){
 const initial=await db.transaction(tx=>ownedOpenRequest(tx,actor,track,requestId));
 if(!initial.question.allowAttachments)throw forbidden('Attachments are not enabled for this information request. Reply with text.','file');
 let name:string;try{name=decodeURIComponent(req.headers.get('x-file-name')||'');}catch{throw bad('Invalid filename.');}
 name=name.replace(/[\x00-\x1f\x7f/\\]/g,'_').slice(0,200);if(!name)throw bad('Choose a file.','file');
 const bytes=await readUpload(req,5*1024*1024);let written:PrivateFile|undefined;
 try{return await db.transaction(async tx=>{
  const {user,application,question}=await ownedOpenRequest(tx,actor,track,requestId);
  if(!question.allowAttachments)throw forbidden('Attachments are not enabled for this information request. Reply with text.','file');
  written=await storePrivateFileBytes(bytes,user,'application_response',name,{executor:tx,applicationInfoRequestId:question.id});
  await appendAudit(req,{actorId:user.id,actorEmail:user.email,action:'application.info_attachment_uploaded',targetType:'application',targetId:application.id,after:{requestId:question.id,fileId:written.id,bytes:written.bytes}},tx);
  return {file:presentFile(written,true)};
 });}catch(error){if(written)await discardUncommittedDocument(written.id).catch(()=>console.warn('[application replies] rollback upload cleanup failed'));throw error;}
}
/** A later decision cannot extend an already established attachment deadline. */
export async function closeApplicationInformation(tx:Tx,applicationId:string,now:Date,retentionDays:number){
 await tx.update(schema.applicationInfoRequests).set({closedAt:now}).where(and(eq(schema.applicationInfoRequests.applicationId,applicationId),isNull(schema.applicationInfoRequests.repliedAt),isNull(schema.applicationInfoRequests.closedAt)));
 const deadline=new Date(now.getTime()+retentionDays*86400000);
 await tx.update(schema.privateFiles).set({deleteAfter:sql`least(coalesce(${schema.privateFiles.deleteAfter},${deadline}),${deadline})`}).where(and(eq(schema.privateFiles.purpose,'application_response'),sql`exists(select 1 from application_info_requests r where r.id=${schema.privateFiles.applicationInfoRequestId} and r.application_id=${applicationId}::uuid)`));
}
