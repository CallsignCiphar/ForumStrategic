import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { audit } from "@/server/audit";
import { body, conflict, notFound, ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { lockRoleManagement } from "@/server/role-management";

export const POST=api<{id:string}>(async(req,{params})=>{
 const actor=await requireUser(req,'reports.handle'),id=z.uuid().parse(params.id);
 const input=await body(req,z.object({status:z.enum(['actioned','dismissed','open']),expectedStatus:z.enum(['open','actioned','dismissed']),expectedHandledAt:z.iso.datetime({offset:true}).nullable(),resolution:z.string().trim().min(10).max(2000)}).strict());
 const report=await db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,'reports.handle');
  const [before]=await tx.select().from(schema.reports).where(eq(schema.reports.id,id)).for('update');
  if(!before)throw notFound();
  if(before.status!==input.expectedStatus||(before.handledAt?.toISOString()||null)!==(input.expectedHandledAt?new Date(input.expectedHandledAt).toISOString():null))throw conflict('This report has changed. Reload it before applying your decision.');
  const [after]=await tx.update(schema.reports).set({status:input.status,resolution:input.resolution,handledBy:current.id,handledAt:new Date()}).where(eq(schema.reports.id,id)).returning();
  await audit(req,current,`report.${input.status}`,{type:before.targetType,id:before.targetId},{status:before.status,handledAt:before.handledAt},{resolution:input.resolution,status:after.status},tx);
  return after;
 });
 return ok({report});
});
