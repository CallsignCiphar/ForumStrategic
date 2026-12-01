import {labelKey,reservedLabel} from '../../../shared/editorial-labels';
import {guardBookedTaxonomyChange} from './ad-taxonomy';
import { createHash } from "node:crypto";
import { eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db,schema } from "@/db/client";
import type { TaxonomyAdmin } from "@psf/contracts";
import { taxonomySnapshot,taxonomyUsage,categoryPath,type TaxonomySnapshot } from "./taxonomy";
import { bad,conflict,notFound } from "./http";
import { lockRoleManagement } from "./role-management";
import { audit } from "./audit";
import { revalidateSite } from "./revalidate";
import type { AuthUser } from "./session";
import { validateTaxonomyMedia } from "./taxonomy-media";
import { saveGalleryCategoryControls } from './gallery-category-controls';

type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Row=typeof schema.taxonomyCategories.$inferSelect;
export const CategoryInput=z.object({
 kind:z.enum(["topic","subtopic","report_category","research_category","gallery_category","content_label"]),parentId:z.uuid().nullable().default(null),
 name:z.string().trim().min(2).max(40),slug:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).min(2).max(80),
 description:z.string().trim().max(280).default(""),heroMediaId:z.uuid().nullable().default(null),iconMediaId:z.uuid().nullable().default(null),
 seoTitle:z.string().trim().max(60).default(""),seoDescription:z.string().trim().max(160).default(""),
 active:z.boolean().default(false),showInNav:z.boolean().default(true),showQuickAccess:z.boolean().default(false),showHomeDesk:z.boolean().default(false),
 showGalleryFilter:z.boolean().optional(),acceptGalleryUploads:z.boolean().optional(),
});
type Input=z.infer<typeof CategoryInput>;
export const Version=z.object({version:z.number().int().positive()});
const current=(t:TaxonomySnapshot,id:string)=>{z.uuid().parse(id);const row=t.byId.get(id);if(!row||row.deletedAt||row.mergedIntoId)throw notFound("Category not found.");return row;};
const changed=(row:Row,version:number)=>{if(row.version!==version)throw conflict("This category changed. Reload it before saving.");};
const token=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
async function invalidate(){const {bustLive}=await import('@/lib/live');bustLive();await revalidateSite(['topics','taxonomy','articles','home','research','featured','coverage','newsroom','gallery']);}
export async function taxonomyAdmin():Promise<TaxonomyAdmin>{const t=await taxonomySnapshot(),usage=await taxonomyUsage(t);return {items:t.rows.filter(r=>!r.deletedAt&&!r.mergedIntoId).map(r=>({...t.present(r),active:r.active,effectiveActive:t.enabled(r),...usage.get(r.id)!}))};}

