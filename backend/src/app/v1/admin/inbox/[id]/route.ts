import {freshAdmin} from "@/server/admin-overview";
import {z} from "zod";
import {api} from "@/server/route";
import {ok,body,forbidden} from "@/server/http";
import {requireUser} from "@/server/session";
import {limit} from "@/server/rate-limit";
import {InboxAction,inboxDetail,changeInbox} from "@/server/inbox";
export const GET=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req,"inbox.view");await limit("inbox:read:"+u.id,120,60);const before=new URL(req.url).searchParams.get("before");const result=await inboxDetail(u,z.uuid().parse(params.id),before?z.uuid().parse(before):undefined);await freshAdmin(req,u);return ok(result);});
export const POST=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req,"inbox.manage");if(!u.permissions.has("inbox.view"))throw forbidden();await limit("inbox:write:"+u.id,60,60);return ok(await changeInbox(req,u,z.uuid().parse(params.id),await body(req,InboxAction,25000)));});
