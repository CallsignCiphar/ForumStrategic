import { z } from "zod";
import { db } from "@/db/client";
import { api } from "@/server/route";
import { body, ok } from "@/server/http";
import { requireUser } from "@/server/session";
import { lockRoleManagement } from "@/server/role-management";
import { mutablePost } from "@/server/post-access";
import { assertPublicationAccess } from "@/server/publication-access";
import { managePublicationInTransaction } from "@/server/publication-management";
import { bustLive } from "@/lib/live";
import { revalidateSite } from "@/server/revalidate";

/** Append-only public notes share the current-family, independent-editor and stale-version guards. */
export const POST = api<{id:string}>(async(req,{params})=>{
 const actor=await requireUser(req),id=z.uuid().parse(params.id);
 const saved=await db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,'account.self'),post=await mutablePost(tx,id,current);
  await assertPublicationAccess(tx,current,post,'correct');
  const input=await body(req,z.object({version:z.number().int().positive(),kind:z.enum(['correction','clarification','update']),text:z.string().trim().min(10).max(1500)}).strict());
  return managePublicationInTransaction(tx,req,current,id,{action:'correct',version:input.version,kind:input.kind,note:input.text});
 });
 bustLive();await revalidateSite(['articles','home','topics','research',`article:${saved.slug}`]);
 return ok({corrections:saved.corrections,version:saved.version});
});
