import {availabilityStatus} from '../../../shared/publication-availability';
import {availabilityControls} from './publication-availability';
import {postFamily} from './publication-family';
import {numberedReport} from './report-numbers';
import {deletionControls} from './content-deletion';
import {readCountSql} from "./readership";
import {publicationPdfRecord} from "./publisher-pdf";
import {notify} from "./notifications";
import { endFeaturedForPost } from "./featured-removal";
import { finalizeScheduledSubmission } from "./publication-finalization";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Block, PublicationRecord } from "@psf/contracts";
import { db, schema } from "@/db/client";
import type { LiveSnapshot } from "@/db/schema";
import { archiveArticles } from "@/lib/content";
import { bustLive } from "@/lib/live";
import { docMediaRefs, docToBlocks, type RichNode } from "@/lib/richtext";
import { sanitizeBlocks } from "@/lib/sanitize";
import { audit } from "./audit";
import { publishProblems } from "./cms";
import { addRevision, hasUnpublishedChanges, snapshotOf, type Post } from "./publication-snapshots";
import { type ContentFamily, requireContentAccess } from "./content-management";
import { bad, conflict, forbidden, HttpError, notFound } from "./http";
import { mediaLookup } from "./media";
import type { Permission } from "./permissions";
import { assertPostPublishable, indexPostAuthors, isDeskOwner, isSuperAdmin, publicAuthorView } from "./publication-authors";
import { revalidateSite } from "./revalidate";
import { lockRoleManagement } from "./role-management";
import type { AuthUser } from "./session";
import { contentFamily, isCoauthor } from "./submission-access";

type Submission = typeof schema.submissions.$inferSelect;
export const PublicationAction = z.object({
  action: z.enum(["publish", "unpublish", "schedule", "cancel_schedule", "correct", "retract"]),
  version: z.number().int().positive(),
  note: z.string().trim().max(2000).default(""),
  at: z.iso.datetime({offset:true}).optional(),
  confirmation:z.literal("RETRACT").optional(),
  kind: z.enum(["correction", "clarification", "update"]).optional(),
});
type Input = z.infer<typeof PublicationAction>;
export type ManagedAction = {action:Input["action"];label:string;description:string};

