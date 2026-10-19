import {z} from "zod";
import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {body,ok} from "@/server/http";
import {limit} from "@/server/rate-limit";
import {NoteInput,accountNotes,addAccountNote} from "@/server/user-administration";
export const GET=api<{id:string}>(async(req,{params})=>{const actor=await requireUser(req,"users.edit");return ok(await accountNotes(actor,z.uuid().parse(params.id),new URL(req.url).searchParams.get("page")));});
export const POST=api<{id:string}>(async(req,{params})=>{const actor=await requireUser(req,"users.edit");await limit("user-notes:"+actor.id,30,300);return ok(await addAccountNote(req,actor,z.uuid().parse(params.id),await body(req,NoteInput)),{status:201});});
