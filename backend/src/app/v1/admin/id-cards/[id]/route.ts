import {z} from "zod";
import {api} from "@/server/route";
import {body,ok} from "@/server/http";
import {requireUser} from "@/server/session";
import {limit} from "@/server/rate-limit";
import {CardEdit,editCard,getCard} from "@/server/id-cards";
export const GET=api<{id:string}>(async(req,{params})=>{const user=await requireUser(req,"cards.view");await limit("cards:list:"+user.id,120,60);return ok({card:await getCard(z.uuid().parse(params.id))});});
export const PATCH=api<{id:string}>(async(req,{params})=>{const user=await requireUser(req,"cards.manage");await limit("cards:write:"+user.id,60,60);return ok(await editCard(req,user,z.uuid().parse(params.id),await body(req,CardEdit)));});
