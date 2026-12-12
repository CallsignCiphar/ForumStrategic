import {z} from "zod";
import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {body,ok} from "@/server/http";
import {FactCheckInput,FactCheckVersion,factCheckAdminItem,saveFactCheck} from "@/server/fact-checks";
export const GET=api<{id:string}>(async(req,{params})=>{await requireUser(req,"factchecks.manage");return ok({item:await factCheckAdminItem(params.id)});});
export const PATCH=api<{id:string}>(async(req,{params})=>{const user=await requireUser(req,"factchecks.manage"),{version,...input}=await body(req,z.object({}).extend(FactCheckInput.shape).extend(FactCheckVersion.shape).strict(),400_000);return ok({item:await saveFactCheck(req,user,input,z.uuid().parse(params.id),version)});});
