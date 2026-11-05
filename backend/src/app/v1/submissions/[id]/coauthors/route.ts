import {z} from "zod";
import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {body,ok} from "@/server/http";
import {limit} from "@/server/rate-limit";
import {coauthorPanel,coauthorCandidates,manageCoauthors,CoauthorInput} from "@/server/coauthors";
export const GET=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req),id=z.uuid().parse(params.id),q=new URL(req.url).searchParams.get("q");await limit(`coauthor:read:${u.id}`,120,60);return ok(q===null?await coauthorPanel(u,id):await coauthorCandidates(u,id,q));});
export const POST=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req,"submission.own"),id=z.uuid().parse(params.id),input=await body(req,CoauthorInput);await limit(`coauthor:${input.action}:${u.id}`,["invite","add"].includes(input.action)?20:100,86400);return ok(await manageCoauthors(req,u,id,input));});
