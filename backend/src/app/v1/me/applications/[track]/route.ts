import {LegalVersions,checkLegalAcceptance} from '@/server/legal-versions';
import { appendAudit } from "@/server/audit";
import {securityContext} from "@/server/security-context";
import { and,eq } from "drizzle-orm";
import { z } from "zod";
import { db,schema } from "@/db/client";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { bad,body,clientIp,conflict,forbidden,notFound,ok } from "@/server/http";
import { ArticleApplication,ResearchApplication,ArticleApplicationDraft,ResearchApplicationDraft,publicApplication } from "@/server/contributor-applications";
import { validateApplicationFile,validateApplicationWritingSample } from "@/server/private-files";
import {notify,notifyStaff} from "@/server/notifications";
import { limit } from "@/server/rate-limit";
import { lockRoleManagement } from "@/server/role-management";
import { lockAccount } from "@/server/account-security";
import { activeTopics } from "@/server/taxonomy";
import { TERMS_VERSION, CONTRIBUTOR_AGREEMENT_VERSION } from "@/lib/legal";
const trackType=z.enum(["article","research"]);
export const GET=api<{track:string}>(async(req,{params})=>{
  const u=await requireUser(req);const track=trackType.parse(params.track);
  const [item]=await db.select().from(schema.contributorApplications).where(and(eq(schema.contributorApplications.userId,u.id),eq(schema.contributorApplications.track,track)));
  if(!item)throw notFound("Application not found.");return ok({item:publicApplication(item),user:{name:u.name,email:u.email}});
});
/** A second track is an application, never an immediate permission grant. */
export const POST=api<{track:string}>(async(req,{params})=>{
  const actor=await requireUser(req,"account.self"),track=trackType.parse(params.track);
  const acceptance=await body(req,z.object({legalVersions:LegalVersions.optional(),acceptTerms:z.literal(true,{message:"Accept the current agreements before continuing."})}));
  await limit("application:start:"+actor.id,10,3600);
  const result=await db.transaction(async tx=>{
    const current=await lockRoleManagement(tx,actor,"account.self");
    const legal=await checkLegalAcceptance(tx,acceptance.legalVersions,"account");
    const user=await lockAccount(tx,current);
    if(!user.emailVerifiedAt)throw forbidden("Verify your email before applying.");
    const target=track==="research"?"research.submit":"articles.submit";
    const other=track==="research"?"articles.submit":"research.submit";
    if(current.permissions.has(target))throw conflict("Your account already has access to this contributor track.");
    if(!current.permissions.has(other))throw forbidden("You need an approved contributor track before applying for another.");
    const [existing]=await tx.select().from(schema.contributorApplications).where(and(eq(schema.contributorApplications.userId,user.id),eq(schema.contributorApplications.track,track))).for("update");
    if(existing){
      if(!["draft","returned","withdrawn","pending"].includes(existing.status))throw conflict("This application has already been decided. Contact the editorial team about your access.");
      return {item:existing,created:false};
    }
    const [p]=await tx.select().from(schema.profiles).where(eq(schema.profiles.userId,user.id));
    const choices=new Set((await activeTopics()).flatMap(t=>[t.slug,...t.subtopics.map(s=>t.slug+"/"+s.slug)]));
    if(!p||!p.title||p.title.trim().length<2||p.title.length>120||(p.affiliation?.length||0)>160||!p.expertise.length||p.expertise.length>5||new Set(p.expertise).size!==p.expertise.length||p.expertise.some(e=>!choices.has(e)))throw bad("Complete your designation and choose 1 to 5 current areas of expertise in your profile before applying.","profile");
    const [firstName,...lastName]=user.name.trim().split(/\s+/);
    const profile={firstName,lastName:lastName.join(" "),institution:p.affiliation||"",designation:p.title,expertise:p.expertise,track};
    const [item]=await tx.insert(schema.contributorApplications).values({userId:user.id,track,kind:"role_upgrade",profile,details:track==="research"?{institution:profile.institution,designation:profile.designation,orcid:p.orcid||""}:{},termsVersion:legal.terms,agreementVersion:legal.agreement}).returning();
    await appendAudit(req,{actorId:user.id,actorEmail:user.email,action:"application.role_upgrade_started",targetType:"application",targetId:item.id,after:{track,kind:item.kind,termsVersion:item.termsVersion,agreementVersion:item.agreementVersion},ip:clientIp(req)},tx);
    return {item,created:true};
  });
  return ok({item:publicApplication(result.item)},{status:result.created?201:200});
});
export const PATCH=api<{track:string}>(async(req,{params})=>{
  const u=await requireUser(req);if(!u.emailVerified)throw forbidden("Verify your email before applying.");
  await limit("application:update:"+u.id,30,3600);const track=trackType.parse(params.track);
  const input=await body(req,z.object({version:z.number().int().positive(),action:z.enum(["save","submit","withdraw"]),details:z.record(z.string(),z.unknown()).default({})}),20000);
  const context=input.action==="submit"?await securityContext(req):null;
  const item=await db.transaction(async tx=>{
    const current=await lockRoleManagement(tx,u,"account.self");
    await lockAccount(tx,current);
    const [before]=await tx.select().from(schema.contributorApplications).where(and(eq(schema.contributorApplications.userId,u.id),eq(schema.contributorApplications.track,track))).for("update");
    if(!before)throw notFound();if(before.version!==input.version)throw conflict("This application changed in another session. Reload before saving.");
    if(input.action==="withdraw"){
      if(before.status!=="pending")throw conflict("Only a pending application can be withdrawn.");
      const [row]=await tx.update(schema.contributorApplications).set({status:"withdrawn",formStartedAt:new Date(),version:before.version+1,updatedAt:new Date()}).where(eq(schema.contributorApplications.id,before.id)).returning();
      await appendAudit(req,{actorId:u.id,actorEmail:u.email,action:"application.withdrawn",targetType:"application",targetId:row.id,after:{track,status:row.status,version:row.version,attempt:row.attempt},ip:clientIp(req)},tx);return row;
    }
    if(!["draft","returned","withdrawn"].includes(before.status))throw forbidden("This application is being reviewed and cannot be edited.");
    // Even saved drafts use a strict key allow-list; only minimum-length checks wait until submission.
    const partial=track==="article"?ArticleApplicationDraft:ResearchApplicationDraft;
    // Older clients do not know the additive sample field. Absence retains it; explicit null removes it.
    const incoming=track==="article"&&!Object.hasOwn(input.details,"writingSampleFileId")&&typeof before.details.writingSampleFileId==="string"?{...input.details,writingSampleFileId:before.details.writingSampleFileId}:input.details;
    const details=input.action==="submit"?(track==="article"?ArticleApplication:ResearchApplication).parse(incoming):partial.parse(incoming);
    if(track==="article")await validateApplicationWritingSample(u.id,(details as {writingSampleFileId?:string|null}).writingSampleFileId,tx,input.action==="submit");
    if(track==="research"){
      await validateApplicationFile(u.id,(details as {idFileId?:string|null}).idFileId,tx,input.action==="submit");
      const d=details as {institution?:string;designation?:string};
      if(before.profile.institution&&d.institution&&d.institution!==before.profile.institution)throw bad("The institution entered when you registered is locked.","institution");
      if(d.designation&&d.designation!==before.profile.designation)throw bad("Your registered designation is locked.","designation");
    }
    const submitted=input.action==="submit",now=new Date();
    const [row]=await tx.update(schema.contributorApplications).set({details,status:submitted?"pending":before.status,version:before.version+1,attempt:before.attempt+(submitted?1:0),submittedAt:submitted?now:before.submittedAt,ip:submitted?context?.ip:before.ip,userAgent:submitted?context?.userAgent:before.userAgent,submissionContext:submitted?context:before.submissionContext,completionSeconds:submitted?Math.min(2147483647,Math.max(0,Math.floor((now.getTime()-before.formStartedAt.getTime())/1000))):before.completionSeconds,updatedAt:now}).where(eq(schema.contributorApplications.id,before.id)).returning();
    await appendAudit(req,{actorId:u.id,actorEmail:u.email,action:submitted?"application.submitted":"application.draft_saved",targetType:"application",targetId:row.id,after:{track,status:row.status,version:row.version,attempt:row.attempt},ip:clientIp(req)},tx);
    if(submitted){
      await notify(tx,{userId:u.id,kind:"application_received",template:{key:"application_received",variables:{firstName:u.name.split(" ")[0],track,actionUrl:(process.env.SITE_URL||"https://www.forumstrategic.com")+`/portal/application?track=${track}`}},category:"account",title:"Your PSF application has been received",body:"Our editors will review your application and email you when a decision is made.",href:`/portal/application?track=${track}`,dedupeKey:`application:${row.id}:${row.version}:received`});
      await notifyStaff(tx,"applications.decide",{kind:"new_application",category:"editorial",title:"New contributor application",body:"An application is ready for review.",href:`/admin/applications/${row.id}`,dedupeKey:`application:${row.id}:${row.version}:review`});
    }
    return row;
  });
  return ok({item:publicApplication(item)});
});
