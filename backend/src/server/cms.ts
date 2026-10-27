import {numberedReport} from './report-numbers';
import {assertPublicationAccess} from "./publication-access";
import {sameSnapshot} from "./publication-snapshots";
import { finalizeScheduledSubmission } from "./publication-finalization";
import { addRevision, snapshotOf, publicChangeTime, type Post } from "./publication-snapshots";
export { addRevision, snapshotOf, hasUnpublishedChanges, type Post } from "./publication-snapshots";
import { assertPostPublishable } from "./publication-authors";
import { lockRoleManagement } from "./role-management";
import { and, desc, eq, lte, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { findArticle, slugify } from "@/lib/content";
import { bustLive } from "@/lib/live";
import { documentReferences, missingFootnotes, validateDoc, docWordCount, type RichNode } from "@/lib/richtext";
import {validateCmsMedia,publicEditorImage,validatePublicationArtwork} from "./editor-media";
import { activeTopics } from "./taxonomy";
import { audit,appendAudit } from "./audit";
import { conflict, HttpError, notFound } from "./http";
import { revalidateSite } from "./revalidate";
import type { AuthUser } from "./session";

export const FORMATS = ["News", "Analysis", "Explainer", "Report", "Opinion", "Profile", "Interview", "Investigation", "Book Review", "News Analysis"] as const;
/** Snapshot at most this often while autosaving; publish and restore always snapshot. */
const AUTOSAVE_REVISION_MS = 10 * 60_000;

export async function loadPost(id: string): Promise<Post> {
  const [p] = await db.select().from(schema.posts).where(eq(schema.posts.id, id)).limit(1);
  if (!p || p.purgedAt) throw notFound("Article not found.");
  return p;
}

export async function maybeAutosaveRevision(p: Post, by: string) {
  const [last] = await db.select({ at: schema.postRevisions.createdAt }).from(schema.postRevisions)
    .where(eq(schema.postRevisions.postId, p.id)).orderBy(desc(schema.postRevisions.createdAt)).limit(1);
  if (!last || Date.now() - last.at.getTime() > AUTOSAVE_REVISION_MS) await addRevision(p, "autosave", by);
}

/** A slug that no other post or archive article uses. */
export async function uniqueSlug(base: string, exceptId?: string, executor: Pick<typeof db,"select"> = db) {
  const root = slugify(base).slice(0, 80) || "article";
  for (let i = 0; i < 50; i++) {
    const slug = i ? `${root}-${i + 1}` : root;
    const [taken] = await executor.select({ id: schema.posts.id }).from(schema.posts)
      .where(exceptId ? and(eq(schema.posts.slug, slug), ne(schema.posts.id, exceptId)) : eq(schema.posts.slug, slug)).limit(1);
    if (!taken && !findArticle(slug)) return slug;
  }
  return `${root}-${Date.now().toString(36)}`;
}

/** Everything that must be right before readers see the article. Returns problems (empty = OK). */
export async function publishProblems(p: Post, executor: Pick<typeof db,"select"> = db): Promise<string[]> {
  const out: string[] = [];
  if (p.title.trim().length < 5) out.push("Add a headline (at least 5 characters).");
  if (p.summary.trim().length < 40) out.push("Add a summary of at least 40 characters — it appears on cards, in search and when shared.");
  if (!(await activeTopics(executor)).some(t=>t.slug===p.topic)) out.push("Choose a section.");
  if (p.source !== "archive") {
    if (!p.doc) out.push("Write the article body.");
    else if (docWordCount(p.doc as RichNode) < 30) out.push("The article body is too short (under 30 words).");
  }
  if(p.doc){try{const doc=validateDoc(p.doc);if(missingFootnotes(doc,p.publication?.references??documentReferences(doc)).length)out.push("Every footnote must link to an existing, non-empty source.");}catch(e){out.push((e as Error).message);}}
  try{await validateCmsMedia(p.doc as RichNode|null,p.featuredMediaId,executor,undefined,p.publication?.cardImageVersion);await validatePublicationArtwork(p.publication,executor);}catch(e){out.push((e as Error).message);}
  if(p.publication?.kind==='report'){
    if(!p.publication.heroMediaId&&p.live?.publication?.heroMediaId)out.push('Choose the wide report cover before publishing.');
    if(p.publication.heroMediaId&&(!p.publication.heroAlt?.trim()||!p.publication.heroCaption?.trim()||!p.publication.heroCredit?.trim()))out.push('Add the wide report cover alt text, caption and credit.');
  }
  const images:RichNode[]=[];
  const walk=(node:RichNode)=>{if(node.type==="image")images.push(node);(node.content||[]).forEach(walk);};
  if(p.doc)walk(p.doc as RichNode);
  for(const node of images){
    const m=await publicEditorImage(String(node.attrs?.mediaId),node.attrs?.mediaVersion?Number(node.attrs.mediaVersion):undefined,executor);
    if(m&&!String(node.attrs?.alt||m.alt).trim())out.push("Every image needs alt text (describe it for readers who can't see it). Add it in the media library.");
  }
  if(p.featuredMediaId){const m=await publicEditorImage(p.featuredMediaId,p.publication?.cardImageVersion,executor);if(m&&!String(p.publication?.cardAlt||m.alt).trim())out.push("The card image needs descriptive alt text.");}
  if(p.publication?.kind==='report'){const reports=await import('./report-files');out.push(...await reports.reportReadiness(p.publication,executor),...await reports.reportFigureProblems(p.doc as RichNode|null,executor));if(p.doc&&docWordCount(p.doc as RichNode)<1500)out.push('A report needs at least 1,500 words.');}
  return [...new Set(out)];
}

async function lockedPublication(p:Post,actor:AuthUser|null,at?:Date,req:Request|null=null,reason?:string) {
  const result=await db.transaction(async tx=>{
    if(actor)actor=await lockRoleManagement(tx,actor,"account.self");
    else await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
    const [current]=await tx.select().from(schema.posts).where(eq(schema.posts.id,p.id)).for("update");
    if(!current||current.purgedAt)throw notFound();
    if(actor){const access=await assertPublicationAccess(tx,actor,current,"publish");if(access.family==="research"&&current.live&&!sameSnapshot(current.live,snapshotOf(current)))throw conflict("Research manuscript changes must complete editorial review before publication.");}
    if(current.version!==p.version||current.status!==p.status)throw conflict("This article changed. Reload before publishing.");
    if(current.retraction)throw conflict("Retracted papers are read-only in the CMS.");
    if(["deleted","under_review","removed_ban"].includes(current.status))throw conflict("This item is restricted and cannot be published here.");
    if(actor&&!current.publishedAt){
      const [linked]=await tx.select({id:schema.submissions.id}).from(schema.submissions).where(eq(schema.submissions.publishedPostId,current.id));
      if(linked)throw conflict("Manage this manuscript's first publication from its editorial record.");
    }
    // Scheduled content is frozen when scheduled; later working edits stay private.
    let publicationView=current.status==="scheduled"&&current.live?current.live:snapshotOf(current);
    const scheduled=!!at;
    // First publication validates the frozen author version and promotes only its approved images.
    // All later readiness checks and status changes share this transaction and roll back together.
    if(!scheduled&&current.status==="scheduled"&&!current.publishedAt)await finalizeScheduledSubmission(tx,current,publicationView,current.scheduledAt??new Date(),null,new Request("http://localhost/internal/publication-scheduler"));
    const publicationAt=current.publishedAt??(actor?new Date():current.scheduledAt??new Date());
    if(!scheduled&&publicationView.publication?.kind==='report')publicationView={...publicationView,publication:await numberedReport(tx,current.id,publicationView.publication,publicationAt)??null};
    const problems=await publishProblems({...current,...publicationView},tx);
    if(problems.length)throw new HttpError(422,"not_ready",problems.join(" "));
    // Check the exact working snapshot that will go live, including restored publication versions.
    await assertPostPublishable(tx,{...current,live:publicationView});
    const slug=current.status==="published"||current.source==="archive"||!current.slug.startsWith("draft-")?current.slug:await uniqueSlug(current.title,current.id,tx);
    const [after]=await tx.update(schema.posts).set(scheduled?{status:"scheduled",scheduledAt:at,live:publicationView,version:current.version+1,updatedAt:new Date()}:{
      slug,status:"published",live:publicationView,...publicationView.publication?.kind==='report'?{publication:{...current.publication!,...!current.publication?.reportNumber?{reportNumber:publicationView.publication.reportNumber}:{}}}:{},publicUpdatedAt:publicChangeTime(current,publicationView),scheduledAt:null,version:current.version+1,
      publishedAt:publicationAt,statusChangedAt:new Date(),statusChangedBy:actor?.id??null,updatedAt:new Date(),
    }).where(eq(schema.posts.id,p.id)).returning();
    if(!scheduled){const {publishLocations}=await import("./publication-locations");await publishLocations(tx,after.slug,publicationView,actor?.id??null);await addRevision({...after,...publicationView},"publish",actor?.id??null,tx);}
    await appendAudit(req,{actorId:actor?.id??null,actorEmail:actor?.email??null,action:scheduled?"post.scheduled":current.status==="published"?"post.republished":"post.published",targetType:"post",targetId:after.id,targetLabel:after.title,before:{status:current.status,slug:current.slug},after:{status:after.status,slug:after.slug,scheduledAt:after.scheduledAt,publishedAt:after.publishedAt,reason}},tx);
    return after;
  });
  return result;
}
export async function publishNow(req:Request,p:Post,actor:AuthUser,reason?:string){
  const after=await lockedPublication(p,actor,undefined,req,reason);
  bustLive();await revalidateSite(["articles","home","topics","research",`article:${after.slug}`]);
  return after;
}
export async function schedule(req:Request,p:Post,actor:AuthUser,at:Date){
  if(at.getTime()<Date.now()+60_000)throw conflict("Choose a time at least a minute from now.");
  const after=await lockedPublication(p,actor,at,req);
  bustLive();await revalidateSite();return after;
}
export async function publishDue(){
  const due=await db.select().from(schema.posts).where(and(eq(schema.posts.status,"scheduled"),lte(schema.posts.scheduledAt,new Date())));
  for(const p of due){try{await lockedPublication(p,null);bustLive();await revalidateSite();}catch(e){console.warn("[cms] scheduled publication deferred",{id:p.id});}}
  return due.length;
}
