import {z} from 'zod';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body,ok} from '@/server/http';
import {tagPlan,renameTag,changeTag} from '@/server/tag-management';
export const GET=api<{id:string}>(async(req,{params})=>{await requireUser(req,'taxonomy.manage');const target=new URL(req.url).searchParams.get('target');return ok(await tagPlan(z.uuid().parse(params.id),target?z.uuid().parse(target):undefined));});
export const PATCH=api<{id:string}>(async(req,{params})=>{const user=await requireUser(req,'taxonomy.manage'),d=await body(req,z.object({name:z.string().trim().min(1).max(40),version:z.number().int().min(0)}));await renameTag(req,user,params.id,d.version,d.name);return ok({ok:true});});
export const POST=api<{id:string}>(async(req,{params})=>{const user=await requireUser(req,'taxonomy.manage'),d=await body(req,z.object({targetId:z.uuid(),token:z.string().length(64)}));await changeTag(req,user,params.id,d.token,d.targetId);return ok({ok:true});});
export const DELETE=api<{id:string}>(async(req,{params})=>{const user=await requireUser(req,'taxonomy.manage'),d=await body(req,z.object({token:z.string().length(64)}));await changeTag(req,user,params.id,d.token);return ok({ok:true});});
