import {z} from "zod";
import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {body,ok} from "@/server/http";
import {duplicateNewsroom} from "@/server/newsroom-management";
export const POST=api<{id:string}>(async(req,{params})=>{const user=await requireUser(req,"newsroom.manage"),input=await body(req,z.object({version:z.number().int().positive()}));return ok({item:await duplicateNewsroom(req,user,params.id,input.version)},{status:201});});
