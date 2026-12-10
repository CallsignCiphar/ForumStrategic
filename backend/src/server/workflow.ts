import {isCurrentAuthoring} from '../../../shared/authoring-rules';
import {hasRequiredReviewSlots,reviewerAuthor,reviewerMetadata,reviewerSlotLabel} from './research-review-model';
import {eligibleResearchReviewer} from "./research-reviewers";
import {requireResearchWorkspace,requireResearchEnabled} from './research-module';
import {numberedReport} from './report-numbers';
import {canEditManuscript} from './manuscript-access';
import {deletionControls} from './content-deletion';
import {presentImageDocument,pinDetailsImages,pinImageDocument} from "./media";
import {checkLegalAcceptance,type LegalVersionSet} from './legal-versions';
import {templateDefinition,type EmailTemplateContext,type EmailTemplateKey} from './email-templates';
import {securityContext} from "./security-context";
import {readCountSql} from "./readership";
import {freezeCoauthors,assertCoauthorConsent} from "./coauthors";
import {notify,notifyStaff} from "./notifications";
import { Screening,NewScreening } from "./review-content";
import { invitePreviousReviewers,MIN_RESEARCH_REVIEWS } from "./research-rounds";
import { tagSnapshot } from "./taxonomy-tags";
import { taxonomySnapshot } from "./taxonomy";
import { displayedSubmissionStatus } from "./submission-publication-state";
import { assertPostPublishable, indexPostAuthors, isSuperAdmin } from "./publication-authors";
import { and, asc, desc, eq, inArray, ne, or, gt, sql, isNull } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { CONTRIBUTOR_AGREEMENT_VERSION } from "@/lib/legal";
import { slugify } from "@/lib/content";
import { bustLive, paragraphsToHtml } from "@/lib/live";
import { audit } from "./audit";
import { bad, conflict, forbidden, notFound, HttpError } from "./http";
import { publishSubmissionMedia } from "./submission-media";
import { lockRoleManagement } from "./role-management";
import { snapshotMetadata, validateClassification, validateReady, validateSubmissionMedia } from "./submission-document";
import type { Permission } from "./permissions";
import type { RichNode } from "@/lib/richtext";
import { docWordCount } from "@/lib/richtext";
import type { AuthUser } from "./session";
import { publicationPdfRecord } from "./publisher-pdf";
import { publicationRecord } from "./publication";
import { addRevision, snapshotOf } from "./publication-snapshots";
import { revalidateSite } from "./revalidate";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
import { PEER_REVIEWED, contentFamily, canReadAll, isCoauthor, blindMetadata, mayDecideOwn } from "./submission-access";
export { PEER_REVIEWED, contentFamily, canReadAll } from "./submission-access";

export type Sub = typeof schema.submissions.$inferSelect;
export const SUBMISSION_TYPES = ["Research paper", "Policy brief", "Emerging Scholars", "Analysis", "News", "Opinion", "OSINT report", "Explainer", "Interview", "Investigation", "Profile", "Book Review", "News Analysis", "Report"] as const;


