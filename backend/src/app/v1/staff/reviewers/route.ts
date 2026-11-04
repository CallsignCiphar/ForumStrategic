import {researchSettings} from "@/server/research-settings";
import { and,eq,inArray,isNotNull,or,sql } from "drizzle-orm";
import { db,schema } from "@/db/client";
import { forbidden,ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import {lockRoleManagement} from "@/server/role-management";
import { reviewAvailability } from "@/server/review-availability";
export const GET=api(async req=>{
 const first=await requireUser(req),permission=first.permissions.has("research.assign")?"research.assign":"pipeline.assign",actor=await requireUser(req,permission);
 const result=await db.transaction(async tx=>{
 const u=await lockRoleManagement(tx,actor,permission);if(!u.emailVerified||u.permissions.has("research.review"))throw forbidden();
 const legacy=tx.select({id:schema.userRoles.userId}).from(schema.userRoles).where(eq(schema.userRoles.role,"reviewer"));
 const custom=tx.select({id:schema.platformRoleGrants.userId}).from(schema.platformRoleGrants).innerJoin(schema.platformRoles,eq(schema.platformRoles.id,schema.platformRoleGrants.roleId)).where(sql`${schema.platformRoles.permissions} @> ARRAY['research.review']::text[]`);
 const rows=await tx.select({id:schema.users.id,name:schema.users.name,email:schema.users.email,title:schema.profiles.title,affiliation:schema.profiles.affiliation,expertise:schema.profiles.expertise}).from(schema.users).leftJoin(schema.profiles,eq(schema.profiles.userId,schema.users.id)).where(and(or(eq(schema.users.status,"active"),and(eq(schema.users.status,"suspended"),sql`${schema.users.suspendedUntil} <= now()`)),isNotNull(schema.users.emailVerifiedAt),or(inArray(schema.users.id,legacy),inArray(schema.users.id,custom))));
 const assignedRoles=rows.length?await tx.select({userId:schema.platformRoleGrants.userId,key:schema.platformRoles.key}).from(schema.platformRoleGrants).innerJoin(schema.platformRoles,eq(schema.platformRoles.id,schema.platformRoleGrants.roleId)).where(inArray(schema.platformRoleGrants.userId,rows.map(r=>r.id))):[];
 const ids=rows.map(r=>r.id),history=ids.length?await tx.select({a:schema.reviewAssignments,s:schema.submissions}).from(schema.reviewAssignments).innerJoin(schema.submissions,eq(schema.submissions.id,schema.reviewAssignments.submissionId)).where(inArray(schema.reviewAssignments.reviewerId,ids)):[];
 return {defaultDueDays:(await researchSettings(tx)).settings.reviewDueDays,reviewers:rows.map(r=>{const own=history.filter(h=>h.a.reviewerId===r.id),open=own.filter(h=>reviewAvailability(h.a,h.s).canRespond),completed=own.filter(h=>h.a.status==="submitted"&&h.a.submittedAt);return {...r,slots:assignedRoles.filter(role=>role.userId===r.id).flatMap(role=>role.key==="academic_reviewer"?["academic"]:role.key==="psf_reviewer"?["psf"]:[]),active:open.length,overdue:open.filter(h=>h.a.status==="accepted"&&h.a.dueAt&&h.a.dueAt<new Date()).length,completed:completed.length,averageDays:completed.length?Math.round(completed.reduce((n,h)=>n+Math.max(0,h.a.submittedAt!.getTime()-(h.a.acceptedAt||h.a.createdAt).getTime())/86400000,0)/completed.length*10)/10:null};})};
 });return ok(result);
});
