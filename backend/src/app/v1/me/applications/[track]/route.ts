import {LegalVersions,checkLegalAcceptance,checkRecordedAccountAcceptance} from '@/server/legal-versions';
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
import {ProfileInput,profileView,saveProfile,applicationProfileSnapshot} from "@/server/profile-management";
const trackType=z.enum(["article","research"]);
const ApplicationProfileInput=z.object({firstName:ProfileInput.shape.firstName.unwrap(),lastName:ProfileInput.shape.lastName.unwrap(),institution:z.string().trim().max(120),designation:z.string().trim().min(2).max(80),expertise:ProfileInput.shape.expertise.unwrap(),photoId:z.uuid().nullable().optional()}).strict();
const ApplicationUpdate=z.object({version:z.number().int().positive(),action:z.enum(['save','submit','withdraw']),details:z.record(z.string(),z.unknown()).default({}),profile:ApplicationProfileInput.optional(),profileRevision:z.string().length(64).optional(),legalVersions:LegalVersions.optional(),acceptTerms:z.literal(true).optional()}).strict().superRefine((input,ctx)=>{if(input.profile&&!input.profileRevision)ctx.addIssue({code:'custom',path:['profileRevision'],message:'Reload your application before updating its profile details.'});if(input.legalVersions&&!input.acceptTerms)ctx.addIssue({code:'custom',path:['acceptTerms'],message:'Confirm the current agreements before continuing.'});});
export const GET=api<{track:string}>(async(req,{params})=>{
 const actor=await requireUser(req),track=trackType.parse(params.track);
 return db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,'account.self'),user=await lockAccount(tx,current);
  const [item]=await tx.select().from(schema.contributorApplications).where(and(eq(schema.contributorApplications.userId,current.id),eq(schema.contributorApplications.track,track)));
  if(!item)throw notFound('Application not found.');
  const otherTrack=track==='research'?'article':'research',roleUpgradeEligible=item.kind!=='role_upgrade'||current.permissions.has(otherTrack==='article'?'articles.submit':'research.submit');
  const own=await profileView(user,current,tx),editable=['draft','returned','withdrawn'].includes(item.status)&&item.kind==='signup';
  const editableProfile=editable?{...item.profile,firstName:own.profile?.firstName||String(item.profile.firstName||''),lastName:own.profile?.lastName||String(item.profile.lastName||''),institution:own.profile?.affiliation??String(item.profile.institution||''),designation:own.profile?.title||String(item.profile.designation||''),expertise:own.profile?.expertise.length?own.profile.expertise:Array.isArray(item.profile.expertise)?item.profile.expertise:[],track,photoId:own.photo?.id||null}:null;
  const displayed=item.kind==='role_upgrade'&&roleUpgradeEligible&&['draft','returned','withdrawn'].includes(item.status)?{...item,profile:{...item.profile,...applicationProfileSnapshot(user,own.profile,track)}}:item;
  await lockRoleManagement(tx,actor,'account.self');
  return ok({item:publicApplication(displayed),user:{name:user.name,email:user.email,emailVerified:!!user.emailVerifiedAt},profileRevision:own.revision,photo:own.photo,editableProfile,roleUpgradeEligible,existingTrack:item.kind==='role_upgrade'&&roleUpgradeEligible?otherTrack:null});
 });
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
    const choices=new Set((await activeTopics(tx)).flatMap(t=>[t.slug,...t.subtopics.map(s=>t.slug+"/"+s.slug)]));
    if(!p||!p.title||p.title.trim().length<2||p.title.length>120||(p.affiliation?.length||0)>160||!p.expertise.length||p.expertise.length>5||new Set(p.expertise).size!==p.expertise.length||p.expertise.some(e=>!choices.has(e)))throw bad("Complete your designation and choose 1 to 5 current areas of expertise in your profile before applying.","profile");
    const profile=applicationProfileSnapshot(user,p,track);
    const [item]=await tx.insert(schema.contributorApplications).values({userId:user.id,track,kind:"role_upgrade",profile,details:track==="research"?{institution:profile.institution,designation:profile.designation,orcid:p.orcid||""}:{},termsVersion:legal.terms,agreementVersion:legal.agreement}).returning();
    await appendAudit(req,{actorId:user.id,actorEmail:user.email,action:"application.role_upgrade_started",targetType:"application",targetId:item.id,after:{track,kind:item.kind,termsVersion:item.termsVersion,agreementVersion:item.agreementVersion},ip:clientIp(req)},tx);
    return {item,created:true};
  });
  return ok({item:publicApplication(result.item)},{status:result.created?201:200});
});
export const PATCH=api<{track:string}>(async(req,{params})=>{
  const u=await requireUser(req);if(!u.emailVerified)throw forbidden("Verify your email before applying.");
  await limit("application:update:"+u.id,30,3600);const track=trackType.parse(params.track);
  const input=await body(req,ApplicationUpdate,48000);let savedProfileRevision:string|undefined;
  const context=input.action==="submit"?await securityContext(req):null;
  const item=await db.transaction(async tx=>{
    const current=await lockRoleManagement(tx,u,"account.self");
    const account=await lockAccount(tx,current);
    if(!account.emailVerifiedAt)throw forbidden("Verify your email before continuing this application.","emailVerification");
    const [before]=await tx.select().from(schema.contributorApplications).where(and(eq(schema.contributorApplications.userId,u.id),eq(schema.contributorApplications.track,track))).for("update");
    if(!before)throw notFound();if(before.version!==input.version)throw conflict("This application changed in another session. Reload before saving.");
    if(input.action==="withdraw"){
      if(before.status!=="pending")throw conflict("Only a pending application can be withdrawn.");
      const [row]=await tx.update(schema.contributorApplications).set({status:"withdrawn",formStartedAt:new Date(),version:before.version+1,updatedAt:new Date()}).where(eq(schema.contributorApplications.id,before.id)).returning();
      await appendAudit(req,{actorId:u.id,actorEmail:u.email,action:"application.withdrawn",targetType:"application",targetId:row.id,after:{track,status:row.status,version:row.version,attempt:row.attempt},ip:clientIp(req)},tx);return row;
    }
    if(!["draft","returned","withdrawn"].includes(before.status))throw forbidden("This application is being reviewed and cannot be edited.");
    if(before.kind==='role_upgrade'&&!current.permissions.has(track==='research'?'articles.submit':'research.submit'))throw forbidden('Your previous contributor access is no longer active. Contact PSF before continuing this additional-role application.','applicationAccess');
    let profile=before.profile;
    const legal=input.action==='submit'?input.acceptTerms?await checkLegalAcceptance(tx,input.legalVersions,'account'):await checkRecordedAccountAcceptance(tx,before):null;
    if(input.profile){
      if(before.kind!=='signup')throw bad('Your existing profile is read-only in an additional-role application. Update it from Profile before applying.','profile');
      const previous=Array.isArray(before.profile.expertise)?before.profile.expertise:[],choices=new Set((await activeTopics(tx)).flatMap(t=>[t.slug,...t.subtopics.map(s=>t.slug+'/'+s.slug)]));
      if(new Set(input.profile.expertise).size!==input.profile.expertise.length||input.profile.expertise.some(value=>!choices.has(value)&&!previous.includes(value)))throw bad('Choose 1 to 5 current or previously selected areas of expertise.','profile.expertise');
      const saved=await saveProfile(tx,account,current,{firstName:input.profile.firstName,lastName:input.profile.lastName,title:input.profile.designation,affiliation:input.profile.institution,expertise:input.profile.expertise,...input.profile.photoId!==undefined?{photoId:input.profile.photoId}:{}},input.profileRevision);
      savedProfileRevision=saved.revision;profile={...before.profile,...input.profile,track};
    }else if(before.kind==='role_upgrade'){
      const own=await profileView(account,current,tx),p=own.profile;
      if(input.profileRevision&&input.profileRevision!==own.revision)throw conflict('Your profile changed while you were editing. Reload its saved details before continuing.','profileRevision');
      if(!p||!p.title||p.title.trim().length<2||p.title.length>120||(p.affiliation?.length||0)>160||!p.expertise.length||p.expertise.length>5)throw bad('Complete your designation and areas of expertise in Profile before continuing this application.','profile');
      profile={...before.profile,...applicationProfileSnapshot(account,p,track)};savedProfileRevision=own.revision;
    }
    // Only editable application fields are accepted; minimum-length checks wait until submission.
    const partial=track==="article"?ArticleApplicationDraft:ResearchApplicationDraft;
    // Older clients do not know the additive sample field. Absence retains it; explicit null removes it.
    const incoming=track==="article"&&!Object.hasOwn(input.details,"writingSampleFileId")&&typeof before.details.writingSampleFileId==="string"?{...input.details,writingSampleFileId:before.details.writingSampleFileId}:input.details;
    const details=input.action==="submit"?(track==="article"?ArticleApplication:ResearchApplication).parse(incoming):partial.parse(incoming);
    if(track==="article")await validateApplicationWritingSample(u.id,(details as {writingSampleFileId?:string|null}).writingSampleFileId,tx,input.action==="submit");
    if(track==="research"){
      await validateApplicationFile(u.id,(details as {idFileId?:string|null}).idFileId,tx,input.action==="submit");
      const d=details as {institution?:string;designation?:string};
      if(profile.institution&&d.institution&&d.institution!==profile.institution)throw bad("Use the institution shown in your profile details for this application.","institution");
      if(d.designation&&d.designation!==profile.designation)throw bad("Use the designation shown in your profile details for this application.","designation");
    }
    const submitted=input.action==="submit",now=new Date();
    const [row]=await tx.update(schema.contributorApplications).set({details,profile,...legal?{termsVersion:legal.terms,agreementVersion:legal.agreement}:{},status:submitted?"pending":before.status,version:before.version+1,attempt:before.attempt+(submitted?1:0),submittedAt:submitted?now:before.submittedAt,ip:submitted?context?.ip:before.ip,userAgent:submitted?context?.userAgent:before.userAgent,submissionContext:submitted?context:before.submissionContext,completionSeconds:submitted?Math.min(2147483647,Math.max(0,Math.floor((now.getTime()-before.formStartedAt.getTime())/1000))):before.completionSeconds,updatedAt:now}).where(eq(schema.contributorApplications.id,before.id)).returning();
    await appendAudit(req,{actorId:u.id,actorEmail:u.email,action:submitted?"application.submitted":"application.draft_saved",targetType:"application",targetId:row.id,after:{track,status:row.status,version:row.version,attempt:row.attempt,...input.profile?{profileFields:Object.keys(input.profile)}:{}},ip:clientIp(req)},tx);
    if(submitted){
      await notify(tx,{userId:u.id,kind:"application_received",template:{key:"application_received",variables:{firstName:u.name.split(" ")[0],track,actionUrl:(process.env.SITE_URL||"https://www.forumstrategic.com")+`/portal/application?track=${track}`}},category:"account",title:"Your PSF application has been received",body:"Our editors will review your application and email you when a decision is made.",href:`/portal/application?track=${track}`,dedupeKey:`application:${row.id}:${row.version}:received`});
      await notifyStaff(tx,"applications.decide",{kind:"new_application",category:"editorial",title:"New contributor application",body:"An application is ready for review.",href:`/admin/applications/${row.id}`,dedupeKey:`application:${row.id}:${row.version}:review`});
    }
    return row;
  });
  return ok({item:publicApplication(item),...savedProfileRevision?{profileRevision:savedProfileRevision}:{}});
});
