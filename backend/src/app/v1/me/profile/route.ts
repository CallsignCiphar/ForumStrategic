import { appendAudit } from "@/server/audit";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db,schema } from "@/db/client";
import { ProfileInput,profileView,saveProfile } from "@/server/profile-management";
import { lockAccount } from "@/server/account-security";
import { lockRoleManagement } from "@/server/role-management";
import { body,clientIp,ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
export const GET=api(async req=>{
 const actor=await requireUser(req),[user]=await db.select().from(schema.users).where(eq(schema.users.id,actor.id));
 return db.transaction(async tx=>{const current=await lockRoleManagement(tx,actor,'account.self'),locked=await lockAccount(tx,current);return ok(await profileView(locked,current,tx));});
});
export const PATCH=api(async req=>{
 const actor=await requireUser(req,"account.self"),{revision,...input}=await body(req,ProfileInput.extend({revision:z.string().length(64).optional()}));
 const result=await db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,"account.self"),user=await lockAccount(tx,current);
  const saved=await saveProfile(tx,user,current,input,revision);
  await appendAudit(req,{actorId:user.id,actorEmail:user.email,action:"account.profile_updated",targetType:"user",targetId:user.id,after:{fields:Object.keys(input)},ip:clientIp(req)},tx);
  return saved;
 });
 return ok(result);
});
