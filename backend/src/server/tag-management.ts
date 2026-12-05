import {TablePageSize,LIST_EXPORT_ROW_LIMIT} from './list-controls';
import {createHash, randomUUID} from 'node:crypto';
import {eq} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {tagKey,tagName,tagSnapshot,tagUsage,type TagUsage} from './taxonomy-tags';
import {bad,conflict,notFound} from './http';
import {lockRoleManagement} from './role-management';
import {audit} from './audit';
import {revalidateSite} from './revalidate';
import type {AuthUser} from './session';
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
const view=({id,name,version,contentCount,publishedCount}:TagUsage)=>({id,name,version,contentCount,publishedCount});
const find=(items:TagUsage[],id:string)=>{const row=items.find(i=>i.id===z.uuid().parse(id));if(!row)throw notFound('Tag not found.');return row;};
export async function tagsAdmin(p:URLSearchParams,exportAll=false){const t=await tagSnapshot(),all=await tagUsage(t),q=(p.get('q')||'').slice(0,80).toLowerCase(),sort=['name','newest'].includes(p.get('sort')||'')?p.get('sort'):'usage',usage=p.get('usage'),made=(i:TagUsage)=>i.createdAt?.getTime()||0;const items=all.filter(i=>i.name.toLowerCase().includes(q)&&(usage!=='unused'||i.contentCount===0)&&(usage!=='used'||i.contentCount>0)).sort((a,b)=>(sort==='usage'?b.contentCount-a.contentCount:sort==='newest'?made(b)-made(a):0)||a.name.localeCompare(b.name)||a.id.localeCompare(b.id)),pageSize=exportAll?(LIST_EXPORT_ROW_LIMIT+1):TablePageSize.parse(p.get('pageSize')??undefined),pageCount=Math.max(1,Math.ceil(items.length/pageSize)),page=Math.min(pageCount,Math.max(1,Math.floor(Number(p.get('page')))||1));return{items:items.slice((page-1)*pageSize,page*pageSize).map(i=>({...view(i),slug:i.key.replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,''),createdAt:i.createdAt?.toISOString()||null})),total:items.length,page,pageSize,pageCount};}
async function materialize(tx:Tx,tag:TagUsage,actor:string){if(tag.stored)return;await tx.insert(schema.taxonomyTags).values({id:tag.id,key:tag.key,name:tag.name,createdBy:actor,updatedBy:actor});await tx.insert(schema.taxonomyTagAliases).values({key:tag.key,tagId:tag.id});}
async function invalidate(){const {bustLive}=await import('@/lib/live');bustLive();await revalidateSite(['taxonomy','topics','articles','home','research','featured','coverage']);}
export const CreateTag=z.object({name:z.string().trim().min(1).max(40).refine(value=>!/[\u0000-\u001f\u007f]/.test(value),'Use a single line of plain text.')}).strict();
export async function createTag(req:Request,user:AuthUser,input:z.infer<typeof CreateTag>){
 const name=tagName(input.name),key=tagKey(name),id=randomUUID();
 await db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,user,'taxonomy.manage'),snapshot=await tagSnapshot(tx),usage=await tagUsage(snapshot,tx);
  if(snapshot.byKey.has(key)||usage.some(tag=>tag.key===key))throw conflict('That tag already exists or its name is reserved.','name');
  await materialize(tx,{id,key,name,stored:false,version:1,contentCount:0,publishedCount:0,createdAt:null},actor.id);
  await audit(req,actor,'taxonomy.tag_created',{type:'tag',id},null,{name},tx);
 });
 await invalidate();
 return {id,name};
}
export async function renameTag(req:Request,user:AuthUser,id:string,version:number,name:string){
 name=tagName(z.string().trim().min(1).max(40).parse(name));
 await db.transaction(async tx=>{const actor=await lockRoleManagement(tx,user,'taxonomy.manage'),t=await tagSnapshot(tx),items=await tagUsage(t,tx),source=find(items,id);if(source.version!==version)throw conflict('This tag changed. Reload the list before saving.');const key=tagKey(name),reserved=t.byKey.get(key),other=items.find(i=>i.key===key&&i.id!==id);if(reserved&&reserved!==id||other)throw conflict('That tag already exists or is reserved. Merge with the existing tag instead.','name');await materialize(tx,source,actor.id);await tx.update(schema.taxonomyTags).set({key,name,version:Math.max(1,source.version)+1,updatedBy:actor.id,updatedAt:new Date()}).where(eq(schema.taxonomyTags.id,id));await tx.insert(schema.taxonomyTagAliases).values({key,tagId:id}).onConflictDoNothing();await audit(req,actor,'taxonomy.tag_renamed',{type:'tag',id},{name:source.name},{name},tx);});await invalidate();
}
async function plan(executor:Pick<typeof db,'select'>,id:string,targetId?:string){const t=await tagSnapshot(executor),items=await tagUsage(t,executor),source=find(items,id),target=targetId?find(items,targetId):undefined;if(target?.id===source.id)throw bad('Choose another destination tag.','targetId');const token=createHash('sha256').update(JSON.stringify({source:view(source),target:target?view(target):null})).digest('hex');return{t,source,target,public:{source:view(source),target:target?view(target):null,token}};}
export async function tagPlan(id:string,target?:string){return(await plan(db,id,target)).public;}