export function submissionPermission(type: string) { return PEER_REVIEWED.has(type) ? "research.submit" as const : type === "OSINT report" || type === "Report" ? "reports.submit" as const : "articles.submit" as const; }
/** Staff holding `<family>.write_direct` can publish articles and reports from the PSF desk without a second reviewer. Research always keeps its full process. */
export function canWriteDirect(u: AuthUser, type: string) { return !PEER_REVIEWED.has(type) && u.permissions.has(`${contentFamily(type)}.write_direct` as Permission); }
export function canSubmitType(u: AuthUser, type: string) { return u.permissions.has(submissionPermission(type)) || canWriteDirect(u, type); }
/** The public name on a desk item. PSF unless the writer chooses another name. */
export function deskByline(value?: string | null) {
  const name = (value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (!name) return "PSF";
  if (name.length < 2 || name.length > 120) throw bad("Use a byline of 2–120 characters.", "byline");
  return name;
}

export async function loadSubmission(id: string) {
  const [s] = await db.select().from(schema.submissions).where(eq(schema.submissions.id, id)).limit(1);
  if (!s) throw notFound("Submission not found.");
  return s;
}

/** Who may see a submission, and how much. */
export async function accessFor(u: AuthUser, s: Sub, asStaff = false): Promise<"author" | "staff" | "reviewer" | null> {
  if(PEER_REVIEWED.has(s.type))await requireResearchWorkspace(u);
  if (s.status === "removed_ban") return isSuperAdmin(u) ? "staff" : null;
  if (s.status === "deleted") return canReadAll(u,s.type) && u.mfaEnabled && s.authorId!==u.id ? "staff" : null;
  if (s.authorId === u.id) {
    // Staff who wrote an item open it in the admin panel, not the contributor portal, with their full staff controls.
    if (asStaff && canReadAll(u,s.type)) {
      if (u.mfaRequired && !u.mfaEnabled) throw new HttpError(403, "mfa_setup_required", "Set up two-factor authentication before using staff or reviewer tools.");
      return "staff";
    }
    return "author";
  }
  if (u.mfaRequired && !u.mfaEnabled) throw new HttpError(403, "mfa_setup_required", "Set up two-factor authentication before using staff or reviewer tools.");
  if (canReadAll(u,s.type)) return "staff";
  if (u.permissions.has("review.perform") && !isCoauthor(s.details, u.email, u.id)) {
    const [a] = await db.select({ id: schema.reviewAssignments.id, version:schema.reviewAssignments.version,slot:schema.reviewAssignments.slot }).from(schema.reviewAssignments)
      .where(and(eq(schema.reviewAssignments.submissionId, s.id), eq(schema.reviewAssignments.reviewerId, u.id), ne(schema.reviewAssignments.status, "cancelled"), ne(schema.reviewAssignments.status, "declined"), or(ne(schema.reviewAssignments.status, "invited"), gt(schema.reviewAssignments.createdAt, new Date(Date.now()-5*86400000))))).limit(1);
    if (a && (s.reviewModel!=="academic_psf"||await eligibleResearchReviewer(db,u.id,s,a.version,a.slot))) return "reviewer";
  }
  return null;
}

/** Per-manuscript confidentiality: legacy stays blind; new reviewers see professional author identity. Authors never see reviewer identities. */
export async function viewSubmission(u: AuthUser, s: Sub, asStaff = false) {
  const access = await accessFor(u, s, asStaff);
  if (!access) throw notFound("Submission not found.");
  const versions = await db.select().from(schema.submissionVersions).where(eq(schema.submissionVersions.submissionId, s.id)).orderBy(desc(schema.submissionVersions.version));
  for(const v of versions)v.doc=await presentImageDocument(v.doc,v.frozenAt||undefined);
  const reviews = await db.select({ r: schema.reviewAssignments, name: schema.users.name, email: schema.users.email })
    .from(schema.reviewAssignments).innerJoin(schema.users, eq(schema.users.id, schema.reviewAssignments.reviewerId))
    .where(eq(schema.reviewAssignments.submissionId, s.id)).orderBy(asc(schema.reviewAssignments.createdAt),asc(schema.reviewAssignments.id));
  const events = await db.select({ e: schema.submissionEvents, actor: schema.users.name }).from(schema.submissionEvents)
    .leftJoin(schema.users, eq(schema.users.id, schema.submissionEvents.actorId))
    .where(eq(schema.submissionEvents.submissionId, s.id)).orderBy(asc(schema.submissionEvents.createdAt),asc(schema.submissionEvents.id));
  const [author] = await db.select({ id: schema.users.id, name: schema.users.name, email: schema.users.email }).from(schema.users).where(eq(schema.users.id, s.authorId));
  const [editor] = s.editorId ? await db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, s.editorId)) : [];

  const [published] = s.publishedPostId ? await db.select({reads:readCountSql(sql`${schema.posts.id}`),id:schema.posts.id,slug:schema.posts.slug,status:schema.posts.status,active:schema.posts.active,reactivationRequestedAt:schema.posts.reactivationRequestedAt,retraction:schema.posts.retraction,publishedAt:schema.posts.publishedAt,scheduledAt:schema.posts.scheduledAt}).from(schema.posts).where(eq(schema.posts.id,s.publishedPostId)).limit(1) : [];
  const [taxonomy,tags]=await Promise.all([taxonomySnapshot(),tagSnapshot()]);const classification=taxonomy.classification(s.areaTopic,s.areaSub),details={...s.details};
  for(const kind of ['report','research'] as const){const value=details[kind+'Category'];if(typeof value==='string'){const category=taxonomy.section(kind,value);if(category)details[kind+'Category']=taxonomy.present(category).path.split('/category/')[1];}}
  const base = {
    reviewModel:s.reviewModel,id: s.id, code: s.code, type: s.type, title: s.title, abstract: s.abstract, areaTopic: classification.slug, areaSub: classification.subtopic?.slug||s.areaSub,
    keywords: tags.project(s.keywords), callSlug: s.callSlug, status: displayedSubmissionStatus(s.status,published), currentVersion: s.currentVersion, editRevision:s.editRevision,
    deletedAt:s.deletedAt, restoreUntil:null, submittedAt: s.submittedAt, createdAt: s.createdAt, updatedAt: s.updatedAt, access, published:published||null,
  };
  if (access === "reviewer") {
    const mine = reviews.filter((r) => r.r.reviewerId === u.id && !["cancelled", "declined"].includes(r.r.status) && (r.r.status!=="invited"||r.r.createdAt.getTime()>Date.now()-5*86400000)).map((r) => { const { reviewerId: _reviewer, invitedBy: _inviter, ...review } = r.r; return review; }).sort((a,b) => b.version-a.version);
    const v = versions.find((x) => x.version === (mine[0]?.version ?? s.currentVersion)) ?? versions[0];
    if(!v||isCoauthor(v.metadata?.details as Record<string,unknown>,u.email,u.id))throw notFound("Submission not found.");
    return { ...base, ...reviewerMetadata(s.reviewModel,v?.metadata), currentVersion:v?.version??s.currentVersion, author: await reviewerAuthor(db,s), editor: null, versions: v ? [{ version: v.version, body: v.body, doc:v.doc, createdAt: v.createdAt }] : [], myReviews: mine, reviews: [], events: [] };
  }
  const reviewVersions=[...new Set(reviews.map(r=>r.r.version))].sort((a,b)=>a-b);
  // Keep each paper's anonymous reviewer identity stable across rounds and replacements.
  const reviewerLabels=new Map([...new Set(reviews.map(row=>row.r.reviewerId))].map((id,index)=>[id,`Reviewer ${index+1}`]));
  const reviewLabel=(row:typeof reviews[number])=>s.reviewModel==="academic_psf"&&row.r.slot?reviewerSlotLabel(row.r.slot):reviewerLabels.get(row.r.reviewerId)!;
  if (access === "author") {
    return {
      ...base, details, author, editor: editor ? { name: editor.name } : null,
      versions: versions.map((v) => ({ version: v.version, body: v.body, doc:v.doc, metadata:v.metadata, frozenAt:v.frozenAt, coverNote: v.coverNote, createdAt: v.createdAt })),
      reviews: reviews.filter((r) => r.r.status === "submitted").map((r, i) => ({
        label: reviewLabel(r), round:reviewVersions.indexOf(r.r.version)+1, commentsDoc:r.r.commentsDoc,passageComments:r.r.passageComments, annotatedFileId:r.r.annotatedFileId, version: r.r.version, recommendation: r.r.recommendation, commentsToAuthor: r.r.commentsToAuthor, submittedAt: r.r.submittedAt,
      })),
      events: events.filter((x) => x.e.visibleToAuthor).map((x) => ({ kind: x.e.kind, note: x.e.note, at: x.e.createdAt })),
    };
  }
  const identities=!PEER_REVIEWED.has(s.type)||u.permissions.has("research.see_identities");
  const editorIds=[...new Set(versions.flatMap(v=>v.editedBy?[v.editedBy]:[]))],versionEditors=identities&&editorIds.length?await db.select({id:schema.users.id,name:schema.users.name}).from(schema.users).where(inArray(schema.users.id,editorIds)):[];
  return {
    ...base, canEdit:canEditManuscript(u,s), deletion:s.publishedPostId?null:deletionControls(u,null,s), screening:s.screening, actions:published?.status==="scheduled"?[]:editorialActions(u,s,reviews.map(r=>r.r)), details:identities?details:(blindMetadata({details})?.details||{}), author:identities?author:null, editor: editor ? { name: editor.name } : null, editorId: s.editorId, isAuthor:s.authorId===u.id, canAssign:!["removed_ban","deleted"].includes(s.status)&&!isCoauthor(s.details,u.email,u.id)&&!u.permissions.has("research.review")&&(u.permissions.has("research.assign")||u.permissions.has("pipeline.assign")),
    versions: versions.map((v) => ({ version: v.version, editedBy:identities?v.editedBy:null,editedByName:identities?versionEditors.find(e=>e.id===v.editedBy)?.name||null:null,editReason:identities?v.editReason:null, body: v.body, doc:v.doc, metadata:identities?v.metadata:blindMetadata(v.metadata), frozenAt:v.frozenAt, coverNote: identities?v.coverNote:null, createdAt: v.createdAt })),
    reviews: reviews.map((r,i) => identities ? ({ ...r.r, round:reviewVersions.indexOf(r.r.version)+1, reviewerName: r.name, reviewerEmail: r.email }) : ({ ...(access==="staff"?{reassignmentReason:r.r.reassignmentReason}:{}),label:reviewLabel(r), round:reviewVersions.indexOf(r.r.version)+1, commentsDoc:r.r.commentsDoc,passageComments:r.r.passageComments, version:r.r.version, status:r.r.status, recommendation:r.r.recommendation, commentsToAuthor:r.r.commentsToAuthor, submittedAt:r.r.submittedAt })),
    events: events.map((x) => ({ kind: x.e.kind, note: identities?x.e.note:null, at: x.e.createdAt, actor: identities?x.actor:null, visibleToAuthor: x.e.visibleToAuthor })),
  };
}

