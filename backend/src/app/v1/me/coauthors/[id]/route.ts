import {z} from "zod";
import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {body,ok} from "@/server/http";
import {limit} from "@/server/rate-limit";
import {coauthorRequest,respondCoauthor,CoauthorResponse} from "@/server/coauthors";
export const GET=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req,"submission.own");return ok(await coauthorRequest(u,z.uuid().parse(params.id)));});
export const POST=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req,"submission.own");await limit(`coauthor:respond:${u.id}`,60,3600);return ok(await respondCoauthor(req,u,z.uuid().parse(params.id),await body(req,CoauthorResponse)));});