async function applyTagChange(tx:Tx,req:Request,actor:AuthUser,sources:TagUsage[],target?:TagUsage){
 const stamp={updatedBy:actor.id,updatedAt:new Date()};
 if(target){
  await materialize(tx,target,actor.id);
  await tx.update(schema.taxonomyTags).set({...stamp,version:Math.max(1,target.version)+1}).where(eq(schema.taxonomyTags.id,target.id));
 }
 for(const source of sources){
  await materialize(tx,source,actor.id);
  await tx.update(schema.taxonomyTags).set({...stamp,version:Math.max(1,source.version)+1,...target?{mergedIntoId:target.id}:{deletedAt:stamp.updatedAt}}).where(eq(schema.taxonomyTags.id,source.id));
  await audit(req,actor,target?'taxonomy.tag_merged':'taxonomy.tag_deleted',{type:'tag',id:source.id},view(source),target?{targetId:target.id,targetName:target.name}:{removedFromItems:source.contentCount},tx);
 }
}

export async function changeTag(req:Request,user:AuthUser,id:string,token:string,targetId?:string){
 await db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,user,'taxonomy.manage'),p=await plan(tx,id,targetId);
  if(token!==p.public.token)throw conflict('This tag or its usage changed. Review the action again.');
  await applyTagChange(tx,req,actor,[p.source],p.target);
 });
 await invalidate();
}

const BulkFields={sourceIds:z.array(z.uuid()).min(2).max(100).refine(ids=>new Set(ids).size===ids.length,'Select each source tag once.'),targetId:z.uuid()};
export const BulkTagAction=z.discriminatedUnion('action',[
 z.object({...BulkFields,action:z.literal('review')}).strict(),
 z.object({...BulkFields,action:z.literal('merge'),token:z.string().length(64)}).strict(),
]);

async function bulkPlan(executor:Pick<typeof db,'select'>,sourceIds:string[],targetId:string){
 if(sourceIds.includes(targetId))throw bad('Choose a destination outside the selected tags.','targetId');
 const snapshot=await tagSnapshot(executor),usage=await tagUsage(snapshot,executor);
 const target=find(usage,targetId),sources=[...sourceIds].sort().map(id=>find(usage,id));
 const details={sources:sources.map(view),target:view(target)};
 const token=createHash('sha256').update(JSON.stringify(details)).digest('hex');
 return {sources,target,public:{...details,token}};
}

export async function bulkTagChange(req:Request,user:AuthUser,input:z.infer<typeof BulkTagAction>){
 if(input.action==='review')return (await bulkPlan(db,input.sourceIds,input.targetId)).public;
 await db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,user,'taxonomy.manage'),p=await bulkPlan(tx,input.sourceIds,input.targetId);
  if(input.token!==p.public.token)throw conflict('One or more tags changed. Review the merge again.');
  await applyTagChange(tx,req,actor,p.sources,p.target);
 });
 await invalidate();
 return {merged:input.sourceIds.length};
}
