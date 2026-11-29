import {isCurrentAuthoring} from '../../../shared/authoring-rules';
import {isResearchType,requireResearchEnabled} from "./research-module";
import {eq,and,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {requireUser} from './session';
import {lockRoleManagement} from './role-management';
import {canSubmitType} from './workflow';
import {digest,roleOperation} from './role-assignments';
import {appendAudit} from './audit';
import {conflict,forbidden,notFound} from './http';
import {snapshotMetadata} from './submission-document';
import {limit} from './rate-limit';
import {nextSubmissionReference} from './submission-reference';
export const DuplicateSubmission=z.object({requestId:z.uuid(),editRevision:z.number().int().positive()}).strict();
/** Copy only the author's source manuscript. Review decisions, consent, invitations and response files do not carry over. */
export async function duplicateSubmission(req:Request,id:string,input:z.infer<typeof DuplicateSubmission>){
 const initial=await requireUser(req,'submission.create');await limit('submission:duplicate:'+initial.id,20,86400);
 return db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,initial,'submission.create');
  const [source]=await tx.select().from(schema.submissions).where(eq(schema.submissions.id,id)).for('share');
  if(!source||source.authorId!==actor.id)throw notFound();
  if(isResearchType(source.type))await requireResearchEnabled(tx);
  if(!actor.emailVerified||!canSubmitType(actor,source.type))throw forbidden('Your contributor role does not allow this submission type.');
  if(['deleted','removed_ban'].includes(source.status))throw conflict('This submission cannot be duplicated.');
  const inputDigest=digest({id,...input}),replay=await roleOperation(tx,actor,input.requestId,inputDigest,'submission.duplicated');if(replay)return replay;
  if(source.editRevision!==input.editRevision)throw conflict('This submission changed. Reload it before making a copy.');
  const [v]=await tx.select().from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId,id),eq(schema.submissionVersions.version,source.currentVersion)));if(!v)throw notFound('The saved manuscript is unavailable.');
  const details={...source.details,original:false,agreement:false,coauthorConsent:false,notUnderReview:false,anonymised:false} as Record<string,unknown>;
  delete details.responseToReviewers;delete details.responseFileId;
  // Managed byline invitations belong to a particular submission and require new acceptance.
  if(isCurrentAuthoring(source.details)||!['Research paper','Policy brief','Emerging Scholars'].includes(source.type))delete details.coauthors;
  else if(Array.isArray(details.coauthors))details.coauthors=details.coauthors.map(a=>{const {userId:_u,requestId:_r,requestVersion:_v,...person}=a;return person;});
  const code=await nextSubmissionReference(tx,source.type);
  const [copy]=await tx.insert(schema.submissions).values({reviewModel:"academic_psf",authorId:actor.id,type:source.type,title:source.title.slice(0,213)+' (copy)',abstract:source.abstract,areaTopic:source.areaTopic,areaSub:source.areaSub,keywords:source.keywords,details,code}).returning();
  await tx.insert(schema.submissionVersions).values({submissionId:copy.id,version:1,body:v.body,doc:v.doc,metadata:snapshotMetadata(copy),coverNote:null});
  await tx.insert(schema.submissionEvents).values({submissionId:copy.id,actorId:actor.id,kind:'created'});
  const result={submission:{id:copy.id,code:copy.code,editRevision:copy.editRevision}};
  await appendAudit(req,{actorId:actor.id,actorEmail:actor.email,action:'submission.duplicated',targetType:'submission',targetId:input.requestId,after:{requestId:input.requestId,inputDigest,result,sourceId:id,sourceVersion:source.currentVersion}},tx);
  return result;
 });
}
