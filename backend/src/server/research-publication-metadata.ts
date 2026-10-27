import {isDeepStrictEqual} from "node:util";
import {and,eq,ne,sql} from "drizzle-orm";
import {z} from "zod";
import {db,schema} from "@/db/client";
import {audit} from "./audit";
import {bad,conflict,forbidden,notFound} from "./http";
import {lockRoleManagement} from "./role-management";
import {researchSettings} from "./research-settings";
import {isCoauthor,PEER_REVIEWED} from "./submission-access";
import {addRevision,snapshotOf} from "./publication-snapshots";
import {publicationPdfRecord} from "./publisher-pdf";
import {bustLive} from "@/lib/live";
import {revalidateSite} from "./revalidate";
import type {AuthUser} from "./session";
import type {PublicationRecord} from "@psf/contracts";
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
const field=(max:number)=>z.string().trim().max(max).refine(v=>!/[\x00-\x1f]/.test(v),"Use a single line.");
export const ResearchPublicationMetadata=z.object({
 doi:field(200).refine(v=>!v||/^10\.\d{4,9}\/[^\s<>]+$/i.test(v),"Enter the registered DOI, starting with 10., or leave it empty.").optional(),
 volume:field(30).optional(),issue:field(30).optional(),
 pages:field(30).refine(v=>!v||/^\d{1,6}(?:-\d{1,6})?$/.test(v)&&(!v.includes('-')||Number(v.split('-')[1])>=Number(v.split('-')[0])),"Use a page or ascending page range, such as 12-28.").optional(),
 licence:z.object({label:field(120).min(2),url:z.string().url().max(500).refine(v=>v.startsWith('https://'),"Use an HTTPS licence URL.")}).strict().nullable().optional(),
}).strict();
export const MetadataChange=z.object({revision:z.number().int().positive(),metadata:ResearchPublicationMetadata,reason:z.string().trim().min(20).max(1000)}).strict();
export async function researchPublicationFields(tx:Pick<typeof db,'select'>,raw:Record<string,unknown>={}){
 const metadata=ResearchPublicationMetadata.parse(raw),{settings}=await researchSettings(tx);
 const licence=metadata.licence===undefined?(settings.licenceLabel&&settings.licenceUrl?{label:settings.licenceLabel,url:settings.licenceUrl}:null):metadata.licence;
 return {publisher:settings.publisher,...settings.issn?{issn:settings.issn}:{},...metadata.doi?{doi:metadata.doi}:{},...metadata.volume?{volume:metadata.volume}:{},...metadata.issue?{issue:metadata.issue}:{},...metadata.pages?{pages:metadata.pages}:{},...licence?{licence}:{}};
}
async function uniqueDoi(tx:Tx,doi:string|undefined,submissionId:string|undefined,postId:string|undefined){
 if(!doi)return;
 await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${'psf-doi:'+doi.toLowerCase()},0))`);
 const [other]=await tx.select({id:schema.submissions.id}).from(schema.submissions).where(and(sql`lower(${schema.submissions.publicationMetadata}->>'doi')=${doi.toLowerCase()}`,submissionId?ne(schema.submissions.id,submissionId):undefined)).limit(1);
 const [post]=await tx.select({id:schema.posts.id}).from(schema.posts).where(and(sql`lower(coalesce(${schema.posts.live}->'publication'->>'doi',${schema.posts.publication}->>'doi'))=${doi.toLowerCase()}`,postId?ne(schema.posts.id,postId):undefined)).limit(1);
 if(other||post)throw conflict('That DOI is already assigned to another publication.','doi');
}
async function target(tx:Tx,u:AuthUser,id:string,kind:'submission'|'publication',write=false){
 if(u.permissions.has('research.review')||!u.permissions.has('research.view_all'))throw forbidden();
 const query=tx.select().from(schema.submissions).where(kind==='submission'?eq(schema.submissions.id,id):eq(schema.submissions.publishedPostId,id));
 const [s]=await (write?query.for('update'):query);
 const [post]=kind==='publication'?await (write?tx.select().from(schema.posts).where(eq(schema.posts.id,id)).for('update'):tx.select().from(schema.posts).where(eq(schema.posts.id,id))):[];
 if(!s||!PEER_REVIEWED.has(s.type)||kind==='publication'&&(!post||post.publication?.kind!=='research'))throw notFound('Research publication not found.');
 const [version]=await tx.select().from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId,s.id),eq(schema.submissionVersions.version,s.currentVersion)));
 if(s.authorId===u.id||isCoauthor(s.details,u.email,u.id)||isCoauthor(version?.metadata?.details as Record<string,unknown>,u.email,u.id))throw forbidden('Another editor must manage a paper you authored.');
 if(['removed_ban','deleted'].includes(s.status)||post&&['removed_ban','deleted'].includes(post.status))throw notFound();
 const canEdit=!post?.retraction&&u.permissions.has('research.final_decide')&&s.editorId!==u.id&&(kind==='submission'?['awaiting_approval','approved'].includes(s.status)&&!s.publishedPostId:!!post?.publication);
 if(write&&!canEdit)throw forbidden('A separate final editor can edit publication details when this manuscript is ready for final approval.');
 return {s,post,version,canEdit};
}
export async function publicationMetadataView(u:AuthUser,id:string,kind:'submission'|'publication'){
 return db.transaction(async tx=>{const {s,post,canEdit}=await target(tx,u,id,kind),record=post?.live?.publication||post?.publication;
 const metadata=record?{doi:record.doi||'',volume:record.volume||'',issue:record.issue||'',pages:record.pages||'',licence:record.licence||null}:s.publicationMetadata;
 const fields=record||await researchPublicationFields(tx,metadata);
 return {revision:post?.version||s.editRevision,canEdit,metadata:{doi:'',volume:'',issue:'',pages:'',licence:fields.licence||null,...metadata},publisher:fields.publisher||'',issn:fields.issn||'',canPreview:u.permissions.has('research.see_identities')&&(u.permissions.has('research.final_decide')||u.permissions.has('research.publish'))&&['awaiting_approval','approved','published'].includes(s.status)};
 });
}
export async function savePublicationMetadata(req:Request,actor:AuthUser,id:string,kind:'submission'|'publication',input:z.infer<typeof MetadataChange>){
 await db.transaction(async tx=>{
  const u=await lockRoleManagement(tx,actor,'research.final_decide'),{s,post,canEdit}=await target(tx,u,id,kind,true);
  if((post?.version||s.editRevision)!==input.revision)throw conflict('The publication changed. Reload before saving.');
  await uniqueDoi(tx,input.metadata.doi,s.id,post?.id||s.publishedPostId||undefined);
  if(post){
   if(post.status==='scheduled')throw conflict('Cancel the schedule before changing publication metadata.');
   if(post.live&&JSON.stringify(post.publication)!==JSON.stringify(post.live.publication))throw conflict('Resolve the unpublished publication changes before editing identifiers.');
   const prior=post.live?.publication||post.publication!;
   const {doi,volume,issue,pages,licence,...retained}=prior;
   const {publisher,issn,...changed}=await researchPublicationFields(tx,input.metadata);
   let publication:PublicationRecord={...retained,...changed};
   const changedPublicContent=!isDeepStrictEqual(prior,publication);
   if(!changedPublicContent)return;
   if(post.publishedAt)publication=(await publicationPdfRecord(tx,publication,post.live?.title||post.title,post.publishedAt,(process.env.SITE_URL||"https://www.forumstrategic.com").replace(/\/$/,"")+"/research/"+post.slug)).record;
   const [saved]=await tx.update(schema.posts).set({publication,live:post.live?{...post.live,publication}:null,version:post.version+1,publicUpdatedAt:post.publishedAt?new Date():post.publicUpdatedAt,updatedAt:new Date()}).where(eq(schema.posts.id,post.id)).returning();
   await addRevision(saved,'manual',u.id,tx);
   await audit(req,u,'research.publication_metadata_changed',{type:'post',id:post.id},prior,{...publication,reason:input.reason},tx);
  }else await audit(req,u,'research.publication_metadata_changed',{type:'submission',id:s.id},s.publicationMetadata,{...input.metadata,reason:input.reason},tx);
  await tx.update(schema.submissions).set({publicationMetadata:input.metadata,editRevision:s.editRevision+1,updatedAt:new Date()}).where(eq(schema.submissions.id,s.id));
 });
 if(kind==='publication'){bustLive();await revalidateSite();}
 return publicationMetadataView(actor,id,kind);
}
export {target as researchPublicationTarget};