async function validate(tx:Tx,t:TaxonomySnapshot,input:Input,existing?:Row) {
 if(existing&&existing.kind!==input.kind)throw bad('A category’s type cannot change. Create a category in the correct section.','kind');
 const parent=input.parentId?current(t,input.parentId):null;
 if(input.kind==='subtopic'&&parent?.kind!=='topic')throw bad('Choose a parent topic.','parentId');
 if(input.kind==='report_category'&&parent&&(parent.kind!=='report_category'||parent.parentId))throw bad('Report categories support one sub-level.','parentId');
 if(['topic','research_category','gallery_category','content_label'].includes(input.kind)&&parent)throw bad('This category cannot have a parent.','parentId');
 if(existing&&parent&&(parent.id===existing.id||parent.parentId===existing.id))throw bad('A category cannot be its own ancestor.','parentId');
 if(existing&&existing.parentId!==input.parentId&&t.rows.some(r=>r.parentId===existing.id&&!r.deletedAt&&!r.mergedIntoId))throw bad('Move or merge the child categories before changing this parent.','parentId');
 if(input.active&&parent&&!t.enabled(parent)&&(!existing?.active||input.parentId!==existing.parentId))throw bad('Activate the parent category first.','active');
 if(input.kind==='subtopic'&&input.description.length>120)throw bad('Keep the subtopic description within 120 characters.','description');
 if(input.active&&input.kind==='topic'&&!input.description)throw bad('Add a description before activating the category.','description');
 const path=categoryPath(input,t.rows),reserved=t.byPath.get(path);
 if(reserved&&reserved!==existing?.id)throw conflict('That URL is already used or reserved by an earlier category. Choose another slug.','slug');
 if(t.rows.some(r=>r.id!==existing?.id&&r.kind===input.kind&&r.parentId===input.parentId&&r.name.toLowerCase()===input.name.toLowerCase()))throw conflict('A category with this name already exists in that section.','name');
 if(t.rows.some(r=>r.id!==existing?.id&&r.kind===input.kind&&r.parentId===input.parentId&&r.slug===input.slug))throw conflict('That slug is already used in this section.','slug');
 await validateTaxonomyMedia(tx,input.heroMediaId,'hero');await validateTaxonomyMedia(tx,input.iconMediaId,'icon');
 if(input.active&&['topic','subtopic'].includes(input.kind)){if(!input.iconMediaId)throw bad('Add the category icon before activation.','iconMediaId');if(input.kind==='topic'&&!input.heroMediaId)throw bad('Add the category hero image before activation.','heroMediaId');}
 if(input.kind==='content_label'){if(reservedLabel(input.name)||reservedLabel(input.slug))throw bad('This name is reserved for a report or research publication type.','name');const nameOwner=t.byPath.get('/content-labels/'+labelKey(input.name));if(nameOwner&&nameOwner!==existing?.id)throw conflict('That label name is reserved by an existing or earlier label.','name');}
 if(input.kind==='report_category'&&(labelKey(input.name)==='annual-outlook'||input.slug==='annual-outlook'))throw bad('Use Special Reports for this collection. Annual Outlook is retained only as a historical redirect.','name');
 return {...input,...input.kind==='content_label'?{showInNav:false,heroMediaId:null,iconMediaId:null}:{},...input.kind!=='topic'?{showQuickAccess:false,showHomeDesk:false}:{}};
}

