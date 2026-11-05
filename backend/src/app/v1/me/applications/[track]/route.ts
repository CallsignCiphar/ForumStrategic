import {applicationReapplication,applicationReapplicationDate} from '../../../../../../../shared/application-reapplication';
import {applicationInformation} from '@/server/application-information';
import {LegalVersions,currentLegalVersions,checkLegalAcceptance,checkRecordedAccountAcceptance} from '@/server/legal-versions';
import { appendAudit } from "@/server/audit";
import {securityContext} from "@/server/security-context";
import { and,eq } from "drizzle-orm";
import { z } from "zod";
import { db,schema } from "@/db/client";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { bad,body,clientIp,conflict,forbidden,notFound,ok } from "@/server/http";
import { ApplicationProfile,ContributorTrackInput,profileRequirements,applicationDetailsSchema,NOVEMBER_APPLICATION,CONTRIBUTOR_PERMISSIONS,publicApplication } from "@/server/contributor-applications";
import { validateApplicationFile,validateApplicationWritingSample } from "@/server/private-files";
import {notify,notifyStaff} from "@/server/notifications";
import { limit } from "@/server/rate-limit";
import { lockRoleManagement } from "@/server/role-management";
import { lockAccount } from "@/server/account-security";
import { activeTopics } from "@/server/taxonomy";
import {profileView,saveProfile,applicationProfileSnapshot} from "@/server/profile-management";
import {contributorTracks,type ContributorTrack} from '../../../../../../../shared/contributor-tracks';
import {requireResearchEnabled} from '@/server/research-module';
const trackType=ContributorTrackInput;
const previousTracks=(permissions:Iterable<string>,track:ContributorTrack)=>contributorTracks(permissions).filter(value=>value!==track);
function validateProfile(profile:unknown,track:ContributorTrack){const parsed=ApplicationProfile.superRefine((value,ctx)=>profileRequirements(value,track,ctx)).safeParse(profile);if(!parsed.success){const issue=parsed.error.issues[0];throw bad(issue.message,'profile.'+issue.path.join('.'));}return parsed.data;}
const profileSnapshot=(user:Parameters<typeof applicationProfileSnapshot>[0],profile:Parameters<typeof applicationProfileSnapshot>[1],track:ContributorTrack)=>{
 const snapshot=applicationProfileSnapshot(user,profile,track);
 return track==='photographer'?{...snapshot,institution:'',designation:'',expertise:[],affiliationType:'independent' as const}:track==='research'?{...snapshot,affiliationType:'institution' as const}:snapshot;
};
const ApplicationProfileInput=ApplicationProfile.extend({photoId:z.uuid().nullable().optional()});
const ApplicationUpdate=z.object({version:z.number().int().positive(),action:z.enum(['save','submit','withdraw','reapply']),details:z.record(z.string(),z.unknown()).default({}),profile:ApplicationProfileInput.optional(),profileRevision:z.string().length(64).optional(),legalVersions:LegalVersions.optional(),acceptTerms:z.literal(true).optional()}).strict().superRefine((input,ctx)=>{if(input.action==='reapply'&&(Object.keys(input.details).length||input.profile||input.profileRevision||input.legalVersions||input.acceptTerms))ctx.addIssue({code:'custom',path:['action'],message:'Reopen the saved application before changing its details or agreements.'});if(input.profile&&!input.profileRevision)ctx.addIssue({code:'custom',path:['profileRevision'],message:'Reload your application before updating its profile details.'});if(input.legalVersions&&!input.acceptTerms)ctx.addIssue({code:'custom',path:['acceptTerms'],message:'Confirm the current agreements before continuing.'});});
export const GET=api<{track:string}>(async(req,{params})=>{
 const actor=await requireUser(req),track=trackType.parse(params.track);
 return db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,'account.self'),user=await lockAccount(tx,current);
  if(track==='research')await requireResearchEnabled(tx);
  const [item]=await tx.select().from(schema.contributorApplications).where(and(eq(schema.contributorApplications.userId,current.id),eq(schema.contributorApplications.track,track)));
  if(!item)throw notFound('Application not found.');
  const others=previousTracks(current.permissions,track),roleUpgradeEligible=item.kind!=='role_upgrade'||others.length>0;
  const own=await profileView(user,current,tx),snapshot=profileSnapshot(user,own.profile,track),editable=['draft','returned','withdrawn'].includes(item.status)&&item.kind==='signup';
  const editableProfile=editable?{...item.profile,...snapshot,track,photoId:own.photo?.id||null}:null;
  const displayed=item.kind==='role_upgrade'&&roleUpgradeEligible&&['draft','returned','withdrawn'].includes(item.status)?{...item,profile:{...item.profile,...snapshot}}:item;
  const legal=await currentLegalVersions(tx),requiresLegalAcceptance=displayed.termsVersion!==legal.terms||displayed.agreementVersion!==legal.agreement;
  await lockRoleManagement(tx,actor,'account.self');
  return ok({...await applicationInformation(item.id,tx),requiresLegalAcceptance,item:publicApplication(displayed),user:{name:user.name,email:user.email,emailVerified:!!user.emailVerifiedAt},profileRevision:own.revision,photo:own.photo,editableProfile,roleUpgradeEligible,existingTrack:item.kind==='role_upgrade'&&roleUpgradeEligible?others[0]:null});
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
    if(track==='research')await requireResearchEnabled(tx);
    const target=CONTRIBUTOR_PERMISSIONS[track];
    if(current.permissions.has(target))throw conflict("Your account already has access to this contributor track.");
    if(!previousTracks(current.permissions,track).length)throw forbidden("You need an approved contributor track before applying for another.");
    const [existing]=await tx.select().from(schema.contributorApplications).where(and(eq(schema.contributorApplications.userId,user.id),eq(schema.contributorApplications.track,track))).for("update");
    if(existing){
      if(!["draft","returned","withdrawn","pending","info_requested","temporarily_rejected"].includes(existing.status))throw conflict("This application has already been decided. Contact the editorial team about your access.");
      return {item:existing,created:false};
    }
    const [p]=await tx.select().from(schema.profiles).where(eq(schema.profiles.userId,user.id));
    const profile=profileSnapshot(user,p,track);
    const {track:_track,photoId:_photo,...fields}=profile;
    validateProfile(fields,track);
    const choices=new Set((await activeTopics(tx)).flatMap(t=>[t.slug,...t.subtopics.map(s=>t.slug+'/'+s.slug)]));
    if(profile.expertise.some(value=>!choices.has(value)))throw bad('Choose current areas of expertise in your profile before applying.','profile');
    const [item]=await tx.insert(schema.contributorApplications).values({userId:user.id,track,applicationModel:NOVEMBER_APPLICATION,kind:'role_upgrade',profile,details:track==='research'?{institution:profile.institution,designation:profile.designation}:{},termsVersion:legal.terms,agreementVersion:legal.agreement}).returning();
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
    if(track==='research')await requireResearchEnabled(tx);
    if(!account.emailVerifiedAt)throw forbidden("Verify your email before continuing this application.","emailVerification");
    const [before]=await tx.select().from(schema.contributorApplications).where(and(eq(schema.contributorApplications.userId,u.id),eq(schema.contributorApplications.track,track))).for("update");
    if(!before)throw notFound();if(before.version!==input.version)throw conflict("This application changed in another session. Reload before saving.");
    if(input.action==="withdraw"){
      if(before.status!=="pending")throw conflict("Only a pending application can be withdrawn.");
      const [row]=await tx.update(schema.contributorApplications).set({status:"withdrawn",formStartedAt:new Date(),version:before.version+1,updatedAt:new Date()}).where(eq(schema.contributorApplications.id,before.id)).returning();
      await appendAudit(req,{actorId:u.id,actorEmail:u.email,action:"application.withdrawn",targetType:"application",targetId:row.id,after:{track,status:row.status,version:row.version,attempt:row.attempt},ip:clientIp(req)},tx);return row;
    }
    if(input.action==='reapply'){
      if(before.status!=='temporarily_rejected')throw conflict('Only a temporarily rejected application can be reopened after its waiting period.');
      const now=new Date(),availability=applicationReapplication(before,now);
      if(!availability?.eligible)throw conflict(availability?.availableAt?'You can reapply from '+applicationReapplicationDate(availability.availableAt)+'.':'Reapplication is not available. Contact PSF about this application.','reapplyAt');
      if(before.kind==='role_upgrade'&&!previousTracks(current.permissions,track).length)throw forbidden('Your previous contributor access is no longer active. Contact PSF before continuing this additional-role application.','applicationAccess');
      if(current.permissions.has(CONTRIBUTOR_PERMISSIONS[track]))throw conflict('Your account already has access to this contributor track. Contact PSF about your application.','applicationAccess');
      const [row]=await tx.update(schema.contributorApplications).set({status:'draft',formStartedAt:now,version:before.version+1,updatedAt:now}).where(eq(schema.contributorApplications.id,before.id)).returning();
      await appendAudit(req,{actorId:u.id,actorEmail:u.email,action:'application.reapplied',targetType:'application',targetId:row.id,before:{status:before.status,version:before.version},after:{status:row.status,version:row.version,track,attempt:before.attempt,reapplyAt:availability.availableAt},ip:clientIp(req)},tx);
      return row;
    }
    if(!["draft","returned","withdrawn"].includes(before.status))throw forbidden("This application is being reviewed and cannot be edited.");
    if(before.kind==='role_upgrade'&&!previousTracks(current.permissions,track).length)throw forbidden('Your previous contributor access is no longer active. Contact PSF before continuing this additional-role application.','applicationAccess');
    let profile=before.profile;
    const legal=input.action==='submit'?input.acceptTerms?await checkLegalAcceptance(tx,input.legalVersions,'account'):await checkRecordedAccountAcceptance(tx,before):null;
    if(input.profile){
      const {photoId:_photo,...fields}=input.profile;
      if(before.applicationModel===NOVEMBER_APPLICATION)validateProfile(fields,track);
      if(before.kind!=='signup')throw bad('Your existing profile is read-only in an additional-role application. Update it from Profile before applying.','profile');
      const previous=Array.isArray(before.profile.expertise)?before.profile.expertise:[],choices=new Set((await activeTopics(tx)).flatMap(t=>[t.slug,...t.subtopics.map(s=>t.slug+'/'+s.slug)]));
      if(new Set(input.profile.expertise).size!==input.profile.expertise.length||input.profile.expertise.some(value=>!choices.has(value)&&!previous.includes(value)))throw bad('Choose 1 to 5 current or previously selected areas of expertise.','profile.expertise');
      const saved=await saveProfile(tx,account,current,{firstName:input.profile.firstName,lastName:input.profile.lastName,...track!=='photographer'?{title:input.profile.designation,affiliation:input.profile.institution,affiliationType:track==='research'||before.applicationModel!==NOVEMBER_APPLICATION&&!!input.profile.institution?'institution':input.profile.affiliationType,expertise:input.profile.expertise}:{},...input.profile.photoId!==undefined?{photoId:input.profile.photoId}:{}},input.profileRevision);
      savedProfileRevision=saved.revision;profile={...before.profile,...input.profile,track};
    }else if(before.kind==='role_upgrade'){
      const own=await profileView(account,current,tx),p=own.profile;
      if(input.profileRevision&&input.profileRevision!==own.revision)throw conflict('Your profile changed while you were editing. Reload its saved details before continuing.','profileRevision');
      const snapshot=profileSnapshot(account,p,track),{track:_track,photoId:_photo,...fields}=snapshot;
      if(before.applicationModel===NOVEMBER_APPLICATION)validateProfile(fields,track);
      else if(!p||!p.title||p.title.trim().length<2||!p.expertise.length)throw bad('Complete your designation and areas of expertise in Profile before continuing.','profile');
      profile={...before.profile,...snapshot};savedProfileRevision=own.revision;
    }
    // Only editable application fields are accepted; minimum-length checks wait until submission.
    const legacy=before.applicationModel!==NOVEMBER_APPLICATION;
    const incoming=legacy&&track==='article'&&!Object.hasOwn(input.details,'writingSampleFileId')&&typeof before.details.writingSampleFileId==='string'?{...input.details,writingSampleFileId:before.details.writingSampleFileId}:input.details;
    let details=applicationDetailsSchema(track,before.applicationModel,input.action==='submit').parse(incoming) as Record<string,unknown>;
    if(track==='article'&&legacy)await validateApplicationWritingSample(u.id,details.writingSampleFileId,tx,input.action==='submit');
    if(track==='research'){
      await validateApplicationFile(u.id,details.idFileId,tx,input.action==='submit',!legacy);
      if(details.institution&&details.institution!==profile.institution)throw bad('Use the institution shown in your profile details for this application.','institution');
      if(details.designation&&details.designation!==profile.designation)throw bad('Use the designation shown in your profile details for this application.','designation');
    }
    if(track==='photographer'&&input.action==='submit'){
      const acceptedAt=new Date().toISOString();
      details={...details,declarationAcceptedAt:Object.fromEntries(Object.keys(details.declarations as object).map(key=>[key,acceptedAt]))};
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
