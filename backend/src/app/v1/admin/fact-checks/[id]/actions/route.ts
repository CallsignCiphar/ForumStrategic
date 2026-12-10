import {z} from "zod";
import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {body,ok} from "@/server/http";
import {FactCheckAction,actOnFactCheck} from "@/server/fact-checks";
export const POST=api<{id:string}>(async(req,{params})=>{const user=await requireUser(req,"factchecks.manage");return ok({item:await actOnFactCheck(req,user,z.uuid().parse(params.id),await body(req,FactCheckAction))});});
