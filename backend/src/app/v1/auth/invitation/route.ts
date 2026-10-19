import {isInvitationLinkToken,invitationLinkUnavailable} from '../../../../../../shared/auth-links';
import {LegalVersions,checkLegalAcceptance} from '@/server/legal-versions';
import {appendAudit} from '@/server/audit';
import {eq,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {api} from '@/server/route';
import {bad,body,clientIp,ok} from '@/server/http';
import {invitationByToken,invitationAccess} from '@/server/invitations';
import {hashPassword,passwordProblem} from '@/server/password';
import {checkBreachedPassword} from '@/server/signup-security';
import {limit} from '@/server/rate-limit';
import {createSession} from '@/server/session';
/** POST keeps invitation tokens out of API URLs and access logs. */
export const POST=api(async req=>{
 await limit('invitation:ip:'+clientIp(req),20,3600);
 const d=await body(req,z.discriminatedUnion('action',[z.object({action:z.literal('inspect'),token:z.string().refine(isInvitationLinkToken,invitationLinkUnavailable)}).strict(),z.object({action:z.literal('accept'),legalVersions:LegalVersions.optional(),token:z.string().refine(isInvitationLinkToken,invitationLinkUnavailable),password:z.string().min(10).max(128),acceptTerms:z.literal(true),isPublic:z.boolean().optional()}).strict()]));
 const {user}=await invitationByToken(d.token);
 if(d.action==='inspect')return db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);const {user:current}=await invitationByToken(d.token,tx),access=await invitationAccess(current.id,tx),[profile]=await tx.select({isPublic:schema.profiles.isPublic}).from(schema.profiles).where(eq(schema.profiles.userId,current.id));
  return ok({name:current.name,email:current.email,roles:access.platformRoles.map(r=>r.name),mfaRequired:access.mfaRequired,isPublic:!!profile?.isPublic});
 });
 const problem=passwordProblem(d.password,user.email,user.name);if(problem)throw bad(problem,'password');
 if(!/\p{L}/u.test(d.password)||!/[0-9]/.test(d.password))throw bad('Use at least one letter and one number.','password');
 await checkBreachedPassword(d.password);const passwordHash=await hashPassword(d.password);
 const result=await db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
  const {user:current,invitation}=await invitationByToken(d.token,tx),access=await invitationAccess(current.id,tx);
  if(!access.platformRoles.length)throw bad('This invitation no longer has an assigned role. Contact PSF.');
  const legal=await checkLegalAcceptance(tx,d.legalVersions,'account');
  await tx.update(schema.userInvitations).set({usedAt:new Date(),linkNonce:null}).where(eq(schema.userInvitations.id,invitation.id));
  await tx.update(schema.users).set({passwordHash,passwordChangedAt:new Date(),termsAcceptedAt:new Date(),termsVersion:legal.terms,emailVerifiedAt:new Date(),updatedAt:new Date()}).where(eq(schema.users.id,current.id));
  // The recipient may decline public details, but cannot self-approve a public listing.
  if(d.isPublic===false)await tx.update(schema.profiles).set({isPublic:false,publicListingApproved:false,updatedAt:new Date()}).where(eq(schema.profiles.userId,current.id));
  await appendAudit(req,{actorId:current.id,actorEmail:current.email,action:'invitation.accepted',targetType:'user',targetId:current.id,after:{termsVersion:legal.terms,agreementVersion:legal.agreement},ip:clientIp(req)},tx);
  return access.mfaRequired?await createSession(req,current.id,['reader'],true,false,tx):null;
 });
 return result?ok({next:'/portal/account?setup=2fa'},{headers:{'Set-Cookie':result.cookie}}):ok({next:'/sign-in?ready=1'});
});
