import {eq,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import type {AuthUser} from './session';
import type {AccountTransaction as Tx} from './account-security';
import {lockRoleManagement} from './role-management';
import {currentLegalVersions} from './legal-versions';
import {conflict,forbidden} from './http';
import {audit} from './audit';
const Input=z.discriminatedUnion('action',[z.object({action:z.literal('read_agreement'),version:z.string().min(1).max(100)}).strict(),z.object({action:z.enum(['dismiss','show'])}).strict()]);
export {Input as OnboardingInput};
async function state(tx:Tx,u:AuthUser){
 const canWrite=['articles.submit','reports.submit','research.submit'].some(p=>u.permissions.has(p as never));
 if(!canWrite)throw forbidden('The writing checklist is available to contributors.');
 const [profile]=await tx.select().from(schema.profiles).where(eq(schema.profiles.userId,u.id)),[saved]=await tx.select().from(schema.accountOnboarding).where(eq(schema.accountOnboarding.userId,u.id)),legal=await currentLegalVersions(tx);
 const [{started}]=await tx.execute<{started:boolean}>(sql`select exists(select 1 from submissions where author_id=${u.id}::uuid and status<>'deleted') or exists(select 1 from posts where author_id=${u.id}::uuid) as started`).then(r=>r.rows);
 const profileComplete=!!profile?.title?.trim()&&!!profile.expertise.length&&(!(u.permissions.has('research.submit')||u.permissions.has('research.review'))||!!profile.affiliation?.trim());
 const agreementRead=saved?.agreementReadVersion===legal.agreement;
 return {profileComplete,agreementRead,started,agreementVersion:legal.agreement,dismissed:!!saved?.dismissedAt,complete:profileComplete&&agreementRead&&started,startHref:u.permissions.has('articles.submit')?'/portal/articles/new':u.permissions.has('reports.submit')?'/portal/reports/new':'/portal/research/new'};
}
export async function onboarding(actor:AuthUser){return db.transaction(async tx=>state(tx,await lockRoleManagement(tx,actor,'account.self')));}
export async function updateOnboarding(req:Request,actor:AuthUser,input:z.infer<typeof Input>){return db.transaction(async tx=>{
 const u=await lockRoleManagement(tx,actor,'account.self');await tx.execute(sql`select pg_advisory_xact_lock_shared(hashtext('psf-legal-publication'))`);
 const before=await state(tx,u);
 if(input.action==='read_agreement'&&input.version!==before.agreementVersion)throw conflict('The Contributor Agreement changed. Read the current version before marking it as read.');
 const patch=input.action==='read_agreement'?{agreementReadVersion:input.version,agreementReadAt:new Date()}:input.action==='dismiss'?{dismissedAt:new Date()}:{dismissedAt:null};
 await tx.insert(schema.accountOnboarding).values({userId:u.id,...patch}).onConflictDoUpdate({target:schema.accountOnboarding.userId,set:{...patch,updatedAt:new Date()}});
 await audit(req,u,'user.onboarding_updated',{type:'user',id:u.id},undefined,{action:input.action,...input.action==='read_agreement'?{version:input.version}:{}},tx);
 return state(tx,u);
});}
