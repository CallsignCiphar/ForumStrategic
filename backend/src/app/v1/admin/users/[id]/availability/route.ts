import { z } from "zod";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { body,ok } from "@/server/http";
import { DEACTIVATION_REASONS,setAccountAvailability } from "@/server/account-status";
const Input=z.discriminatedUnion("action",[
 z.object({action:z.literal("deactivate"),version:z.number().int().positive(),reason:z.enum(["inactive","requested","investigation","other"]),note:z.string().trim().max(1000).default("")}).superRefine((d,ctx)=>{if(d.reason==="other"&&d.note.length<10)ctx.addIssue({code:"custom",path:["note"],message:"Explain the reason in at least 10 characters."});}),
 z.object({action:z.literal("reactivate"),version:z.number().int().positive(),note:z.string().trim().max(1000).default("")})
]);
export const POST=api<{id:string}>(async(req,{params})=>{
 const actor=await requireUser(req,"users.deactivate"),id=z.uuid().parse(params.id),data=await body(req,Input);
 const reason=data.action==="deactivate"?DEACTIVATION_REASONS[data.reason]+(data.note?": "+data.note:""):data.note;
 return ok(await setAccountAvailability(req,actor,id,{action:data.action,version:data.version,reason}));
});
