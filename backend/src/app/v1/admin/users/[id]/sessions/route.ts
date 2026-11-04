import { eq,isNull,and } from "drizzle-orm";
import { z } from "zod";
import { db,schema } from "@/db/client";
import { audit } from "@/server/audit";
import { ok,notFound,body } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { lockRoleManagement } from "@/server/role-management";
import { targetUser } from "@/server/guard";
export const POST=api<{id:string}>(async(req,{params})=>{
 const first=await requireUser(req),permission=first.permissions.has("users.edit")?"users.edit":"users.sessions",actor=await requireUser(req,permission),id=z.uuid().parse(params.id);
 const input=await body(req,z.object({sessionId:z.uuid().optional()}).strict());
 await db.transaction(async tx=>{const current=await lockRoleManagement(tx,actor,permission);await targetUser(current,id,false,tx);await tx.select({id:schema.users.id}).from(schema.users).where(eq(schema.users.id,id)).for("update");if(input.sessionId){const [session]=await tx.select({id:schema.sessions.id}).from(schema.sessions).where(and(eq(schema.sessions.id,input.sessionId),eq(schema.sessions.userId,id)));if(!session)throw notFound();}
 await tx.update(schema.sessions).set({revokedAt:new Date()}).where(and(eq(schema.sessions.userId,id),input.sessionId?eq(schema.sessions.id,input.sessionId):undefined,isNull(schema.sessions.revokedAt)));if(input.sessionId){const [selected]=await tx.select({deviceId:schema.sessions.trustedDeviceId}).from(schema.sessions).where(and(eq(schema.sessions.id,input.sessionId),eq(schema.sessions.userId,id)));if(selected?.deviceId)await tx.update(schema.trustedDevices).set({revokedAt:new Date()}).where(eq(schema.trustedDevices.id,selected.deviceId));}else await tx.update(schema.trustedDevices).set({revokedAt:new Date()}).where(eq(schema.trustedDevices.userId,id));await audit(req,current,"user.sessions_revoked",{type:"user",id},undefined,input.sessionId?{sessionId:input.sessionId}:undefined,tx);});
 return ok({ok:true});
});
