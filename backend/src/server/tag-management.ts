import {TablePageSize,LIST_EXPORT_ROW_LIMIT} from './list-controls';
import {createHash} from 'node:crypto';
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
export async function tagsAdmin(p:URLSearchParams,exportAll=false){const t=await tagSnapshot(),all=await tagUsage(t),q=(p.get('q')||'').slice(0,80).toLowerCase(),sort=p.get('sort')==='name'?'name':'usage';const items=all.filter(i=>i.name.toLowerCase().includes(q)).sort((a,b)=>(sort==='usage'?b.contentCount-a.contentCount:0)||a.name.localeCompare(b.name)||a.id.localeCompare(b.id)),pageSize=exportAll?(LIST_EXPORT_ROW_LIMIT+1):TablePageSize.parse(p.get('pageSize')??undefined),pageCount=Math.max(1,Math.ceil(items.length/pageSize)),page=Math.min(pageCount,Math.max(1,Math.floor(Number(p.get('page')))||1));return{items:items.slice((page-1)*pageSize,page*pageSize).map(view),total:items.length,page,pageSize,pageCount};}
async function materialize(tx:Tx,tag:TagUsage,actor:string){if(tag.stored)return;await tx.insert(schema.taxonomyTags).values({id:tag.id,key:tag.key,name:tag.name,createdBy:actor,updatedBy:actor});await tx.insert(schema.taxonomyTagAliases).values({key:tag.key,tagId:tag.id});}
async function invalidate(){const {bustLive}=await import('@/lib/live');bustLive();await revalidateSite(['taxonomy','topics','articles','home','research','featured','coverage']);}
export async function renameTag(req:Request,user:AuthUser,id:string,version:number,name:string){
 name=tagName(z.string().trim().min(1).max(40).parse(name));
 await db.transaction(async tx=>{const actor=await lockRoleManagement(tx,user,'taxonomy.manage'),t=await tagSnapshot(tx),items=await tagUsage(t,tx),source=find(items,id);if(source.version!==version)throw conflict('This tag changed. Reload the list before saving.');const key=tagKey(name),reserved=t.byKey.get(key),other=items.find(i=>i.key===key&&i.id!==id);if(reserved&&reserved!==id||other)throw conflict('That tag already exists or is reserved. Merge with the existing tag instead.','name');await materialize(tx,source,actor.id);await tx.update(schema.taxonomyTags).set({key,name,version:Math.max(1,source.version)+1,updatedBy:actor.id,updatedAt:new Date()}).where(eq(schema.taxonomyTags.id,id));await tx.insert(schema.taxonomyTagAliases).values({key,tagId:id}).onConflictDoNothing();await audit(req,actor,'taxonomy.tag_renamed',{type:'tag',id},{name:source.name},{name},tx);});await invalidate();
}
async function plan(executor:Pick<typeof db,'select'>,id:string,targetId?:string){const t=await tagSnapshot(executor),items=await tagUsage(t,executor),source=find(items,id),target=targetId?find(items,targetId):undefined;if(target?.id===source.id)throw bad('Choose another destination tag.','targetId');const token=createHash('sha256').update(JSON.stringify({source:view(source),target:target?view(target):null})).digest('hex');return{t,source,target,public:{source:view(source),target:target?view(target):null,token}};}
export async function tagPlan(id:string,target?:string){return(await plan(db,id,target)).public;}
export async function changeTag(req:Request,user:AuthUser,id:string,token:string,targetId?:string){await db.transaction(async tx=>{const actor=await lockRoleManagement(tx,user,'taxonomy.manage'),p=await plan(tx,id,targetId);if(token!==p.public.token)throw conflict('This tag or its usage changed. Review the action again.');await materialize(tx,p.source,actor.id);const stamp={updatedBy:actor.id,updatedAt:new Date()};if(p.target){await materialize(tx,p.target,actor.id);await tx.update(schema.taxonomyTags).set({...stamp,version:Math.max(1,p.target.version)+1}).where(eq(schema.taxonomyTags.id,p.target.id));}await tx.update(schema.taxonomyTags).set({...stamp,version:Math.max(1,p.source.version)+1,...p.target?{mergedIntoId:p.target.id}:{deletedAt:new Date()}}).where(eq(schema.taxonomyTags.id,id));await audit(req,actor,p.target?'taxonomy.tag_merged':'taxonomy.tag_deleted',{type:'tag',id},view(p.source),p.target?{targetId:p.target.id,targetName:p.target.name}:{removedFromItems:p.source.contentCount},tx);});await invalidate();}
