import {requireResearchEnabled} from "./research-module";
import {LegalVersions,checkLegalAcceptance} from './legal-versions';
import {appendAudit} from "./audit";
import type {SecurityContext} from "./security-context";
import { emailIsBlocked, lockEmail } from "./email-blocklist";
import { randomInt } from "node:crypto";
import { and, eq, gt, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { TERMS_VERSION, CONTRIBUTOR_AGREEMENT_VERSION } from "@/lib/legal";
import { activeTopics } from "@/server/taxonomy";
import { randomToken, safeEqual, sha256, signValue } from "./crypto";
import { bad, HttpError, tooMany } from "./http";
import { hashPassword, passwordProblem } from "./password";
import { mailConfigured, queueEmail } from "./mail";
import { limit } from "./rate-limit";
import { slugify } from "@/lib/content";
import { validateChallenge, checkBreachedPassword } from "./signup-security";
import {ApplicationProfile,ContributorTrackInput,profileRequirements,NOVEMBER_APPLICATION} from './contributor-applications';
const HOUR = 3600000;
export const SignupInput = ApplicationProfile.extend({
 legalVersions:LegalVersions.optional(),track:ContributorTrackInput,
 email:z.string().trim().toLowerCase().email().max(254),password:z.string().min(10).max(128),
 acceptTerms:z.literal(true,{message:'Confirm that you are 16 or over and accept the agreements.'}),challengeToken:z.string().max(2048).optional(),
}).strict().superRefine((value,ctx)=>profileRequirements(value,value.track,ctx));
const otp = () => randomInt(0,1000000).toString().padStart(6,"0");
export { emailBlockKey } from "./email-blocklist";
const otpDigest=(id:string,code:string)=>signValue("signup-otp",id+":"+code);
export const maskEmail=(email:string)=>email.slice(0,1)+"***@"+email.split("@")[1];
const codeMail=(email:string,code:string)=>queueEmail(email,"signup_otp","Verify your PSF email",`Your Pakistan Strategic Forum verification code is ${code}.\n\nIt expires in 10 minutes and can be used once. Do not share it with anyone. If you did not apply to PSF, ignore this message.`,undefined,{key:"otp",variables:{code}});
export async function startSignup(data:z.infer<typeof SignupInput>,req:Request|null=null){
  if(data.track==="research")await requireResearchEnabled();
  const choices=new Set((await activeTopics()).flatMap(t=>[t.slug,...t.subtopics.map(s=>t.slug+"/"+s.slug)]));
  if(data.expertise.some(e=>!choices.has(e))||new Set(data.expertise).size!==data.expertise.length)throw bad("Choose 1 to 5 active topics or subtopics.","expertise");
  const problem=passwordProblem(data.password,data.email,data.firstName);if(problem)throw bad(problem,"password");
  if(!/[\p{L}]/u.test(data.password)||!/[0-9]/.test(data.password))throw bad("Use at least one letter and one number.","password");
  await limit("signup:email:"+sha256(data.email),5,3600);
  await validateChallenge(data.challengeToken,"signup");
  await checkBreachedPassword(data.password);
  if(!mailConfigured())throw new HttpError(503,"email_unavailable","Applications are temporarily unavailable. Please try again later.");
  const passwordHash=await hashPassword(data.password), challenge=randomToken(), code=otp();
  const now=new Date();
  const row=await db.transaction(async tx=>{
    if(data.track==="research")await requireResearchEnabled(tx);
    const legal=await checkLegalAcceptance(tx,data.legalVersions,"account");
    await lockEmail(tx,data.email);
    const [exists]=await tx.select({id:schema.users.id}).from(schema.users).where(eq(schema.users.email,data.email));
    const blocked=await emailIsBlocked(tx,data.email);
    if(exists||blocked)return null; // Same response shape; never reveal an existing account.
    const [previous]=await tx.select().from(schema.pendingSignups).where(eq(schema.pendingSignups.email,data.email));
    if(previous&&now.getTime()-previous.lastSentAt.getTime()<60000)throw tooMany("Wait 60 seconds before requesting another code.");
    const profile={track:data.track,firstName:data.firstName,lastName:data.lastName,expertise:data.expertise,institution:data.institution,designation:data.designation,affiliationType:data.track==='research'?'institution' as const:data.affiliationType,applicationModel:NOVEMBER_APPLICATION};
    const id=previous?.id??crypto.randomUUID();
    const value={email:data.email,passwordHash,profile,tokenHash:sha256(challenge),otpHash:otpDigest(id,code),otpExpiresAt:new Date(now.getTime()+600000),expiresAt:new Date(now.getTime()+24*HOUR),attempts:0,lastSentAt:now,termsAcceptedAt:now,termsVersion:legal.terms,agreementVersion:legal.agreement};
    if(previous)await tx.update(schema.pendingSignups).set(value).where(eq(schema.pendingSignups.id,id));
    else await tx.insert(schema.pendingSignups).values({...value,id});
    await appendAudit(req,{action:previous?"signup.pending_updated":"signup.pending_created",targetType:"pending_signup",targetId:id,after:{track:data.track}},tx);
    return {id,email:data.email};
  });
  if(row){await codeMail(row.email,code);await appendAudit(req,{action:"auth.otp_queued",targetType:"pending_signup",targetId:row.id});}
  return {challenge,email:maskEmail(data.email),resendAfter:60,expiresIn:600};
}
export async function resendSignup(challenge:string,req:Request|null=null){
  const now=new Date(), code=otp();
  const row=await db.transaction(async tx=>{
    const [p]=await tx.select().from(schema.pendingSignups).where(and(eq(schema.pendingSignups.tokenHash,sha256(challenge)),gt(schema.pendingSignups.expiresAt,now))).for("update");
    if(!p)return null;
    if(p.profile.track==="research")await requireResearchEnabled(tx);
    if(now.getTime()-p.lastSentAt.getTime()<60000)throw tooMany("Wait 60 seconds before requesting another code.");
    await limit("signup:email:"+sha256(p.email),5,3600);
    await tx.update(schema.pendingSignups).set({otpHash:otpDigest(p.id,code),otpExpiresAt:new Date(now.getTime()+600000),attempts:0,lastSentAt:now}).where(eq(schema.pendingSignups.id,p.id));return p;
  });
  if(row){await codeMail(row.email,code);await appendAudit(req,{action:"auth.otp_queued",targetType:"pending_signup",targetId:row.id});}
  return {resendAfter:60,expiresIn:600};
}
/** Wrong-code counters commit even when verification fails. Success consumes the pending record atomically. */
export async function verifySignup(challenge:string,code:string,context?:SecurityContext,req:Request|null=null){
  const result=await db.transaction(async tx=>{
    const [hint]=await tx.select({email:schema.pendingSignups.email}).from(schema.pendingSignups).where(eq(schema.pendingSignups.tokenHash,sha256(challenge)));
    if(!hint)return null;
    await lockEmail(tx,hint.email);
    const [p]=await tx.select().from(schema.pendingSignups).where(eq(schema.pendingSignups.tokenHash,sha256(challenge))).for("update");
    const now=new Date();if(!p||p.expiresAt<=now||p.otpExpiresAt<=now||p.attempts>=5)return null;
    if(!safeEqual(p.otpHash,otpDigest(p.id,code))){await tx.update(schema.pendingSignups).set({attempts:p.attempts+1}).where(eq(schema.pendingSignups.id,p.id));return null;}
    if(p.profile.track==="research")await requireResearchEnabled(tx);
    // Serialize with a concurrent signup verification or administrative block of this email.
    await lockEmail(tx,p.email);
    const blocked=await emailIsBlocked(tx,p.email);
    const [existing]=await tx.select({id:schema.users.id}).from(schema.users).where(eq(schema.users.email,p.email));
    if(blocked||existing)return null;
    const name=p.profile.firstName+" "+p.profile.lastName;
    const [user]=await tx.insert(schema.users).values({email:p.email,name,passwordHash:p.passwordHash,passwordChangedAt:now,emailVerifiedAt:now,termsAcceptedAt:p.termsAcceptedAt,termsVersion:p.termsVersion}).returning();
    await tx.insert(schema.profiles).values({userId:user.id,firstName:p.profile.firstName,lastName:p.profile.lastName,slug:(slugify(name).slice(0,36)||"contributor")+"-"+user.id.slice(0,8),expertise:p.profile.expertise,affiliation:p.profile.institution||null,affiliationType:p.profile.track==='research'?'institution':p.profile.affiliationType||'independent',title:p.profile.designation||null});
    const {applicationModel:pendingModel,...applicationProfile}=p.profile;
    await tx.insert(schema.contributorApplications).values({userId:user.id,track:p.profile.track,applicationModel:pendingModel||"legacy",profile:applicationProfile,signupContext:context,termsVersion:p.termsVersion,agreementVersion:p.agreementVersion});
    await appendAudit(req,{action:"auth.otp_verified",actorId:user.id,actorEmail:user.email,targetType:"user",targetId:user.id},tx);
    await tx.delete(schema.pendingSignups).where(eq(schema.pendingSignups.id,p.id));
    return {id:user.id,name,email:user.email,track:p.profile.track};
  });
  if(!result){await appendAudit(req,{action:"auth.otp_failed",result:"failed"});throw bad("That code is invalid or has expired. Request a new code and try again.","code");}
  return result;
}
