import {z} from "zod";
import {api} from "@/server/route";
import {bad,ok} from "@/server/http";
import {requireUser} from "@/server/session";
import {editorialPreview} from "@/server/editorial-preview";
export const GET=api<{id:string}>(async(req,{params})=>{
 const actor=await requireUser(req),values=new URL(req.url).searchParams.getAll("revision");
 if(values.length!==1)throw bad("Open a saved manuscript revision.");
 const revision=z.coerce.number().int().min(1).max(2147483647).parse(values[0]);
 return ok(await editorialPreview(actor,z.uuid().parse(params.id),revision),{headers:{"X-Robots-Tag":"noindex, nofollow, noarchive"}});
});
