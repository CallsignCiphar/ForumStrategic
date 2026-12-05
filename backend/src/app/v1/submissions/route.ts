import {validateArticleLabel} from "@/server/content-labels";
import {AUTHORING_MODEL} from '../../../../../shared/authoring-rules';
import {researchEnabled,requireResearchEnabled,isResearchType} from "@/server/research-module";
import {dateBound,readsRange} from '@/server/content-management';
import {readCountSql} from "@/server/readership";
import {validateAuthoringFields} from "@/server/submission-document";
import {checkManagedCoauthors} from "@/server/coauthors";
import { taxonomySnapshot, classificationSql, contentLabelSql } from "@/server/taxonomy";
import { displayedSubmissionStatusSql } from "@/server/submission-publication-state";
import { isSuperAdmin } from "@/server/publication-authors";
import { and, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db/client";
import { intParam } from "@/lib/http";
import type { Permission } from "@/server/permissions";
import { audit } from "@/server/audit";
import { bad, body, forbidden, ok } from "@/server/http";
import { lockRoleManagement } from "@/server/role-management";
import { limit } from "@/server/rate-limit";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import {reportSummaryText} from "@/server/report-summary";
import { SubmissionDetails, parseDocument, snapshotMetadata, validateClassification, validateSectionCategory, validateSubmissionMedia } from "@/server/submission-document";
import { canSubmitType } from "@/server/workflow";
import { nextSubmissionReference } from "@/server/submission-reference";

const Draft = z.object({
  draftId:z.uuid().optional(),
  type: z.string().trim().min(2).max(40),
  title: z.string().trim().min(1, "Give your draft a title.").max(220),
  abstract: z.string().trim().max(5000).default(""),
  areaTopic: z.string().trim().max(80),
  areaSub: z.string().trim().max(80).nullable().optional(),
  keywords: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  callSlug: z.string().trim().max(80).nullable().optional(),
  body: z.string().max(120_000).default(""),
  coverNote: z.string().trim().max(5000).optional(),
  doc: z.unknown().optional(), details: SubmissionDetails.default({}),
});

// Postgres array literal: the order a paper moves through, used by the "Stage" sort.
const STAGE_ORDER="{draft,submitted,desk_review,in_review,under_review,returned_formatting,revisions_requested,minor_edits,editor_decision,awaiting_approval,approved,scheduled,published,retracted,inactive,pending_reactivation,unpublished,rejected,withdrawn,deleted,removed_ban}";

/**
 * GET /v1/submissions — authors see their own; staff (pipeline.view) see all with ?scope=all.
 * POST /v1/submissions — create a draft.
 */
export const GET=api(async req=>{
 const u=await requireUser(req),p=new URL(req.url).searchParams,s=schema.submissions,conditions:SQL[]=[];
 if([...p.keys()].some(key=>p.getAll(key).length>1))throw bad('Use one value per submission filter.');
 if(p.has('scope')&&!['own','all'].includes(p.get('scope')!))throw bad('Choose a valid submission scope.');
 if(p.has('pageSize')&&!['25','50','100'].includes(p.get('pageSize')!))throw bad('Choose 25, 50 or 100 rows per page.','pageSize');
 if(p.has('page')&&(!/^[1-9]\d{0,5}$/.test(p.get('page')!)||Number(p.get('page'))>100000))throw bad('Choose a valid page number.','page');
 let scopePermission:Permission|undefined;
 if(!isSuperAdmin(u))conditions.push(sql`${s.status} <> 'removed_ban'`);
 const requestedStates=p.get("status")?.split(",");
 const includeDeleted=requestedStates?.includes("deleted");
 const excludeDeleted=sql`${displayedSubmissionStatusSql} <> 'deleted'`;
 if(!includeDeleted)conditions.push(excludeDeleted);
 const taxonomy=await taxonomySnapshot(),classification=classificationSql(taxonomy,s.areaTopic,s.areaSub);
 if(p.get("scope")!=="all"&&!await researchEnabled())conditions.push(sql`${s.type} not in ('Research paper','Policy brief','Emerging Scholars')`);
 const family=p.get("family");if(family&&!["articles","reports","research"].includes(family))throw bad("Choose a valid content family.");
 if(p.get("scope")==="all"&&u.permissions.has("research.review"))throw forbidden("Reviewer access is limited to assigned submissions.");
 if(p.get("scope")==="all"){scopePermission=family&&u.permissions.has(`${family}.view_all` as Permission)?`${family}.view_all` as Permission:"pipeline.view";await requireUser(req,scopePermission);}else conditions.push(eq(s.authorId,u.id));
 const familySql=sql`case when ${s.type} in ('Research paper','Policy brief','Emerging Scholars') then 'research' when ${s.type} in ('Report','OSINT report') then 'reports' else 'articles' end`;
 if(family)conditions.push(sql`${familySql}=${family}`);
 const q=(p.get("q")||"").trim().slice(0,100).replace(/[\%_]/g,"\\$&");
 if(q){
  const names=db.select({id:schema.users.id}).from(schema.users).where(ilike(schema.users.name,`%${q}%`));
  const identities=family!=="research"||u.permissions.has("research.see_identities");
  const authorMatch=u.permissions.has("research.see_identities")?inArray(s.authorId,names):and(sql`${familySql} <> 'research'`,inArray(s.authorId,names));
  conditions.push(or(ilike(s.title,`%${q}%`),ilike(s.code,`%${q}%`),...(identities?[authorMatch]:[]))!);
 }
 if(p.get("type"))conditions.push(sql`${contentLabelSql(taxonomy,s.type)}=${taxonomy.labelName(z.string().trim().min(2).max(40).parse(p.get("type")))}`);
 if(p.get("editor")){const editor=p.get("editor");conditions.push(editor==="unassigned"?sql`${s.editorId} is null`:eq(s.editorId,z.uuid().parse(editor)));}
 if(p.get("topic"))conditions.push(sql`${classification.topic} = ${taxonomy.classification(p.get("topic")!).slug}`);
 if(p.get('subtopic')){const c=taxonomy.classification(p.get('topic')||'',p.get('subtopic'));conditions.push(sql`${classification.subtopic}=${c.subtopic?.slug||p.get('subtopic')}`);}
 const categoryPrefix='/reports/category/';
 if(p.get('category')){
  const category=taxonomy.section('report',p.get('category'));
  if(family!=='reports'||category?.kind!=='report_category')throw bad('Choose a valid report category.','category');
  const codes=new Set([taxonomy.present(category).path.slice(categoryPrefix.length),...taxonomy.aliases.filter(a=>a.path.startsWith(categoryPrefix)&&taxonomy.canonical(a.categoryId)?.id===category.id).map(a=>a.path.slice(categoryPrefix.length))]);
  conditions.push(inArray(sql<string>`${s.details}->>'reportCategory'`,[...codes]));
 }
 for(const [key,end] of [['from',false],['to',true]] as const){const value=dateBound(p.get(key),key,end);if(value)conditions.push(end?sql`${s.updatedAt}<${value}::timestamptz`:sql`${s.updatedAt}>=${value}::timestamptz`);}
 if(p.get('from')&&p.get('to')&&p.get('from')!>p.get('to')!)throw bad('The end date must be on or after the start date.','to');
 const range=readsRange(p),reads=readCountSql(sql`${s.publishedPostId}`);if(range.min!==undefined)conditions.push(sql`${reads}>=${range.min}`);if(range.max!==undefined)conditions.push(sql`${reads}<=${range.max}`);
 const countConditions=p.get("scope")==="all"?conditions:conditions.filter(condition=>condition!==excludeDeleted);
 const counts=await db.select({status:displayedSubmissionStatusSql,count:sql<number>`count(*)::int`}).from(s).where(and(...countConditions)).groupBy(displayedSubmissionStatusSql);
 if(p.get("status")){const states=z.array(z.enum([...schema.submissionStatusEnum.enumValues,"scheduled","unpublished","deleted","under_review","retracted","inactive","pending_reactivation"])).parse(p.get("status")!.split(","));conditions.push(inArray(displayedSubmissionStatusSql,states));}
 else if(p.get("scope")==="all"&&!family)conditions.push(inArray(s.status,["submitted","desk_review","in_review","revisions_requested","returned_formatting","minor_edits","editor_decision","awaiting_approval","approved"]));
 const [{total}]=await db.select({total:sql<number>`count(*)::int`}).from(s).where(and(...conditions));
 const pageSize=p.has("pageSize")?Number(p.get("pageSize")):p.has("page")?25:200,pageCount=Math.max(1,Math.ceil(total/pageSize)),page=Math.min(pageCount,intParam(p.get("page"),1,1,100000));
 const editor=alias(schema.users,"handling_editor");
 const oldest=p.get("scope")==="all"&&!!p.get("status")&&p.get("status")!.split(",").every(status=>["submitted","desk_review","in_review"].includes(status));
 const sort=z.enum(['updated','published','reads','submitted','title','stage']).parse(p.get('sort')||(oldest?'submitted':'updated')),direction=z.enum(['asc','desc']).parse(p.get('direction')||(oldest?'asc':'desc'));
 const sortColumn={updated:s.updatedAt,published:schema.posts.publishedAt,reads,submitted:s.submittedAt,title:sql`lower(${s.title})`,stage:sql`array_position(${STAGE_ORDER}::text[],${displayedSubmissionStatusSql})`}[sort],order=direction==='asc'?sql`asc`:sql`desc`;
 const rows=await db.select({reads:readCountSql(sql`${s.publishedPostId}`),s,displayStatus:displayedSubmissionStatusSql,author:schema.users.name,editorName:editor.name,publishedAt:schema.posts.publishedAt,publishedSlug:schema.posts.slug}).from(s).innerJoin(schema.users,eq(schema.users.id,s.authorId)).leftJoin(editor,eq(editor.id,s.editorId)).leftJoin(schema.posts,eq(schema.posts.id,s.publishedPostId)).where(and(...conditions)).orderBy(sql`${sortColumn} ${order} nulls last`,sql`${s.id} ${order}`).limit(pageSize).offset((page-1)*pageSize);
 const ids=rows.map(r=>r.s.id),reviews=ids.length?await db.select({sid:schema.reviewAssignments.submissionId,version:schema.reviewAssignments.version,status:schema.reviewAssignments.status,reassignmentReason:schema.reviewAssignments.reassignmentReason}).from(schema.reviewAssignments).where(inArray(schema.reviewAssignments.submissionId,ids)):[];
 const fresh=await requireUser(req,scopePermission);
 if([...u.permissions].some(permission=>!fresh.permissions.has(permission))||isSuperAdmin(u)&&!isSuperAdmin(fresh)||p.get('scope')==='all'&&fresh.permissions.has('research.review'))throw forbidden('Your access changed. Reload this workspace before continuing.');
 return ok({page,pageCount,pageSize,total,counts,sort,direction,submissions:rows.map(({s,reads,displayStatus,author,editorName,publishedAt,publishedSlug})=>{
  const category=typeof s.details.reportCategory==='string'?taxonomy.section('report',s.details.reportCategory):undefined;
  const classificationRef=taxonomy.classification(s.areaTopic,s.areaSub);
  return {reads:Number(reads),id:s.id,code:s.code,type:taxonomy.labelName(s.type),title:s.title,status:displayStatus,areaTopic:classificationRef.slug,areaSub:classificationRef.subtopic?.slug||s.areaSub,reportCategory:category?.kind==='report_category'?category.name:null,currentVersion:s.currentVersion,editRevision:s.editRevision,submittedAt:s.submittedAt,updatedAt:s.updatedAt,publishedAt,publishedSlug,publishedPostId:s.publishedPostId,editorId:s.editorId,editorName:p.get("scope")==="all"?editorName:undefined,author:s.authorId===u.id||!["Research paper","Policy brief","Emerging Scholars"].includes(s.type)||u.permissions.has("research.see_identities")?author:null,reviews:{...(p.get("scope")==="all"?{reassignmentNeeded:reviews.filter(r=>r.sid===s.id&&r.version===s.currentVersion&&["invited","accepted","cancelled"].includes(r.status)&&r.reassignmentReason).length}:{}),total:reviews.filter(r=>r.sid===s.id&&r.version===s.currentVersion&&!["cancelled","declined"].includes(r.status)).length,done:reviews.filter(r=>r.sid===s.id&&r.version===s.currentVersion&&r.status==="submitted").length}};
 })});
});

export const POST = api(async (req) => {
  const u = await requireUser(req, "submission.create");
  if (!u.emailVerified) throw forbidden("Confirm your email address before submitting — check your inbox or resend the link from Account.");
  await limit(`submission:create:${u.id}`, 20, 86400);
  const d = await body(req, Draft);
  if(isResearchType(d.type))await requireResearchEnabled();
  checkManagedCoauthors(d.type,d.details,{},true);validateAuthoringFields(d.type,d.details,true);
  if (!canSubmitType(u, d.type)) throw forbidden("Your contributor role does not allow this submission type.");

  d.abstract=reportSummaryText(d.type,d.abstract,d.details);
  const rich = d.doc === undefined ? null : parseDocument(d.doc);
  const s = await db.transaction(async (tx) => {
    const current=await lockRoleManagement(tx,u,"submission.create");await validateArticleLabel(d.type,tx);
    if(isResearchType(d.type))await requireResearchEnabled(tx);
    await validateClassification(d.areaTopic,d.areaSub,tx);await validateSectionCategory(d.type,d.details,tx);
    await validateSubmissionMedia(u.id,rich?.doc,d.details,tx,undefined,d.type);if(!canSubmitType(current,d.type))throw forbidden("Your contributor access has changed.");
    if(d.draftId){await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${d.draftId}))`);const [existing]=await tx.select().from(schema.submissions).where(eq(schema.submissions.id,d.draftId));if(existing){if(existing.authorId!==u.id)throw forbidden();return existing;}}
    // Reuse the existing atomic sequence; references never renumber an older submission.
    const code=await nextSubmissionReference(tx,d.type);
    const [s] = await tx.insert(schema.submissions).values({
      id:d.draftId, reviewModel:"academic_psf",authorId: u.id, type: d.type, title: d.title, abstract: d.abstract, areaTopic: d.areaTopic, areaSub: d.areaSub ?? null,
      keywords: d.keywords, details: {...d.details,authoringModel:AUTHORING_MODEL}, callSlug: d.callSlug ?? null, code,
    }).returning();
    await tx.insert(schema.submissionVersions).values({ submissionId: s.id, version: 1, body: rich?.body ?? d.body, doc: rich?.doc, metadata: snapshotMetadata(s), coverNote: d.coverNote });
    await tx.insert(schema.submissionEvents).values({ submissionId: s.id, actorId: u.id, kind: "created" });
    return s;
  });
  await audit(req, u, "submission.created", { type: "submission", id: s.id }, undefined, { code: s.code, title: s.title });
  return ok({ submission: { id: s.id, code: s.code, editRevision: s.editRevision } }, { status: 201 });
});