export function publicationFamily(post: Post, submission?: Submission): ContentFamily {
  return postFamily(post,submission?.type);
}
export const publicationStatus = (p: Post) => !p.active&&p.status==="published"?availabilityStatus(p):p.retraction&&p.status==="published"?"retracted":p.status === "archived" || p.status === "draft" && p.publishedAt ? "unpublished" : p.status;
async function linkedSubmission(executor: Pick<typeof db, "select">, id: string) {
  const [s] = await executor.select().from(schema.submissions).where(eq(schema.submissions.publishedPostId,id)).orderBy(desc(schema.submissions.updatedAt)).limit(1);
  return s;
}
function eligibleActor(u:AuthUser,p:Post,s:Submission|undefined,authors:{userId:string|null;removedAt:Date|null}[]) {
  if (isDeskOwner(u,p,s,publicationFamily(p,s))) return true;
  return p.authorId !== u.id && p.createdBy !== u.id && s?.authorId !== u.id && !isCoauthor(s?.details,u.email,u.id) && !authors.some(a=>a.userId===u.id)
    && !(publicationFamily(p,s)==="research" && s?.editorId===u.id);
}
function actionPermission(family:ContentFamily,action:Input["action"]):Permission {
  return action === "correct" ? (family === "research" ? "research.final_decide" : `${family}.edit_any`) : `${family}.publish`;
}
export function publicationActions(u:AuthUser,p:Post,s:Submission|undefined,authors:{userId:string|null;removedAt:Date|null}[]):ManagedAction[] {
  const family=publicationFamily(p,s);
  if (!p.active || ["removed_ban","deleted","under_review"].includes(p.status) || !eligibleActor(u,p,s,authors)) return [];
  const actions:ManagedAction[]=[];
  const permitted=(action:Input["action"])=>u.permissions.has(actionPermission(family,action));
  if (p.status === "published") {
    if(p.retraction)return permitted("correct")?[{action:"correct",label:"Add correction",description:"Append a clarification to this retracted record. Its retraction notice and PDF watermark remain permanent."}]:[];
    if(family==="research"&&isSuperAdmin(u)&&permitted("retract"))actions.push({action:"retract",label:"Issue retraction",description:"Keep this paper at its original URL with a permanent public retraction notice and a RETRACTED watermark on every PDF page. This action cannot be undone."});
    if (permitted("unpublish")) actions.push({action:"unpublish",label:"Unpublish",description:"Remove this publication from the website. Visitors will see a publication-unavailable notice. The original publication date and editorial record are retained."});
    if (permitted("correct")) actions.push({action:"correct",label:"Add correction",description:"Append a dated note visible to readers. Published notes are part of the editorial record and cannot be edited or removed."});
  }
  // Initial contributor approval stays in the submission workflow. This screen manages work already approved there.
  const approved=family!=="research" || !!s && ["published","approved"].includes(s.status);
  if (approved && permitted("publish") && ["archived","draft","scheduled"].includes(p.status) && p.publishedAt) {
    actions.push({action:"publish",label:"Republish",description:"Make the approved publication available again at the same URL and original publication date."});
    if(p.status!=="scheduled") actions.push({action:"schedule",label:"Schedule republication",description:"Choose when this approved publication becomes available again. The original publication date will be preserved."});
  }
  if(p.status==="scheduled"&&!p.publishedAt&&s?.status==="approved"&&permitted("publish"))actions.push({action:"publish",label:"Publish now",description:"Publish the approved manuscript now, ahead of its scheduled time."});
  if (p.status==="scheduled" && permitted("cancel_schedule")) actions.push({action:"cancel_schedule",label:"Cancel schedule",description:p.publishedAt?"Cancel the scheduled republication. The content remains private.":"Cancel this schedule and return the manuscript to editorial review. A new approval is required before publication."});
  return actions;
}
async function renderedBlocks(p:Post,view:LiveSnapshot):Promise<Block[]> {
  let blocks:Block[];
  if(view.doc) blocks=docToBlocks(view.doc as RichNode,await mediaLookup(docMediaRefs(view.doc as RichNode),{privateUrls:true}),view.publication?.references);
  else if(p.source==="archive") blocks=archiveArticles().find(a=>a.slug===p.slug)?.blocks||[];
  else blocks=[...(p.bodyHtml||"").matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map(m=>({type:"paragraph" as const,html:m[1],text:m[1].replace(/<[^>]+>/g,"")}));
  return sanitizeBlocks(blocks);
}
function visiblePublication(publication:PublicationRecord|null|undefined,identities:boolean) {
  if(!publication)return null;
  if(identities)return publication;
  // Keep only manuscript metadata for staff who do not have identity access.
  return {kind:publication.kind,version:publication.version,type:publication.type,abstract:publication.abstract,authors:[],takeaways:publication.takeaways,references:publication.references,
    files:publication.files.filter(f=>["research_manuscript","research_supplement"].includes(f.purpose)),receivedAt:publication.receivedAt,acceptedAt:publication.acceptedAt,reviewerCount:publication.reviewerCount};
}

export async function managedPublication(u:AuthUser,id:string) {
  const [p]=await db.select().from(schema.posts).where(eq(schema.posts.id,id));
  if(!p || p.purgedAt || p.status==="removed_ban"&&!isSuperAdmin(u))throw notFound("Publication not found.");
  const s=await linkedSubmission(db,id),family=publicationFamily(p,s);
  requireContentAccess(u,family);
  const identities=family!=="research"||u.permissions.has("research.see_identities");
  const authors=await db.select().from(schema.postAuthors).where(eq(schema.postAuthors.postId,id));
  const view=publicAuthorView(p.live||snapshotOf(p),authors);
  const [blocks,revisions]=await Promise.all([renderedBlocks(p,view),db.select({id:schema.postRevisions.id,version:schema.postRevisions.version,reason:schema.postRevisions.reason,title:schema.postRevisions.title,createdAt:schema.postRevisions.createdAt}).from(schema.postRevisions).where(eq(schema.postRevisions.postId,id)).orderBy(desc(schema.postRevisions.createdAt)).limit(100)]);
  const [measurement]=await db.select({reads:readCountSql(sql`${schema.posts.id}`)}).from(schema.posts).where(eq(schema.posts.id,p.id));
  return {availability:availabilityControls(u,p,{submission:s,authors,family}),canEdit:!p.reactivationRequestedAt&&family!=="research"&&eligibleActor(u,p,s,authors)&&u.permissions.has(`${family}.edit_any`)&&!["deleted","removed_ban","under_review"].includes(p.status)&&!p.retraction,reads:Number(measurement?.reads||0),id:p.id,family,slug:p.slug,title:view.title,summary:view.summary,type:s?.type||view.publication?.type||view.format,status:publicationStatus(p),version:p.version,
    topic:view.topic,subtopic:view.subtopic,tags:view.tags,byline:identities?view.byline:null,publication:visiblePublication(view.publication,identities),blocks,
    retraction:p.retraction,submittedAt:s?.submittedAt||null,publishedAt:p.publishedAt,scheduledAt:p.scheduledAt,updatedAt:p.updatedAt,corrections:p.corrections,
    submission:s?{id:s.id,code:s.code}:null,unpublishedChanges:hasUnpublishedChanges(p),revisions,
    deletion:deletionControls(u,p,s||null,authors.map(a=>a.userId)),actions:publicationActions(u,p,s,authors),identitiesRestricted:!identities};
}

export async function managePublicationInTransaction(tx:Parameters<Parameters<typeof db.transaction>[0]>[0],req:Request,u:AuthUser,id:string,input:Input) {
  // Resolve the family before the shared role lock, then check it again under that lock.
  const [initial]=await tx.select().from(schema.posts).where(eq(schema.posts.id,id));
  if(!initial || initial.status==="removed_ban"&&!isSuperAdmin(u))throw notFound("Publication not found.");
  const family=publicationFamily(initial,await linkedSubmission(tx,id)),permission=actionPermission(family,input.action);
  requireContentAccess(u,family);
    const actor=await lockRoleManagement(tx,u,permission);
    const [p]=await tx.select().from(schema.posts).where(eq(schema.posts.id,id)).for("update");
    if(!p)throw notFound();
    const s=await linkedSubmission(tx,id);
    if(publicationFamily(p,s)!==family)throw conflict("The content type changed. Reload the publication.");
    requireContentAccess(actor,family);
    if(input.action==="retract"&&!isSuperAdmin(actor))throw forbidden("Only a Super Admin can issue a retraction.");
    if(p.retraction&&input.action!=="correct")throw conflict("A retracted paper retains its public notice and cannot be republished or withdrawn here.");
    if(p.status==="removed_ban")throw conflict("Permanently removed items are read-only.");
    if(p.version!==input.version)throw conflict("This publication changed since you opened it. Reload it before applying this action.");
    const authors=await indexPostAuthors(tx,p,undefined,false);
    if(!eligibleActor(actor,p,s,authors))throw forbidden("A separate editor must manage this publication.");
    if(!publicationActions(actor,p,s,authors).some(a=>a.action===input.action))throw conflict("This action is not available for the current publication state.");
    const now=new Date();
    let changes:Partial<typeof schema.posts.$inferInsert>={version:p.version+1,updatedAt:now,updatedBy:actor.id};
    let correction:typeof p.corrections[number]|undefined;
    if(input.action==="retract"){
      if(input.confirmation!=="RETRACT")throw bad("Type RETRACT to confirm this permanent public notice.","confirmation");
      if(input.note.length<50)throw bad("Explain the public retraction in at least 50 characters.","note");
      if(input.note.length>1500)throw bad("Keep the public notice within 1,500 characters.","note");
      if(family!=="research"||!p.publishedAt||p.publishedAt>now)throw conflict("Only a published research paper can be retracted.");
      const retraction={at:now.toISOString(),text:input.note},snapshot=p.live||snapshotOf(p);
      if(!snapshot.publication||snapshot.publication.kind!=="research")throw conflict("The approved research publication record is unavailable.");
      const edition=await publicationPdfRecord(tx,snapshot.publication,snapshot.title,p.publishedAt,(process.env.SITE_URL||"https://www.forumstrategic.com").replace(/\/$/,"")+"/research/"+p.slug,false,retraction);
      changes={...changes,publicUpdatedAt:now,retraction,live:{...snapshot,publication:edition.record},publication:p.publication?{...p.publication,files:edition.record.files}:edition.record,scheduledAt:null,statusChangedAt:now,statusChangedBy:actor.id};
    }else if(input.action==="correct") {
      if(input.note.length<5 || input.note.length>1500)throw bad("Describe the correction in 5 to 1,500 characters.","note");
      correction={at:now.toISOString(),kind:input.kind||"correction",text:input.note};
      changes.corrections=[...p.corrections,correction];changes.publicUpdatedAt=now;
    } else {
      changes={...changes,statusChangedAt:now,statusChangedBy:actor.id};
      if(input.action==="unpublish" || input.action==="cancel_schedule") {
        if(input.note.length<5)throw bad("Give a reason of at least 5 characters.","note");
        changes={...changes,status:p.publishedAt?"archived":"draft",scheduledAt:null,moderationNote:input.note};
        if(input.action==="cancel_schedule"&&!p.publishedAt&&s){
          if(s.status!=="approved")throw conflict("The scheduled manuscript changed. Reload its record.");
          await tx.update(schema.submissions).set({status:"desk_review",editRevision:s.editRevision+1,updatedAt:now}).where(eq(schema.submissions.id,s.id));
          const [author]=await tx.select({email:schema.users.email,name:schema.users.name}).from(schema.users).where(eq(schema.users.id,s.authorId));
        }
      } else {
        // Republication uses the already approved snapshot, never an unreviewed working copy.
        let snapshot=p.live||snapshotOf(p);
        if(input.action==="publish"&&!p.publishedAt)await finalizeScheduledSubmission(tx,p,snapshot,now,actor,req);
        if(input.action==='publish'&&snapshot.publication?.kind==='report')snapshot={...snapshot,publication:await numberedReport(tx,p.id,snapshot.publication,p.publishedAt??now)??null};
        const problems=await publishProblems({...p,...snapshot},tx);
        if(problems.length)throw new HttpError(422,"not_ready",problems.join(" "));
        await assertPostPublishable(tx,{...p,live:snapshot});
        if(input.action==="schedule") {
          if(!input.at || new Date(input.at).getTime()<Date.now()+60_000)throw bad("Choose a time at least one minute from now.","at");
          changes={...changes,status:"scheduled",scheduledAt:new Date(input.at),live:snapshot};
        } else {
          changes={...changes,status:"published",scheduledAt:null,live:snapshot,publishedAt:p.publishedAt??now,...snapshot.publication?.kind==='report'&&!p.publication?.reportNumber?{publication:{...p.publication!,reportNumber:snapshot.publication.reportNumber}}:{}};
        }
      }
    }
    if(["unpublish","cancel_schedule","retract"].includes(input.action))await endFeaturedForPost(tx,id);
    const [saved]=await tx.update(schema.posts).set(changes).where(eq(schema.posts.id,id)).returning();
    if(input.action==="publish")await addRevision({...saved,...(saved.live||snapshotOf(saved))},"publish",actor.id,tx);
    if(s&&!(input.action==="publish"&&!p.publishedAt))await tx.insert(schema.submissionEvents).values({submissionId:s.id,actorId:actor.id,kind:input.action==="retract"?"retracted":input.action==="correct"?"correction_added":input.action==="unpublish"?"unpublished":input.action==="publish"?"republished":input.action==="schedule"?"scheduled":"schedule_cancelled",note:correction?.text||input.note||null,visibleToAuthor:true});
    const coauthorLinks=s?await tx.select({id:schema.coauthorInvitations.id,userId:schema.coauthorInvitations.userId}).from(schema.coauthorInvitations).where(and(eq(schema.coauthorInvitations.submissionId,s.id),eq(schema.coauthorInvitations.status,"accepted"))):[];
    if(!(input.action==="publish"&&!p.publishedAt))for(const userId of [...new Set([s?.authorId,p.authorId,...authors.filter(a=>!a.removedAt).map(a=>a.userId)].filter((id):id is string=>!!id))])await notify(tx,{userId,kind:"publication_update",category:"submissions",title:`${s?.code||"Publication"}: ${input.action==="correct"?"Correction added":input.action.replaceAll("_"," ")}`,body:input.note||"The editorial team updated the publication status.",href:s?.authorId===userId?`/portal/${family}/${s.id}`:coauthorLinks.some(c=>c.userId===userId)?`/portal/coauthors/${coauthorLinks.find(c=>c.userId===userId)!.id}`:"/portal/notifications",dedupeKey:`publication:${p.id}:${saved.version}:${input.action}`});
    await audit(req,actor,`publication.${input.action}`,{type:"post",id:p.id},{status:p.status,version:p.version},{status:saved.status,version:saved.version,note:input.note,scheduledAt:saved.scheduledAt,correction,retraction:saved.retraction},tx);
    return saved;
}
export async function managePublication(req:Request,u:AuthUser,id:string,input:Input) {
 const after=await db.transaction(tx=>managePublicationInTransaction(tx,req,u,id,input));
 bustLive();await revalidateSite(["articles","home","topics","research","atlas",`article:${after.slug}`]);
 return {id:after.id,status:publicationStatus(after),version:after.version};
}
