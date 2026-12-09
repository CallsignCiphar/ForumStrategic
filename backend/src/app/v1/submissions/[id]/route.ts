import {isResearchType,requireResearchEnabled} from '@/server/research-module';
import {validateArticleLabel} from "@/server/content-labels";
import {isCurrentAuthoring,AUTHORING_MODEL} from '../../../../../../shared/authoring-rules';
import {validateAuthoringFields} from "@/server/submission-document";
import {checkManagedCoauthors} from "@/server/coauthors";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db,schema } from "@/db/client";
import { audit } from "@/server/audit";
import { body,conflict,forbidden,ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { lockRoleManagement } from "@/server/role-management";
import {reportSummaryText} from "@/server/report-summary";
import { SubmissionDetails,parseDocument,snapshotMetadata,validateClassification,validateSectionCategory,validateSubmissionMedia } from "@/server/submission-document";
import { accessFor,canSubmitType,loadSubmission,SUBMISSION_TYPES,viewSubmission } from "@/server/workflow";
type P={id:string};
export const GET=api<P>(async(req,{params})=>{
 const u=await requireUser(req),id=z.uuid().parse(params.id),asStaff=new URL(req.url).searchParams.get("view")==="staff",submission=await viewSubmission(u,await loadSubmission(id),asStaff);
 const fresh=await requireUser(req),current=await loadSubmission(id);
 if([...u.permissions].some(permission=>!fresh.permissions.has(permission))||await accessFor(fresh,current,asStaff)!==submission.access)throw forbidden('Your access changed. Reload this workspace before continuing.');
 return ok({submission});
});
const Patch=z.object({
 editRevision:z.number().int().positive(),saveKind:z.enum(["auto","manual"]).default("manual"),
 type:z.string().trim().min(2).max(40).optional(),title:z.string().trim().min(1).max(220).optional(),
 abstract:z.string().trim().max(5000).optional(),areaTopic:z.string().trim().max(80).optional(),areaSub:z.string().trim().max(80).nullable().optional(),
 keywords:z.array(z.string().trim().min(1).max(40)).max(10).optional(),body:z.string().max(120000).optional(),doc:z.unknown().optional(),
 coverNote:z.string().trim().max(5000).optional(),details:SubmissionDetails.optional(),
});
/** A row lock and client revision prevent stale tabs or a racing transition from overwriting work. */
export const PATCH=api<P>(async(req,{params})=>{
 const actor=await requireUser(req,"submission.own"),id=z.uuid().parse(params.id),d=await body(req,Patch);
 const result=await db.transaction(async tx=>{
  const u=await lockRoleManagement(tx,actor,"submission.own");
  const [s]=await tx.select().from(schema.submissions).where(eq(schema.submissions.id,id)).for("update");
  if(!s||s.authorId!==u.id)throw forbidden();
  if(!["draft","revisions_requested","returned_formatting","minor_edits"].includes(s.status))throw conflict("This submission is locked while it is being reviewed.");
  if(s.editRevision!==d.editRevision)throw conflict("This draft changed in another tab. Your changes are preserved on this device; reload the latest version before saving.");
  if(s.status!=="draft"&&d.type&&d.type!==s.type)throw conflict("The submission type cannot change during revision. Start a new draft for a different type.");
  if(!canSubmitType(u,d.type??s.type))throw forbidden("Your contributor role does not allow this submission type.");
  if(isResearchType(d.type??s.type))await requireResearchEnabled(tx);
  await validateArticleLabel(d.type??s.type,tx,s.type);
  checkManagedCoauthors(d.type??s.type,d.details??s.details,s.details);validateAuthoringFields(d.type??s.type,d.details??s.details,isCurrentAuthoring(s.details));
  await validateClassification(d.areaTopic??s.areaTopic,d.areaSub===undefined?s.areaSub:d.areaSub,tx);await validateSectionCategory(d.type??s.type,d.details??s.details,tx);
  const [latest]=await tx.select().from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId,id),eq(schema.submissionVersions.version,s.currentVersion)));
  const [asked]=await tx.select({at:schema.submissionEvents.createdAt}).from(schema.submissionEvents).where(and(eq(schema.submissionEvents.submissionId,id),eq(schema.submissionEvents.kind,"revisions_requested"))).orderBy(desc(schema.submissionEvents.createdAt)).limit(1);
  const frozen=!!latest?.frozenAt||s.status==="revisions_requested"&&!!asked&&latest.createdAt<=asked.at;
  const {editRevision:_,saveKind,body:text,doc,coverNote,...meta}=d;
  if(d.details?.summaryDoc)meta.abstract=reportSummaryText(d.type??s.type,d.abstract??s.abstract,d.details);
  else if(d.abstract!==undefined&&d.abstract!==s.abstract&&s.details.summaryDoc)meta.details={...(d.details??s.details),summaryDoc:null};
  const rich=doc!==undefined?parseDocument(doc):null;
  await validateSubmissionMedia(u.id,rich?.doc??latest?.doc as import("@/lib/richtext").RichNode|null,d.details??s.details,tx,{doc:latest?.doc as import("@/lib/richtext").RichNode|null,details:s.details,type:s.type},d.type??s.type);
  if(meta.details){if(isCurrentAuthoring(s.details))meta.details={...meta.details,authoringModel:AUTHORING_MODEL};else delete meta.details.authoringModel;}
  const next={...s,...meta,editRevision:s.editRevision+1,currentVersion:s.currentVersion+(frozen?1:0)};
  const values={body:rich?.body??text??latest?.body??"",doc:rich?.doc??(text!==undefined?null:latest?.doc),coverNote:coverNote??latest?.coverNote,metadata:snapshotMetadata(next),frozenAt:saveKind==="manual"?new Date():null};
  if(frozen||!latest)await tx.insert(schema.submissionVersions).values({submissionId:id,version:next.currentVersion,...values});
  else await tx.update(schema.submissionVersions).set(values).where(eq(schema.submissionVersions.id,latest.id));
  await tx.update(schema.submissions).set({...meta,currentVersion:next.currentVersion,editRevision:next.editRevision,updatedAt:new Date()}).where(eq(schema.submissions.id,id));
  if(saveKind==="manual")await audit(req,u,"submission.version_saved",{type:"submission",id},undefined,{version:next.currentVersion},tx);
  return {ok:true,version:next.currentVersion,editRevision:next.editRevision,savedAt:new Date().toISOString()};
 });
 return ok(result);
});
export const DELETE=api<P>(async(req,{params})=>{
 const actor=await requireUser(req,"submission.own"),id=z.uuid().parse(params.id),input=await body(req,z.object({editRevision:z.number().int().positive()}));
 await db.transaction(async tx=>{const u=await lockRoleManagement(tx,actor,"submission.own");const [s]=await tx.select().from(schema.submissions).where(eq(schema.submissions.id,id)).for("update");
  if(!s||s.authorId!==u.id)throw forbidden();if(s.status!=="draft"||s.publishedPostId)throw conflict("Only unpublished drafts can be deleted here.");
  if(s.editRevision!==input.editRevision)throw conflict("This draft changed. Reload it before deleting.");
  await audit(req,u,"submission.draft_deleted",{type:"submission",id}, {code:s.code},undefined,tx);
  await tx.update(schema.submissions).set({status:"deleted",deletedAt:new Date(),deletedBy:u.id,deletedFromStatus:s.status,editRevision:s.editRevision+1,updatedAt:new Date()}).where(eq(schema.submissions.id,id));
  await tx.insert(schema.submissionEvents).values({submissionId:id,actorId:u.id,kind:"draft_deleted",note:"Draft moved to Deleted. An authorised editor can restore it."});
 });return ok({ok:true});
});