/** Server-computed controls keep the workspace consistent with workflow guards. */
export function editorialActions(u:AuthUser,s:Sub,reviews:{version:number;status:string;recommendation?:string|null;slot?:string|null}[]) {
  const actions:{action:Action;label:string;description:string;requiresNote:boolean;requiresDate?:boolean;disabledReason?:string}[]=[];
  if ((s.authorId===u.id && !mayDecideOwn(u,s.type)) || (s.authorId!==u.id && isCoauthor(s.details,u.email,u.id)) || u.permissions.has("research.review")) return actions;
  const add=(action:Action,label:string,description:string,permission:Permission,states:string[],requiresNote=false,disabledReason?:string)=>{
    if (!states.includes(s.status)) return;
    try { need(u,s,permission); } catch { return; }
    actions.push({action,label,description,requiresNote,disabledReason});
  };
  if (!PEER_REVIEWED.has(s.type)) {
    if (!DIRECT_STATES.includes(s.status)) return actions;
    let canDecide=true;
    try { need(u,s,"pipeline.approve"); need(u,s,"pipeline.publish"); } catch { canDecide=false; }
    if (canDecide) {
      actions.push({action:"publish",label:"Publish now",description:"Approve this version and make it public on PSF now.",requiresNote:false});
      actions.push({action:"schedule",label:"Schedule publication",description:"Approve this version and publish it at a chosen time. It stays private until then.",requiresNote:false,requiresDate:true});
    }
    add("request_revisions","Request changes","The author can edit a new version and resubmit. Your note is shared with them.","pipeline.desk",DIRECT_STATES,true);
    add("reject","Reject","Decline this submission and send the reason to its author.","pipeline.approve",DIRECT_STATES,true);
    return actions;
  }
  if (s.editorId!==u.id) add("claim",s.editorId?"Take over handling":"Handle submission","You will become the handling editor. Final approval must come from another editor.","pipeline.desk",["submitted","desk_review","in_review","editor_decision"]);
  add("desk_reject","Desk reject","Send the author a reason for declining the submission before peer review.","pipeline.desk",["submitted","desk_review"],true);
  add("request_revisions","Request changes","The author can edit a new version and resubmit. Your note is shared with them.","pipeline.desk",["submitted","desk_review","in_review","editor_decision"],true);
  if (PEER_REVIEWED.has(s.type)) {
    add("return_formatting","Return for formatting","Ask for formatting or anonymisation fixes. The revised version returns to screening without starting peer review.","pipeline.desk",["submitted","desk_review"],true);
    add("request_minor_edits","Request final minor edits","Ask for small final changes. The revised manuscript returns to independent final approval without another review round.","pipeline.approve",["awaiting_approval"],true,s.editorId===u.id?"A separate editor must request final minor edits.":undefined);
  }
  if (PEER_REVIEWED.has(s.type)) add("send_to_review","Send to review","Open the current manuscript version for its assigned reviewers.","pipeline.assign",["submitted","desk_review"],false,hasRequiredReviewSlots(s,reviews.filter(r=>r.version===s.currentVersion&&["invited","accepted"].includes(r.status)))?undefined:"Invite at least two reviewers first.");
  const activeReviews=reviews.filter(r=>r.version===s.currentVersion&&!["cancelled","declined"].includes(r.status));
  const canRecommend=hasRequiredReviewSlots(s,activeReviews)&&activeReviews.every(r=>r.status==="submitted")&&(activeReviews.every(r=>r.recommendation==="accept")||s.reviewModel!=="academic_psf"&&s.status==="editor_decision"&&activeReviews.length>=3&&activeReviews.filter(r=>r.recommendation==="accept").length>=MIN_RESEARCH_REVIEWS);
  add("recommend","Recommend for approval","Send this version to a separate editor for final approval. Resolve any conflicting reviews with an editorial reason.","pipeline.recommend",["desk_review","in_review","editor_decision"],s.status==="editor_decision",PEER_REVIEWED.has(s.type)&&!canRecommend?"Complete the required reviews and resolve recommendations first.":undefined);
  add("approve","Approve","Approve the manuscript for publication. It remains private until published.","pipeline.approve",["awaiting_approval"],false,s.editorId===u.id?"Another editor must give final approval.":undefined);
  add("return_to_editor","Return to editor","Send a private note to the handling editor. The author cannot see this note.","pipeline.approve",["awaiting_approval","approved"],true);
  add("reject","Reject","Decline this submission and send the reason to its author.","pipeline.approve",["awaiting_approval","in_review","desk_review","editor_decision"],true);
  if(!PEER_REVIEWED.has(s.type)||s.editorId!==u.id)add("publish","Publish now","Make the approved manuscript publicly available on PSF.","pipeline.publish",["approved"]);
  if(actions.some(a=>a.action==="publish")) actions.push({action:"schedule",label:"Schedule publication",description:"Publish the approved manuscript at a chosen time. It stays private until then.",requiresNote:false,requiresDate:true});
  return actions;
}

