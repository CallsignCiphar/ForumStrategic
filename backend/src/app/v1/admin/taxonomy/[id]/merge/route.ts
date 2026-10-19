import {z} from "zod";
import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {body,ok} from "@/server/http";
import {categoryMergePlan,mergeCategories} from "@/server/taxonomy-management";
export const GET=api<{id:string}>(async(req,{params})=>{await requireUser(req,"taxonomy.manage");const target=z.uuid().parse(new URL(req.url).searchParams.get("target"));return ok(await categoryMergePlan(params.id,target));});
export const POST=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req,"taxonomy.manage"),data=await body(req,z.object({targetId:z.uuid(),token:z.string().length(64)}));await mergeCategories(req,u,params.id,data.targetId,data.token);return ok({ok:true});});