/** Slug changes move slot addresses in place; placement history and audit remain intact. */
async function preservePaths(tx:Tx,before:TaxonomySnapshot) {
 const after=await taxonomySnapshot(tx);const renamed:{from:string;to:string}[]=[];
 for(const row of after.rows.filter(r=>!r.deletedAt&&!r.mergedIntoId)) {
  const old=before.byId.get(row.id),path=categoryPath(row,after.rows);
  const reserved=after.byPath.get(path);if(reserved&&reserved!==row.id)throw conflict('A child URL is already reserved. Change its slug before moving this category.','slug');
  await tx.insert(schema.taxonomyAliases).values({path,categoryId:row.id}).onConflictDoNothing();
  if(row.kind==='content_label'){const namePath='/content-labels/'+labelKey(row.name),owner=after.byPath.get(namePath);if(owner&&owner!==row.id)throw conflict('That label name is already reserved.','name');await tx.insert(schema.taxonomyAliases).values({path:namePath,categoryId:row.id}).onConflictDoNothing();}
  if(old&&categoryPath(old,before.rows)!==path) {
   const oldPath=categoryPath(old,before.rows);let pairs:{from:string;to:string}[]=[];
   if(row.kind==='topic')pairs=['topic_home_featured:','topic_featured:'].map(prefix=>({from:prefix+old.slug,to:prefix+row.slug}));
   if(row.kind==='subtopic')pairs=[{from:'subtopic_featured:'+oldPath.slice(8),to:'subtopic_featured:'+path.slice(8)}];
   if(row.kind==='report_category')pairs=[{from:'report_category_featured:'+oldPath.slice(18),to:'report_category_featured:'+path.slice(18)}];
   renamed.push(...pairs);
  }
 }
 for(const pair of renamed)await tx.update(schema.featuredPlacements).set({slotKey:pair.to,version:sql`${schema.featuredPlacements.version}+1`,updatedAt:new Date()}).where(eq(schema.featuredPlacements.slotKey,pair.from));
 return renamed;
}
export async function saveCategory(req:Request,u:AuthUser,request:Input,id?:string,version?:number) {
 const {showGalleryFilter,acceptGalleryUploads,...input}=request;
 const hasGalleryControls=showGalleryFilter!==undefined||acceptGalleryUploads!==undefined;
 const saved=await db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,u,'taxonomy.manage'),t=await taxonomySnapshot(tx),existing=id?current(t,id):undefined;
  if(hasGalleryControls&&input.kind!=='gallery_category')throw bad('These controls apply only to Gallery categories.','kind');
  if(existing)changed(existing,version!);
  if(existing&&existing.parentId!==input.parentId){await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-ad-booking'))`);await guardBookedTaxonomyChange(tx,t,[existing.id],input.parentId?[input.parentId]:[]);}
  const values=await validate(tx,t,input,existing);
  const [row]=existing?await tx.update(schema.taxonomyCategories).set({...values,version:existing.version+1,updatedBy:actor.id,updatedAt:new Date()}).where(eq(schema.taxonomyCategories.id,existing.id)).returning():await tx.insert(schema.taxonomyCategories).values({...values,sortOrder:t.rows.filter(r=>r.kind===input.kind&&r.parentId===input.parentId).length,createdBy:actor.id,updatedBy:actor.id}).returning();
  const galleryControls=hasGalleryControls?await saveGalleryCategoryControls(tx,row.id,row.version,actor.id,{showGalleryFilter,acceptGalleryUploads}):undefined;
  const paths=await preservePaths(tx,t);
  await audit(req,actor,existing?'taxonomy.updated':'taxonomy.created',{type:'category',id:row.id},existing?{...existing,...(hasGalleryControls?{showGalleryFilter:t.present(existing).showGalleryFilter,acceptGalleryUploads:t.present(existing).acceptGalleryUploads}:{})}:null,{...row,...galleryControls,renamedSlots:paths},tx);return row.id;
 });await invalidate();const t=await taxonomySnapshot();return t.present(t.byId.get(saved)!);
}
export async function reorderCategories(req:Request,u:AuthUser,entries:{id:string;version:number}[]) {
 await db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,u,'taxonomy.manage'),t=await taxonomySnapshot(tx),rows=entries.map(e=>{const r=current(t,e.id);changed(r,e.version);return r;});
  if(!rows.length||new Set(entries.map(e=>e.id)).size!==entries.length)throw bad('Provide each category once.');
  const first=rows[0],siblings=t.rows.filter(r=>r.kind===first.kind&&r.parentId===first.parentId&&!r.deletedAt&&!r.mergedIntoId);
  if(rows.length!==siblings.length||rows.some(r=>r.kind!==first.kind||r.parentId!==first.parentId))throw conflict('The category list changed. Reload it before reordering.');
  for(const [i,r] of rows.entries())await tx.update(schema.taxonomyCategories).set({sortOrder:i,version:r.version+1,updatedBy:actor.id,updatedAt:new Date()}).where(eq(schema.taxonomyCategories.id,r.id));
  await audit(req,actor,'taxonomy.reordered',{type:'category_group',id:first.parentId||first.kind},siblings.map(r=>r.id),entries.map(e=>e.id),tx);
 });await invalidate();
}
export async function deleteCategory(req:Request,u:AuthUser,id:string,version:number) {
 await db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,u,'taxonomy.manage'),t=await taxonomySnapshot(tx),row=current(t,id);changed(row,version);
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-ad-booking'))`);await guardBookedTaxonomyChange(tx,t,[id]);
  const usage=await taxonomyUsage(t,tx);
  if(usage.get(id)?.contentCount||t.rows.some(r=>r.parentId===id&&!r.deletedAt&&!r.mergedIntoId))throw conflict('This category contains content or child categories. Deactivate it or merge it instead.');
  await tx.update(schema.taxonomyCategories).set({active:false,deletedAt:new Date(),version:row.version+1,updatedBy:actor.id,updatedAt:new Date()}).where(eq(schema.taxonomyCategories.id,id));
  await audit(req,actor,'taxonomy.deleted',{type:'category',id},row,{retainedUrl:categoryPath(row,t.rows)},tx);
 });await invalidate();
}
async function mergePlan(tx:Pick<typeof db,'select'>,sourceId:string,targetId:string) {
 const t=await taxonomySnapshot(tx),source=current(t,sourceId),target=current(t,targetId);
 if(source.id===target.id||source.kind!==target.kind||target.parentId===source.id)throw bad('Choose a different category of the same type.','targetId');
 if(!t.enabled(target))throw bad('Choose an active destination category.','targetId');
 const children=t.rows.filter(r=>r.parentId===source.id&&!r.deletedAt&&!r.mergedIntoId);
 await guardBookedTaxonomyChange(tx,t,[source.id,target.id]);
 if(children.length&&target.parentId)throw bad('Choose a top-level destination for a category with children.','targetId');
 const usage=await taxonomyUsage(t,tx);
 const slots=await tx.select().from(schema.featuredPlacements).where(isNull(schema.featuredPlacements.endedAt));
 const sourceKeys=[source,...children].flatMap(r=>r.kind==='topic'?['topic_home_featured:'+r.slug,'topic_featured:'+r.slug]:r.kind==='subtopic'?['subtopic_featured:'+categoryPath(r,t.rows).slice(8)]:r.kind==='report_category'?['report_category_featured:'+categoryPath(r,t.rows).slice(18)]:[]);
 const affected=slots.filter(s=>sourceKeys.includes(s.slotKey));
 const targetChildren=t.rows.filter(r=>r.parentId===target.id);
 const childPlan=children.map(child=>{
  const same=targetChildren.find(r=>r.slug===child.slug&&!r.deletedAt&&!r.mergedIntoId);
  if(same&&!t.enabled(same))throw conflict('Activate the matching destination subcategory before merging.','targetId');
  if(!same&&targetChildren.some(r=>r.slug===child.slug||r.name.toLowerCase()===child.name.toLowerCase()))throw conflict('A destination subcategory reserves this name or URL. Rename or merge that subcategory first.','targetId');
  const path=categoryPath({...child,parentId:target.id},t.rows),reserved=t.byPath.get(path);
  if(!same&&reserved&&reserved!==child.id)throw conflict('A destination subcategory URL is reserved. Rename the source subcategory before merging.','targetId');
  return {id:child.id,name:child.name,mergeInto:same?.id||null};
 });
 const evidence={sourceVersion:source.version,targetVersion:target.version,children:children.map(r=>[r.id,r.version]),targetChildren:targetChildren.map(r=>[r.id,r.version]),childPlan,count:usage.get(sourceId)?.contentCount||0,placements:affected.map(r=>[r.id,r.version])};
 return {t,source,target,children,affected,public:{source:t.present(source),target:t.present(target),contentCount:evidence.count,placementsEnding:affected.length,children:childPlan,token:token(evidence)}};
}
export async function categoryMergePlan(source:string,target:string){return (await mergePlan(db,source,target)).public;}
export async function mergeCategories(req:Request,u:AuthUser,sourceId:string,targetId:string,confirmation:string) {
 await db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,u,'taxonomy.manage');await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-ad-booking'))`);const plan=await mergePlan(tx,sourceId,targetId);
  if(plan.public.token!==confirmation)throw conflict('The content or category changed. Review the merge again.');
  const stamp={updatedBy:actor.id,updatedAt:new Date()};
  if(plan.source.kind==='gallery_category')await tx.update(schema.galleryPhotos).set({categoryId:targetId,version:sql`${schema.galleryPhotos.version}+1`,updatedAt:new Date()}).where(eq(schema.galleryPhotos.categoryId,sourceId));
  for(const child of plan.children) {
   const same=plan.public.children.find(p=>p.id===child.id)?.mergeInto;
   const values=same?{mergedIntoId:same,active:false}:{parentId:plan.target.id};
   await tx.update(schema.taxonomyCategories).set({...values,...stamp,version:child.version+1}).where(eq(schema.taxonomyCategories.id,child.id));
  }
  await tx.update(schema.taxonomyCategories).set({version:plan.target.version+1,...stamp}).where(eq(schema.taxonomyCategories.id,targetId));
  await tx.update(schema.taxonomyCategories).set({mergedIntoId:targetId,active:false,version:plan.source.version+1,...stamp}).where(eq(schema.taxonomyCategories.id,sourceId));
  if(plan.affected.length)await tx.update(schema.featuredPlacements).set({state:'ended',endedAt:new Date(),endReason:'taxonomy_merged',version:sql`${schema.featuredPlacements.version}+1`,...stamp}).where(inArray(schema.featuredPlacements.id,plan.affected.map(p=>p.id)));
  await preservePaths(tx,plan.t);
  await audit(req,actor,'taxonomy.merged',{type:'category',id:sourceId},{source:plan.source,target:plan.target},{targetId,children:plan.public.children,placementsEnded:plan.affected.map(p=>p.id),contentCount:plan.public.contentCount},tx);
 });await invalidate();
}