async function event(tx:Tx,s: Sub, actor: AuthUser, kind: string, note?: string | null, visibleToAuthor = true) {
  await tx.insert(schema.submissionEvents).values({ submissionId: s.id, actorId: actor.id, kind, note: note ?? null, visibleToAuthor });
}

async function setStatus(tx:Tx,req: Request, s: Sub, actor: AuthUser, status: Sub["status"], kind: string, note?: string | null, visible = true, extra: Partial<Sub> = {}) {
  const [after] = await tx.update(schema.submissions).set({ status, editRevision:s.editRevision+1, updatedAt: new Date(), ...extra }).where(eq(schema.submissions.id, s.id)).returning();
  await event(tx,s, actor, kind, note, visible);
  await audit(req, actor, `submission.${kind}`, { type: "submission", id: s.id }, { status: s.status }, { status, note },tx);
  if(["submitted","editor_decision","awaiting_approval"].includes(status)){
    const family=contentFamily(s.type),permission=(family==="research"?(status==="awaiting_approval"?"research.final_decide":"research.screen"):`${family}.decide`) as Permission;
    await notifyStaff(tx,permission,{kind:"editorial_action",category:"editorial",title:`${s.code}: ${status==="submitted"?"New submission":"Editorial action needed"}`,body:status==="submitted"?"A new manuscript is ready for screening.":"The research manuscript is ready for an editorial decision.",href:`/admin/${family}/${s.id}`,dedupeKey:`submission:${s.id}:${after.editRevision}:${status}`});
  }
  return after;
}

async function notifyAuthor(tx:Tx,s:Sub,subject:string,text:string,dateTime?:string){
 const research=PEER_REVIEWED.has(s.type);
 const key:EmailTemplateKey=subject==='received'?'submission_received':subject==='published'?research?'research_published':'content_live':subject==='publication scheduled'?'content_scheduled':subject==='decision'?research?'research_rejected':'content_rejected':subject==='revisions requested'&&research?'revisions_requested':research?'research_screened':'changes_requested';
 const all:Record<string,string>={title:s.title,itemTitle:s.title,type:research?'paper':s.type.replaceAll('_',' '),refId:s.code,comment:text,outcome:subject,dateTime:dateTime||new Date().toLocaleString('en-GB',{timeZone:'Asia/Karachi'}),dueDate:'See your workspace',doiLine:''};
 const variables=Object.fromEntries(templateDefinition(key).variables.filter(k=>Object.hasOwn(all,k)).map(k=>[k,all[k]]));
 const template:EmailTemplateContext={key,variables};
 await notify(tx,{userId:s.authorId,kind:"submission_update",template,category:"submissions",title:`${s.code}: ${subject}`,body:text,href:`/portal/${contentFamily(s.type)}/${s.id}`});
 if(!PEER_REVIEWED.has(s.type)){
  const coauthors=await tx.select().from(schema.coauthorInvitations).where(and(eq(schema.coauthorInvitations.submissionId,s.id),eq(schema.coauthorInvitations.status,"accepted")));
  for(const c of coauthors)await notify(tx,{userId:c.userId,kind:"submission_update",template,category:"submissions",title:`${s.code}: ${subject}`,body:text,href:`/portal/coauthors/${c.id}`,permission:"submission.own"});
 }
}

const need=(u:AuthUser,s:Sub,p:Permission)=>{
 const suffix:Record<string,string>={"pipeline.desk":PEER_REVIEWED.has(s.type)?"screen":"decide","pipeline.assign":"assign","pipeline.recommend":PEER_REVIEWED.has(s.type)?"screen":"decide","pipeline.approve":PEER_REVIEWED.has(s.type)?"final_decide":"decide","pipeline.publish":"publish"};
 if(u.permissions.has("research.review")||(!u.permissions.has(p)&&!u.permissions.has(`${contentFamily(s.type)}.${suffix[p]}` as Permission)))throw forbidden();
 if(u.mfaRequired&&!u.mfaEnabled)throw new HttpError(403,"mfa_setup_required","Set up two-factor authentication before using staff or reviewer tools.");
};
const from = (s: Sub, ...allowed: Sub["status"][]) => { if (!allowed.includes(s.status)) throw conflict(`This action isn’t available while the submission is “${s.status.replace(/_/g, " ")}”.`); };
const HANDLING_STATES:Sub['status'][]=["submitted","desk_review","in_review","editor_decision"];
/** Articles and reports have one admin decision. Older items already past screening can be finished the same way. */
const DIRECT_STATES:Sub['status'][]=[...HANDLING_STATES,"awaiting_approval","approved"];
export function assertCanHandleSubmission(editor:Pick<AuthUser,'id'|'email'>,submission:Sub,selfAllowed=false){
  from(submission,...HANDLING_STATES);
  if((editor.id===submission.authorId&&!selfAllowed||editor.id!==submission.authorId&&isCoauthor(submission.details,editor.email,editor.id)))throw forbidden('A separate editor must handle this submission.');
}
export function assignHandlingEditor(tx:Tx,req:Request,actor:AuthUser,submission:Sub,editor:Pick<AuthUser,'id'|'email'|'name'>){
  assertCanHandleSubmission(editor,submission,editor.id===actor.id&&mayDecideOwn(actor,submission.type));
  return setStatus(tx,req,submission,actor,submission.status==='submitted'?'desk_review':submission.status,'editor_assigned',`Handled by ${editor.name}`,true,{editorId:editor.id});
}

