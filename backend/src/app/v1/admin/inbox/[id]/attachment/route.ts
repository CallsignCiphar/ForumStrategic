import {z} from "zod";
import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {limit} from "@/server/rate-limit";
import {inboxAttachment} from "@/server/inbox";
export const GET=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req,"inbox.view");await limit("inbox:attachment:"+u.id,60,60);return inboxAttachment(req,u,z.uuid().parse(params.id));});
