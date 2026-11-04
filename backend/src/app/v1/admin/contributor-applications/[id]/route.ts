import {requireResearchEnabled} from '@/server/research-module';
import {applicationReapplication,applicationReapplicationDate} from '../../../../../../../shared/application-reapplication';
import {requestApplicationInformation,closeApplicationInformation} from '@/server/application-information';
import {templateFields,type EmailTemplateContext} from '@/server/email-templates';
import {retentionPolicy} from "@/server/platform-config";
import { appendAudit } from "@/server/audit";
import {reviewApplication} from "@/server/application-review";
import { lockRoleManagement } from "@/server/role-management";
import { and,eq,inArray,sql } from "drizzle-orm";
import { z } from "zod";
import { db,schema } from "@/db/client";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { bad,body,clientIp,conflict,forbidden,notFound,ok } from "@/server/http";
import {accessFor} from "@/server/access";
import {accountIsAvailable} from "@/server/account-state";
import { targetUser } from "@/server/guard";
import {notify} from "@/server/notifications";
import { permanentlyRestrictAccount } from "@/server/account-ban";
import {applicationDetailsSchema,NOVEMBER_APPLICATION} from "@/server/contributor-applications";
import {validateApplicationFile} from "@/server/private-files";
import {contributorTracks,type ContributorTrack} from "../../../../../../../shared/contributor-tracks";
import type {ProfileLink} from "../../../../../../../shared/profile-links";
import { publicApplication } from "@/server/contributor-applications";
import { bustLive } from "@/lib/live";
import { revalidateSite } from "@/server/revalidate";
export const GET=api<{id:string}>(async(req,{params})=>ok(await reviewApplication(req,z.uuid().parse(params.id))));
export const PATCH=api<{id:string}>(async(req,{params})=>{
  let actor=await requireUser(req,"applications.decide");const id=z.string().uuid().parse(params.id);
  const d=await body(req,z.object({version:z.number().int().positive(),action:z.enum(["approve","return","reject_temporary","reject_permanent","request_info"]),note:z.string().trim().max(2000).default(""),confirmEmail:z.string().optional(),allowAttachments:z.boolean().optional()}).strict());
  if(d.action!=="approve"&&d.note.length<20)throw conflict("Explain the decision in at least 20 characters.","note");
  if(d.action!=='request_info'&&d.allowAttachments!==undefined)throw bad('Attachment permission is only available for an information request.','allowAttachments');
  if(d.action==='request_info')return ok(await requestApplicationInformation(req,id,d.version,d.note,d.allowAttachments??true));
  if(d.action==="reject_permanent"&&!actor.permissions.has("applications.reject_permanent"))throw forbidden();
  const result=await db.transaction(async tx=>{
    actor=await lockRoleManagement(tx,actor,"applications.decide");
    if(d.action==="reject_permanent"&&!actor.permissions.has("applications.reject_permanent"))throw forbidden();
    const [before]=await tx.select().from(schema.contributorApplications).where(eq(schema.contributorApplications.id,id)).for("update");
    if(!before)throw notFound();if(!(before.status==="pending"||before.status==="info_requested"&&d.action!=="approve")||before.version!==d.version)throw conflict("This application has changed or already been decided. Reload it.");
    if(before.kind==="role_upgrade"&&d.action==="reject_permanent")throw forbidden("Additional-role applications can be approved, temporarily rejected or returned for changes. Manage any account restriction separately.");
    if(before.track==='research')await requireResearchEnabled(tx);
    const {user,roles}=await targetUser(actor,before.userId,false,tx);
    if(d.action==='reject_temporary'&&(!accountIsAvailable(user)||user.deletedAt||!user.emailVerifiedAt))throw conflict('The applicant must have an active, verified account before a temporary decision.');
    const now=new Date(),status=d.action==="approve"?"approved":d.action==="return"?"returned":d.action==="reject_temporary"?"temporarily_rejected":"permanently_rejected";
    const reapplication=applicationReapplication({status,decidedAt:now},now),reapplyDate=reapplication?.availableAt?applicationReapplicationDate(reapplication.availableAt):null;
    if(d.action==="approve"){
      if(!accountIsAvailable(user)||!user.emailVerifiedAt)throw conflict('This account must be active and email-verified before an application can be approved.');
      if(before.kind==='role_upgrade'&&!contributorTracks((await accessFor(user.id,roles,tx)).permissions).some(track=>track!==before.track))throw conflict('The applicant’s previous contributor access is no longer active. Review that access before approving an additional role.');
      if(before.applicationModel===NOVEMBER_APPLICATION){
        const {declarationAcceptedAt:_times,...details}=before.details;
        applicationDetailsSchema(before.track as ContributorTrack,before.applicationModel,true).parse(details);
        if(before.track==='research')await validateApplicationFile(user.id,details.idFileId,tx,true,true);
      }
      const [role]=await tx.select().from(schema.platformRoles).where(eq(schema.platformRoles.key,before.track==="photographer"?"photographer":before.track==="research"?"research_writer":"article_writer"));
      if(!role)throw conflict("The contributor role is not configured.");
      await tx.insert(schema.platformRoleGrants).values({userId:user.id,roleId:role.id,grantedBy:actor.id}).onConflictDoNothing();
      if(before.track==='photographer'){
        const [profile]=await tx.select().from(schema.profiles).where(eq(schema.profiles.userId,user.id));
        if(profile&&profile.socialLinks===null&&Array.isArray(before.details.socialLinks))await tx.update(schema.profiles).set({socialLinks:before.details.socialLinks as ProfileLink[],updatedAt:now}).where(eq(schema.profiles.userId,user.id));
      }
      // Copy only voluntary professional/education fields; identity documents and registration numbers stay in the application.
      if(before.track==="research"){
        const [profile]=await tx.select().from(schema.profiles).where(eq(schema.profiles.userId,user.id));
        if(profile){const d=before.details;await tx.update(schema.profiles).set({department:profile.department||String(d.department||'')||null,programme:profile.programme||String(d.programme||'')||null,graduationStatus:profile.graduationStatus||String(d.graduationStatus||'')||null,graduationYear:profile.graduationYear||(typeof d.graduationYear==='number'?d.graduationYear:null),...before.applicationModel!==NOVEMBER_APPLICATION?{orcid:profile.orcid||String(d.orcid||'')||null}:{},updatedAt:now}).where(eq(schema.profiles.userId,user.id));}
      }

    }else if(d.action==="reject_permanent"){
      if(d.confirmEmail?.trim().toLowerCase()!==user.email.toLowerCase())throw conflict("Type the applicant’s email address to confirm permanent rejection.","confirmEmail");
      await permanentlyRestrictAccount(tx,req,actor,user.id,{version:user.statusVersion,reason:d.note});
    }
    if (typeof before.details.idFileId === "string") {
      const deadline = new Date(now.getTime() + (await retentionPolicy(tx)).applicationIdDays * 86400000);
      await tx.update(schema.privateFiles).set({deleteAfter:sql`least(coalesce(${schema.privateFiles.deleteAfter}, ${deadline}), ${deadline})`}).where(and(eq(schema.privateFiles.id,before.details.idFileId),eq(schema.privateFiles.purpose,"application_id"),eq(schema.privateFiles.uploadedBy,user.id)));
    }
    await closeApplicationInformation(tx,before.id,now,(await retentionPolicy(tx)).applicationIdDays);
    const [item]=await tx.update(schema.contributorApplications).set({status,...d.action==="return"?{formStartedAt:now}:{},decisionNote:d.note||null,decidedBy:actor.id,decidedAt:now,updatedAt:now,version:before.version+1}).where(eq(schema.contributorApplications.id,id)).returning();
    await appendAudit(req,{actorId:actor.id,actorEmail:actor.email,action:"application."+status,targetType:"application",targetId:id,before:{status:before.status,version:before.version},after:{status,note:d.note,version:item.version,attempt:before.attempt,...reapplication?{reapplyAt:reapplication.availableAt}: {}},ip:clientIp(req)},tx);
    const message=d.action==="approve"?"Your application has been approved. Sign in to start contributing.":d.action==="return"?"Your application needs changes. Read the feedback, edit the application and resubmit it.":d.action==="reject_temporary"?`This application has not been accepted. You can reapply from ${reapplyDate}, 30 days after this decision. Your account and any existing contributor access remain available.`:"Your application has been permanently rejected. This email address cannot be used for another PSF account.";
    const template:EmailTemplateContext={key:d.action==="reject_permanent"?"application_rejected_permanent":d.action==="approve"?"application_approved":d.action==="reject_temporary"?"application_rejected_temporary":"application_returned",variables:d.action==="approve"?{firstName:user.name.split(" ")[0],welcomeNote:d.note||""}:{firstName:user.name.split(" ")[0],comment:d.note||"",...reapplyDate?{reapplyDate}:{}}};
    if(d.action==="reject_permanent")await tx.insert(schema.emailOutbox).values({...templateFields(template),to:user.email,kind:"application_decision",subject:"A decision on your PSF application",body:message+(d.note?"\n\nEditorial feedback: "+d.note:"")});
    else await notify(tx,{template,userId:user.id,kind:"application_decision",category:"account",title:"A decision on your PSF application",body:message+(d.note?"\n\nEditorial feedback: "+d.note:""),href:`/portal/application?track=${item.track}`,dedupeKey:`application:${item.id}:${item.version}:decision`});
    return {item,user};
  });
  if(d.action==="reject_permanent"){bustLive();await revalidateSite(["articles","home","research","topics","coverage","newsroom"]);}
  return ok({item:publicApplication(result.item)});
});