export type Action =
  | "submit" | "withdraw" | "resubmit"
  | "claim" | "desk_reject" | "send_to_review" | "request_revisions" | "recommend"
  | "return_formatting" | "request_minor_edits"
  | "approve" | "return_to_editor" | "reject" | "publish" | "schedule" | "desk_publish";

/** The editorial state machine. Each transition checks permission, current state and preconditions. */
export async function act(req:Request,actor:AuthUser,original:Sub,action:Action,note?:string|null,opts:{legalVersions?:LegalVersionSet;coauthorState?:string;removeUnaccepted?:boolean;declaration?:boolean;editRevision?:number;scheduledAt?:string;screening?:Record<string,boolean>;byline?:string}={}){
 const result=await db.transaction(async tx=>{
  const u=await lockRoleManagement(tx,actor,"account.self");
  const [s]=await tx.select().from(schema.submissions).where(eq(schema.submissions.id,original.id)).for("update");
  if(!s)throw notFound("Submission not found.");
  if(opts.editRevision!==undefined&&opts.editRevision!==s.editRevision)throw conflict("This submission changed. Refresh before applying a decision.");
  return transition(tx,req,u,s,action,note,opts);
 });
 if(result?.status==="published"){bustLive();await revalidateSite();}
 return result;
}
async function transition(tx:Tx,req:Request,u:AuthUser,s:Sub,action:Action,note?:string|null,opts:{legalVersions?:LegalVersionSet;coauthorState?:string;removeUnaccepted?:boolean;declaration?:boolean;scheduledAt?:string;screening?:Record<string,boolean>;byline?:string}={}){
  const isAuthor = s.authorId === u.id;
  const ownDecision = mayDecideOwn(u, s.type);
  if (isCoauthor(s.details,u.email,u.id) && !isAuthor) throw forbidden("Another editor must handle a submission you co-authored.");
  if (isAuthor && !ownDecision && !["submit", "resubmit", "withdraw", "desk_publish"].includes(action)) throw forbidden("Another editor must handle your own submission.");
  if (["submit", "resubmit"].includes(action) && !canSubmitType(u, s.type)) throw forbidden("Your contributor role does not allow this submission type.");
  if(s.publishedPostId){
    const [post]=await tx.select({status:schema.posts.status}).from(schema.posts).where(eq(schema.posts.id,s.publishedPostId));
    if(post?.status==="scheduled")throw conflict("This manuscript is scheduled. Open its publication record to publish now or cancel the schedule.");
  }
  let acceptedLegal:LegalVersionSet|null=null;
  if(action==='submit'||action==='resubmit'){
    if(!isAuthor)throw forbidden();
    if(PEER_REVIEWED.has(s.type))await requireResearchEnabled(tx);
    if(opts.declaration!==true)throw bad('Confirm the author declaration and Contributor Agreement before submitting.');
    acceptedLegal=await checkLegalAcceptance(tx,opts.legalVersions,'agreement');
    if(action==='resubmit')await tx.update(schema.submissions).set({declarationAcceptedAt:new Date(),declarationVersion:acceptedLegal.agreement}).where(eq(schema.submissions.id,s.id));
  }
  switch (action) {
    case "submit": {
      if (!isAuthor) throw forbidden();
      from(s, "draft");
      const [v] = await tx.select().from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId, s.id),eq(schema.submissionVersions.version,s.currentVersion))).limit(1);
      if (!v || !(contentFamily(s.type)==="reports"&&isCurrentAuthoring(s.details))&&v.body.trim().split(/\s+/).length < 50) throw bad("Add your manuscript (at least 50 words) before submitting.");
      if (!(contentFamily(s.type)==="reports"&&isCurrentAuthoring(s.details))&&!v.doc && s.abstract.trim().length < 50) throw bad("Add an abstract of at least 50 characters before submitting.");
      if (opts.declaration !== true) throw bad("Confirm the author declaration and Contributor Agreement before submitting.");
      await freezeCoauthors(tx,req,u,s,opts);
      await validateReady(s,v,tx);
      await freezeVersion(tx,s);
      const r = await setStatus(tx,req, s, u, "submitted", "submitted", note, true, { submissionContext:await securityContext(req), submittedAt: new Date(), declarationAcceptedAt: new Date(), declarationVersion: acceptedLegal!.agreement });
      await notifyAuthor(tx,s, "received", "We’ve received your submission. An editor will check it within 7 days.");
      return r;
    }
    case "desk_publish": {
      // Owner-approved exception to the one-decision rule: a holder of `<family>.write_direct` publishes their own PSF desk item. The permission is checked here, never read from the submission's details.
      if (!isAuthor || !canWriteDirect(u, s.type)) throw forbidden("You do not have permission to publish from the PSF desk.");
      if (u.mfaRequired && !u.mfaEnabled) throw new HttpError(403, "mfa_setup_required", "Set up two-factor authentication before using staff or reviewer tools.");
      from(s, "draft");
      if (Array.isArray(s.details.coauthors) && s.details.coauthors.length) throw bad("A PSF desk item is published under one byline. Remove the co-authors first.", "coauthors");
      const byline = deskByline(opts.byline);
      const at = opts.scheduledAt ? new Date(opts.scheduledAt) : undefined;
      if (at && (!Number.isFinite(at.getTime()) || at.getTime() < Date.now() + 60_000)) throw bad("Choose a time at least one minute from now.", "scheduledAt");
      const [v] = await tx.select().from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId, s.id), eq(schema.submissionVersions.version, s.currentVersion))).limit(1);
      if (!v || !(contentFamily(s.type) === "reports" && isCurrentAuthoring(s.details)) && v.body.trim().split(/\s+/).length < 50) throw bad("Add your manuscript (at least 50 words) before publishing.");
      if (!(contentFamily(s.type) === "reports" && isCurrentAuthoring(s.details)) && !v.doc && s.abstract.trim().length < 50) throw bad("Add an abstract of at least 50 characters before publishing.");
      await validateReady(s, v, tx, { desk: true });
      await freezeVersion(tx, s);
      const approved = await setStatus(tx, req, s, u, "approved", "desk_published", `Published from the PSF desk as “${byline}”.`, true, { submittedAt: new Date(), editorId: u.id });
      await audit(req, u, "submission.desk_publish", { type: "submission", id: s.id }, { status: s.status }, { byline, scheduledAt: at?.toISOString() ?? null }, tx);
      return publish(tx, req, u, approved, at, null, { byline });
    }
    case "withdraw":
      if (!isAuthor) throw forbidden();
      from(s, "submitted", "desk_review", "in_review", "revisions_requested", "returned_formatting", "minor_edits", "editor_decision");
      if(!note||note.trim().length<5||note.length>1000)throw bad("Give a withdrawal reason of 5–1,000 characters.","note");
      await tx.update(schema.reviewAssignments).set({ status: "cancelled" }).where(and(eq(schema.reviewAssignments.submissionId, s.id), inArray(schema.reviewAssignments.status, ["invited", "accepted"])));
      return setStatus(tx,req, s, u, PEER_REVIEWED.has(s.type)?"withdrawn":"draft", "withdrawn", note, true, PEER_REVIEWED.has(s.type)?{}:{editorId:null,submittedAt:null});
    case "resubmit": {
      if (!isAuthor) throw forbidden();
      from(s, "revisions_requested", "returned_formatting", "minor_edits");
      const [latest] = await tx.select().from(schema.submissionVersions).where(eq(schema.submissionVersions.submissionId, s.id)).orderBy(desc(schema.submissionVersions.version)).limit(1);
      const [asked] = await tx.select({ at: schema.submissionEvents.createdAt }).from(schema.submissionEvents)
        .where(and(eq(schema.submissionEvents.submissionId, s.id), inArray(schema.submissionEvents.kind, ["revisions_requested","returned_formatting","minor_edits"]))).orderBy(desc(schema.submissionEvents.createdAt)).limit(1);
      if (!latest || (asked && latest.createdAt < asked.at)) throw bad("Save a revised version before resubmitting.");
      await freezeCoauthors(tx,req,u,s,opts);
      await validateReady(s,latest,tx);
      await freezeVersion(tx,s);
      if(s.status==="returned_formatting")return setStatus(tx,req,s,u,"submitted","resubmitted",note);
      if(s.status==="minor_edits"){
        if(!s.reviewedVersion)throw conflict("The completed review round is missing. Return the manuscript for editorial review.");
        return setStatus(tx,req,s,u,"awaiting_approval","resubmitted",note);
      }
      if(PEER_REVIEWED.has(s.type)){
        const prior=await tx.select({id:schema.reviewAssignments.id}).from(schema.reviewAssignments).where(and(eq(schema.reviewAssignments.submissionId,s.id),ne(schema.reviewAssignments.version,s.currentVersion))).limit(1);
        if(prior.length&&(s.reviewModel==="academic_psf"||!s.details.responseFileId)&&(!(typeof s.details.responseToReviewers==="string")||s.details.responseToReviewers.trim().length<20))throw bad(s.reviewModel==="academic_psf"?"Add a written response of at least 20 characters. An optional PDF can support your response.":"Add a response of at least 20 characters or upload a response PDF.","responseToReviewers");
        const invited=await invitePreviousReviewers(tx,req,u,s);
        return setStatus(tx,req,s,u,invited>=MIN_RESEARCH_REVIEWS?"in_review":"desk_review","resubmitted",note);
      }
      return setStatus(tx,req,s,u,"desk_review","resubmitted",note);
    }
    case "claim":
      need(u, s, "pipeline.desk");
      return assignHandlingEditor(tx,req,u,s,u);
    case "desk_reject": {
      need(u, s, "pipeline.desk");
      from(s, "submitted", "desk_review");
      if (!note || note.length < 5) throw bad("Give the author a reason (at least 5 characters).", "note");
      const r = await setStatus(tx,req, s, u, "rejected", "desk_rejected", note);
      await notifyAuthor(tx,s, "decision", `The editors have decided not to send this submission to review.\n\nEditor’s note:\n${note}`);
      return r;
    }
    case "return_formatting":
    case "request_minor_edits": {
      if(!PEER_REVIEWED.has(s.type))throw bad("This decision is only available for research.");
      const minor=action==="request_minor_edits";
      need(u,s,minor?"pipeline.approve":"pipeline.desk");
      if(minor){from(s,"awaiting_approval");if(s.editorId===u.id)throw forbidden("A separate editor must request final minor edits.");}
      else from(s,"submitted","desk_review");
      if(!note||note.trim().length<5)throw bad("Explain the required changes in at least 5 characters.","note");
      await tx.update(schema.reviewAssignments).set({status:"cancelled"}).where(and(eq(schema.reviewAssignments.submissionId,s.id),inArray(schema.reviewAssignments.status,["invited","accepted"])));
      const status=minor?"minor_edits":"returned_formatting";
      const result=await setStatus(tx,req,s,u,status,status,note,true,minor?{reviewedVersion:s.reviewedVersion||s.currentVersion}:{});
      await notifyAuthor(tx,s,minor?"final minor edits requested":"formatting changes requested",note);
      return result;
    }
    case "send_to_review": {
      need(u, s, "pipeline.assign");
      from(s, "submitted", "desk_review");
      const active = await tx.select({ id: schema.reviewAssignments.id,slot:schema.reviewAssignments.slot }).from(schema.reviewAssignments)
        .where(and(eq(schema.reviewAssignments.submissionId, s.id), eq(schema.reviewAssignments.version, s.currentVersion), inArray(schema.reviewAssignments.status, ["invited", "accepted"])));
      if (!hasRequiredReviewSlots(s,active)) throw bad(s.reviewModel==="academic_psf"?"Assign one academic and one PSF reviewer before opening review.":"Invite at least two independent reviewers first.");
      const checks=(s.reviewModel==="academic_psf"?NewScreening:Screening).parse(opts.screening);
      await tx.update(schema.submissions).set({screening:{version:s.currentVersion,checks,by:u.id,at:new Date().toISOString()}}).where(eq(schema.submissions.id,s.id));
      return setStatus(tx,req, s, u, "in_review", "sent_to_review", null, true, { editorId: s.editorId ?? u.id });
    }
    case "request_revisions": {
      need(u, s, "pipeline.desk");
      if (PEER_REVIEWED.has(s.type)) from(s, "submitted", "desk_review", "in_review", "editor_decision");
      else from(s, ...DIRECT_STATES);
      if (!note || note.length < 5) throw bad("Tell the author what to revise (at least 5 characters).", "note");
      await tx.update(schema.reviewAssignments).set({status:"cancelled",reassignmentReason:"round_closed_for_revision"}).where(and(eq(schema.reviewAssignments.submissionId,s.id),inArray(schema.reviewAssignments.status,["invited","accepted"])));
      const r = await setStatus(tx,req, s, u, "revisions_requested", "revisions_requested", note);
      await notifyAuthor(tx,s, "revisions requested", `The editors have asked for revisions.\n\nEditor’s note:\n${note}`);
      return r;
    }
    case "recommend": {
      need(u, s, "pipeline.recommend");
      from(s, "desk_review", "in_review", "editor_decision");
      if (PEER_REVIEWED.has(s.type)) {
        const done = await tx.select().from(schema.reviewAssignments).where(and(eq(schema.reviewAssignments.submissionId,s.id),eq(schema.reviewAssignments.version,s.currentVersion),inArray(schema.reviewAssignments.status,["invited","accepted","submitted"])));
        if(!hasRequiredReviewSlots(s,done)||done.some(r=>r.status!=="submitted"))throw bad("All assigned reviews must be complete, with at least two independent reviews.");
        if(done.some(r=>r.recommendation!=="accept")){
          if(s.reviewModel==="academic_psf"||s.status!=="editor_decision"||done.length<3||done.filter(r=>r.recommendation==="accept").length<MIN_RESEARCH_REVIEWS||!note||note.trim().length<5)throw bad("Resolve conflicting reviews with a third review, at least two approvals and an editorial reason, or request revisions.");
        }
      }
      return setStatus(tx,req, s, u, "awaiting_approval", "recommended", note, true, PEER_REVIEWED.has(s.type)?{reviewedVersion:s.currentVersion}:{});
    }
    case "approve":
      need(u, s, "pipeline.approve");
      from(s, "awaiting_approval");
      if (s.editorId === u.id) throw forbidden("Final approval must come from someone other than the handling editor.");
      return setStatus(tx,req, s, u, "approved", "approved", note);
    case "return_to_editor":
      need(u, s, "pipeline.approve");
      from(s, "awaiting_approval", "approved");
      if (!note) throw bad("Add a note for the editor.", "note");
      return setStatus(tx,req, s, u, "desk_review", "returned_to_editor", note, false);
    case "reject": {
      need(u, s, "pipeline.approve");
      if (PEER_REVIEWED.has(s.type)) from(s, "awaiting_approval", "in_review", "desk_review", "editor_decision");
      else from(s, ...DIRECT_STATES);
      if (!note || note.length < 5) throw bad("Give the author a reason (at least 5 characters).", "note");
      const r = await setStatus(tx,req, s, u, "rejected", "rejected", note);
      await notifyAuthor(tx,s, "decision", `After review, the editors have decided not to publish this submission.\n\nNote:\n${note}`);
      return r;
    }
    case "publish":
    case "schedule": {
      need(u, s, "pipeline.publish");
      let target=s;
      if (PEER_REVIEWED.has(s.type)) from(s, "approved");
      else {
        // One authorised admin approves and publishes in a single decision, including on their own item.
        need(u, s, "pipeline.approve");
        from(s, ...DIRECT_STATES);
      }
      if(PEER_REVIEWED.has(s.type)&&s.editorId===u.id)throw forbidden("A separate editor must publish the research you handled.");
      const at=action==="schedule"&&opts.scheduledAt?new Date(opts.scheduledAt):undefined;
      if(action==="schedule"&&(!at||!Number.isFinite(at.getTime())||at.getTime()<Date.now()+60_000))throw bad("Choose a time at least one minute from now.","scheduledAt");
      if (!PEER_REVIEWED.has(s.type) && s.status !== "approved") target=await setStatus(tx,req,s,u,"approved","approved",null,true,{editorId:s.editorId??u.id});
      return publish(tx, req, u, target, at, note);
    }
  }
}

