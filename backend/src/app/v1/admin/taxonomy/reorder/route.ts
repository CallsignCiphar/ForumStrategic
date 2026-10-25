import {z} from "zod";
import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {body,ok} from "@/server/http";
import {reorderCategories} from "@/server/taxonomy-management";
export const POST=api(async req=>{const u=await requireUser(req,"taxonomy.manage"),data=await body(req,z.object({items:z.array(z.object({id:z.uuid(),version:z.number().int().positive()})).min(1).max(200)}));await reorderCategories(req,u,data.items);return ok({ok:true});});
