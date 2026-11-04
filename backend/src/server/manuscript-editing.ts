import {validateArticleLabel} from "@/server/content-labels";
import {and,eq,inArray} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {reportSummaryText} from "./report-summary";
import {SubmissionDetails,validateAuthoringFields,parseDocument,snapshotMetadata,validateClassification,validateSectionCategory,validateSubmissionMedia} from './submission-document';
import {pinImageDocument,versionsAt} from './media';
import {canEditManuscript} from './manuscript-access';
import {contentFamily} from './submission-access';
import {lockRoleManagement} from './role-management';
import {viewSubmission} from './workflow';
import {notify} from './notifications';
import {audit} from './audit';
import {bad,conflict,forbidden,notFound} from './http';
import type {AuthUser} from './session';
import type {RichNode} from '@/lib/richtext';
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
const DetailPatch=SubmissionDetails.pick({summaryDoc:true,standfirst:true,takeaways:true,references:true,locationIds:true,heroImageId:true,heroImageVersion:true,heroAlt:true,heroCaption:true,heroCredit:true,shareImageId:true,shareImageVersion:true,cardImageId:true,coverImageId:true,cardImageVersion:true,coverImageVersion:true,cardAlt:true,coverAlt:true,coverCaption:true,coverCredit:true,seoTitle:true,seoDescription:true,slug:true,reportCategory:true,eventDate:true,eventCity:true,venue:true,partners:true}).strict();
const fields={type:z.string().trim().min(2).max(40).optional(),title:z.string().trim().min(1).max(220).optional(),abstract:z.string().trim().max(5000).optional(),areaTopic:z.string().max(80).optional(),areaSub:z.string().max(80).nullable().optional(),keywords:z.array(z.string().trim().min(1).max(40)).max(10).optional(),doc:z.unknown().optional(),details:DetailPatch.optional()};
const FieldPatch=z.object(fields).strict();
const basis={editRevision:z.number().int().positive(),reason:z.string().trim().min(10).max(1000)};
export const ManuscriptEdit=z.discriminatedUnion('action',[z.object({action:z.literal('save'),...basis,...fields}).strict(),z.object({action:z.literal('restore'),...basis,version:z.number().int().positive()}).strict()]);
async function current(tx:Tx,u:AuthUser,id:string,version?:number){
 const [s]=await tx.select().from(schema.submissions).where(eq(schema.submissions.id,id)).for(version===undefined?'share':'update');if(!s)throw notFound();
 if(!canEditManuscript(u,s))throw forbidden('This manuscript cannot be edited by this account in its current state.');
 if(version!==undefined&&s.editRevision!==version)throw conflict('This manuscript changed. Your entered text remains here; reload the current version before saving.');
 const [v]=await tx.select().from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId,id),eq(schema.submissionVersions.version,s.currentVersion)));if(!v)throw notFound('The saved manuscript is unavailable.');return {s,v};
}
export async function manuscriptEditingView(actor:AuthUser,id:string){return db.transaction(async tx=>{const u=await lockRoleManagement(tx,actor,'account.self'),{s}=await current(tx,u,id);return {submission:await viewSubmission(u,s),canManageMedia:u.permissions.has('media.manage')};});}
export async function editManuscriptInTransaction(tx:Tx,req:Request,actor:AuthUser,id:string,input:z.infer<typeof ManuscriptEdit>){
 const u=await lockRoleManagement(tx,actor,'account.self'),{s,v}=await current(tx,u,id,input.editRevision);
 let changes:z.infer<typeof FieldPatch>;
 if(input.action==='restore'){
  const [old]=await tx.select().from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId,id),eq(schema.submissionVersions.version,input.version)));if(!old?.metadata)throw notFound('That version is unavailable.');
  const metadata=old.metadata,details={...(metadata.details as Record<string,unknown>||{})},pins=await versionsAt([details.cardImageId,details.coverImageId,details.heroImageId,details.shareImageId].filter((id):id is string=>typeof id==='string'),old.frozenAt||old.createdAt,tx);for(const kind of ['card','cover','hero','share']){const id=details[kind+'ImageId'];if(typeof id==='string'&&!details[kind+'ImageVersion'])details[kind+'ImageVersion']=pins.get(id);}
  changes=FieldPatch.parse({...Object.fromEntries(Object.entries(metadata).filter(([key])=>Object.keys(fields).includes(key)&&key!=='details')),doc:old.doc?await pinImageDocument(old.doc,old.frozenAt||old.createdAt,tx):{type:'doc',content:old.body.split(/\n\s*\n/).map(text=>({type:'paragraph',content:text?[{type:'text',text}]:[]}))},details:Object.fromEntries(Object.entries(details).filter(([key])=>key in DetailPatch.shape))});
 }else{const {action,editRevision,reason,...draft}=input;changes=draft;}
 const {doc,details,...meta}=changes,type=meta.type||s.type;
 if(contentFamily(type)!==contentFamily(s.type))throw bad('The content family cannot change in the editor.','type');
 const rich=doc===undefined?null:parseDocument(doc),merged={...s.details,...details};
 if(details?.summaryDoc)meta.abstract=reportSummaryText(type,meta.abstract??s.abstract,details);
 else if(meta.abstract!==undefined&&meta.abstract!==s.abstract)merged.summaryDoc=null;
 await validateArticleLabel(type,tx,s.type);validateAuthoringFields(type,merged);
 await validateClassification(meta.areaTopic??s.areaTopic,meta.areaSub===undefined?s.areaSub:meta.areaSub,tx);await validateSectionCategory(type,merged,tx);
 if(details?.locationIds?.length){const rows=await tx.select({id:schema.locations.id}).from(schema.locations).where(and(inArray(schema.locations.id,details.locationIds),eq(schema.locations.active,true)));if(rows.length!==new Set(details.locationIds).size)throw bad('Choose locations from the standard location list.','locationIds');merged.locationIds=[...new Set(details.locationIds)];}
 await validateSubmissionMedia(s.authorId,rich?.doc??v.doc as RichNode|null,merged,tx,{doc:v.doc as RichNode|null,details:s.details,type:s.type},type);
 const next={...s,...meta,details:merged,currentVersion:s.currentVersion+1,editRevision:s.editRevision+1},now=new Date();
 await tx.update(schema.submissionVersions).set({frozenAt:v.frozenAt||now}).where(eq(schema.submissionVersions.id,v.id));
 await tx.insert(schema.submissionVersions).values({submissionId:id,version:next.currentVersion,body:rich?.body??v.body,doc:rich?.doc??v.doc,coverNote:v.coverNote,metadata:snapshotMetadata(next),frozenAt:now,editedBy:u.id,editReason:input.reason});
 const needsReview=['in_review','editor_decision','awaiting_approval','approved'].includes(s.status),status=needsReview?'desk_review':s.status;
 await tx.update(schema.submissions).set({...meta,details:merged,currentVersion:next.currentVersion,editRevision:next.editRevision,status,reviewedVersion:null,editorId:u.id,updatedAt:now}).where(eq(schema.submissions.id,id));
 await tx.insert(schema.submissionEvents).values({submissionId:id,actorId:u.id,kind:input.action==='restore'?'editor_version_restored':'editor_version_saved',note:`Version ${next.currentVersion}: ${input.reason}${needsReview?' Previous approval no longer applies; this version requires editorial review.':''}`,visibleToAuthor:true});
 await audit(req,u,'submission.editor_version_saved',{type:'submission',id},{version:s.currentVersion,status:s.status},{version:next.currentVersion,status,reason:input.reason,restoredFrom:input.action==='restore'?input.version:undefined},tx);
 await notify(tx,{userId:s.authorId,category:'submissions',kind:'submission_update',title:`${s.code}: editorial changes saved`,body:`An editor saved version ${next.currentVersion}. ${input.reason}`,href:`/portal/${contentFamily(s.type)}/${id}`,dedupeKey:`editor-version:${id}:${next.currentVersion}`});
 return {ok:true,editRevision:next.editRevision,version:next.currentVersion,status};
}
export async function editManuscript(req:Request,actor:AuthUser,id:string,input:z.infer<typeof ManuscriptEdit>){return db.transaction(tx=>editManuscriptInTransaction(tx,req,actor,id,input));}