const FORMAT: Record<string, string> = { "Research paper": "Report", "Policy brief": "Analysis", "Emerging Scholars": "Analysis", Analysis: "Analysis", News: "News", Opinion: "Opinion", "OSINT report": "Report", Report:"Report", Explainer:"Explainer", Interview:"Interview", Investigation:"Investigation", Profile:"Profile", "Book Review":"Book Review", "News Analysis":"News Analysis" };

/** Freeze an approved version now; first-time schedules keep their files private until publication. */
async function publish(tx:Tx,req:Request,u:AuthUser,s:Sub,at?:Date,note?:string|null,desk?:{byline:string}) {
  const [v]=await tx.select().from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId,s.id),eq(schema.submissionVersions.version,s.currentVersion))).limit(1);
  if(!v?.frozenAt)throw conflict("The manuscript is missing its approved snapshot. Return it for review.");
  // Metadata saved with the submitted version is the authoritative approved copy.
  const frozen={...s,...v.metadata,details:await pinDetailsImages((v.metadata?.details||s.details) as Record<string,unknown>,v.frozenAt,tx)} as Sub;
  const frozenDoc=await pinImageDocument(v.doc,v.frozenAt,tx);
  await assertCoauthorConsent(tx,frozen);
  await validateReady(frozen,v,tx,{desk:!!desk});
  await validateSubmissionMedia(s.authorId,v.doc as RichNode|null,frozen.details,tx,{doc:v.doc as RichNode|null,details:frozen.details,type:frozen.type},frozen.type);
  const [existing]=s.publishedPostId?await tx.select().from(schema.posts).where(eq(schema.posts.id,s.publishedPostId)).for("update"):[];
  if(existing&&(existing.publishedAt||existing.status!=="draft"))throw conflict("This manuscript already has a publication record. Manage it from that record.");
  const [author]=await tx.select({name:schema.users.name}).from(schema.users).where(eq(schema.users.id,s.authorId));
  let slug=existing?.slug||(typeof frozen.details.slug==="string"&&frozen.details.slug?frozen.details.slug:slugify(frozen.title)).slice(0,90)||s.code.toLowerCase();
  if(!existing){const [taken]=await tx.select({id:schema.posts.id}).from(schema.posts).where(eq(schema.posts.slug,slug));if(taken)slug=`${slug}-${s.code.toLowerCase()}`;}
  let publication=await publicationRecord(tx,frozen,desk?{deskByline:desk.byline}:{});
  const publicationDate=at||new Date();
  if(publication.kind==="research")publication=(await publicationPdfRecord(tx,publication,frozen.title,publicationDate,(process.env.SITE_URL||"https://www.forumstrategic.com").replace(/\/$/,"")+"/research/"+slug)).record;
  const doc=frozenDoc||{type:"doc",content:v.body.split(/\n\s*\n/).filter(Boolean).map(text=>({type:"paragraph",content:[{type:"text",text}]}))};
  const values={slug,source:"studio" as const,status:at?"scheduled" as const:"published" as const,title:frozen.title,summary:frozen.abstract.slice(0,400),format:FORMAT[frozen.type]??frozen.type,
    topic:frozen.areaTopic,subtopic:frozen.areaSub,tags:frozen.keywords,bodyHtml:paragraphsToHtml(v.body),doc,
    featuredMediaId:typeof frozen.details.cardImageId==="string"?frozen.details.cardImageId:null,
    seoTitle:typeof frozen.details.seoTitle==="string"?frozen.details.seoTitle:null,seoDescription:typeof frozen.details.seoDescription==="string"?frozen.details.seoDescription:null,
    publication,authorId:desk?null:s.authorId,byline:desk?desk.byline:(author?.name??"PSF"),publishedAt:at?null:publicationDate,scheduledAt:at??null,
    version:existing?existing.version+1:1,statusChangedBy:u.id,statusChangedAt:new Date(),updatedAt:new Date()};
  const [post]=existing?await tx.update(schema.posts).set(values).where(eq(schema.posts.id,existing.id)).returning():await tx.insert(schema.posts).values(values).returning();
  if(!at){post.publication=await numberedReport(tx,post.id,post.publication,publicationDate)??null;await tx.update(schema.posts).set({publication:post.publication}).where(eq(schema.posts.id,post.id));}
  await indexPostAuthors(tx,{...post,live:snapshotOf(post)},frozen.details);
  await assertPostPublishable(tx,{...post,live:snapshotOf(post)});
  if(!at)await publishSubmissionMedia(tx,s.authorId,doc,frozen.details);
  const [saved]=await tx.update(schema.posts).set({live:snapshotOf(post)}).where(eq(schema.posts.id,post.id)).returning();
  await addRevision(saved,at?"manual":"publish",u.id,tx);
  const locationIds=Array.isArray(frozen.details.locationIds)?frozen.details.locationIds.filter((id):id is string=>typeof id==="string"):[];
  await tx.delete(schema.contentLocations).where(and(eq(schema.contentLocations.contentSlug,slug),eq(schema.contentLocations.contentKind,contentFamily(s.type)==="articles"?"article":contentFamily(s.type)==="reports"?"report":"research")));
  if(locationIds.length)await tx.insert(schema.contentLocations).values([...new Set(locationIds)].map((locationId,i)=>({contentKind:contentFamily(s.type)==="articles"?"article":contentFamily(s.type)==="reports"?"report":"research",contentSlug:slug,locationId,primary:i===0,confirmed:true})));
  const publicPath=`/${publication.kind==="article"?"articles":publication.kind==="report"?"reports":"research"}/${slug}`;
  const scheduledLabel=at?at.toLocaleString("en-GB",{timeZone:"Asia/Karachi",dateStyle:"long",timeStyle:"short"})+" PKT":null;
  const noteText=note?.trim()?`\n\nEditor’s note:\n${note.trim()}`:"";
  const r=await setStatus(tx,req,s,u,at?"approved":"published",at?"scheduled":"published",(at?`Scheduled for ${scheduledLabel}.`:publicPath)+noteText,true,{publishedPostId:post.id});
  await notifyAuthor(tx,s,at?"publication scheduled":"published",(at?`Your approved submission is scheduled for ${scheduledLabel}.`:`Your submission is now live: ${(process.env.SITE_URL||"").replace(/\/$/,"")}${publicPath}`)+noteText,at?(scheduledLabel??undefined):undefined);
  return r;
}

async function freezeVersion(tx:Tx,s:Sub){
 const frozenAt=new Date(),details=await pinDetailsImages(s.details,frozenAt,tx);
 const [version]=await tx.select({doc:schema.submissionVersions.doc}).from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId,s.id),eq(schema.submissionVersions.version,s.currentVersion))).limit(1);
 await tx.update(schema.submissionVersions).set({frozenAt,doc:await pinImageDocument(version?.doc||null,frozenAt,tx),metadata:snapshotMetadata({...s,details})}).where(and(eq(schema.submissionVersions.submissionId,s.id),eq(schema.submissionVersions.version,s.currentVersion),isNull(schema.submissionVersions.frozenAt)));
}
