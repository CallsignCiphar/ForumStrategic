import { createHash } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema } from '@/db/client';
import { slugify } from '@/lib/content';
import { activeTopics } from './taxonomy';
import {validOrcid} from './contributor-applications';
import {PROFILE_PLATFORM_KEYS,profileLinkProblem,type ProfileLink} from '../../../shared/profile-links';
import { bad, conflict } from './http';
import type { AccountTransaction } from './account-security';

const USERNAME_CHANGE_LIMIT = 3;

type Profile = typeof schema.profiles.$inferSelect;
type User = typeof schema.users.$inferSelect;
export type ProfileAccess = {platformRoles:{key:string}[];permissions:Set<string>};
const text=(max:number)=>z.string().trim().max(max).nullable().optional();
const namePart=z.string().trim().min(2).max(50).regex(/^[\p{L}\p{M} '\u2019-]+$/u,'Use letters, spaces, apostrophes or hyphens.');
function professionalUrl(hosts?:string[]){return z.string().trim().max(1000).refine(v=>{if(!v)return true;try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!/[\s\u0000-\u001f]/u.test(v)&&!u.hostname.endsWith('.')&&u.hostname.includes('.')&&!/^[\d.]+$/.test(u.hostname)&&!u.hostname.startsWith('[')&&!/(^|\.)(localhost|local|internal|test|invalid)$/.test(u.hostname)&&(!hosts||hosts.some(h=>u.hostname===h||u.hostname==='www.'+h));}catch{return false;}},'Enter a complete HTTPS professional profile URL.').nullable().optional();}
export const ProfileInput=z.object({
 name:z.string().trim().min(2).max(101).optional(),firstName:namePart.optional(),lastName:namePart.optional(),displayName:z.string().trim().min(2,'Enter a display name.').max(100).optional(),
 username:z.string().trim().toLowerCase().min(3).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/,'Use lowercase letters, numbers and single hyphens.').optional(),
 honorific:z.enum(['','Ms','Mr','Dr','Prof']).nullable().optional(),affiliationType:z.enum(['independent','institution']).nullable().optional(),fullBio:text(1500),showEmail:z.boolean().optional(),
 socialLinks:z.array(z.object({platform:z.enum(PROFILE_PLATFORM_KEYS),url:z.string().trim().max(1000)}).strict().refine(value=>!profileLinkProblem(value),{message:'Use a valid HTTPS address belonging to the selected platform.',path:['url']})).max(6).nullable().transform(value=>value??[]).optional(),
 coverPhotoId:z.uuid().nullable().optional(),title:text(120),affiliation:text(160),department:text(120),programme:text(120),
 graduationStatus:z.enum(['enrolled','graduated','professional']).nullable().optional(),graduationYear:z.number().int().min(1950).max(new Date().getFullYear()+15).nullable().optional(),
 bio:text(600),expertise:z.array(z.string().trim().min(2).max(200)).min(1).max(5).optional(),
 orcid:z.string().trim().refine(v=>!v||validOrcid(v),'Enter a valid ORCID iD, including its check digit.').nullable().optional(),
 scholarUrl:professionalUrl(['scholar.google.com']),linkedInUrl:professionalUrl(['linkedin.com']),xUrl:professionalUrl(['x.com','twitter.com']),website:professionalUrl(),
 photoId:z.uuid().nullable().optional(),isPublic:z.boolean().optional(),
}).strict();
export const bioLimit=(access:ProfileAccess)=>access.platformRoles.some(r=>r.key==='expert')?120:160;
export const profileRevision=(user:Pick<User,'name'|'statusVersion'>,profile:Profile|null,max:number)=>createHash('sha256').update(JSON.stringify([user.name,user.statusVersion,profile,max])).digest('hex');
export async function profileView(user:User,access:ProfileAccess,executor:Pick<typeof db,'select'>=db){
 const [profile]=await executor.select().from(schema.profiles).where(eq(schema.profiles.userId,user.id)),bioMax=bioLimit(access);
 const [photo]=profile?.photoId?await executor.select({id:schema.profilePhotos.id,alt:schema.profilePhotos.alt,credit:schema.profilePhotos.credit}).from(schema.profilePhotos).where(eq(schema.profilePhotos.id,profile.photoId)):[];
 const [cover]=profile?.coverPhotoId?await executor.select({id:schema.profilePhotos.id,alt:schema.profilePhotos.alt,credit:schema.profilePhotos.credit}).from(schema.profilePhotos).where(eq(schema.profilePhotos.id,profile.coverPhotoId)):[];
 // Each successful rename reserves its previous slug in the same transaction.
 const [{used}] = profile ? await executor.select({used:sql<number>`count(*)::int`})
  .from(schema.profileAliases).where(eq(schema.profileAliases.userId,user.id)) : [{used:0}];
 const usernameChangesRemaining = Math.max(0, USERNAME_CHANGE_LIMIT - used);
 return {name:user.name,email:user.email,usernameChangesRemaining,cover:cover?{...cover,url:'/api/v1/profile-photos/'+cover.id}:null,profile:profile??null,photo:photo?{...photo,url:'/api/v1/profile-photos/'+photo.id}:null,bioMax,research:access.permissions.has('research.submit'),canApprovePublicListing:access.platformRoles.some(r=>r.key==='expert')||access.permissions.has('research.review'),revision:profileRevision(user,profile??null,bioMax)};
}
/** Self and staff writes share validation; callers hold the role-management and target account locks. */
export async function saveProfile(tx:AccountTransaction,user:User,access:ProfileAccess,input:z.infer<typeof ProfileInput>,revision?:string,publicListingApproved?:boolean){
 const current=await profileView(user,access,tx);
 if(revision&&revision!==current.revision)throw conflict('This profile changed while you were editing. Reload its saved details before trying again.','revision');
 if(input.bio&&input.bio!==current.profile?.bio&&input.bio.length>current.bioMax)throw bad(`The biography must be ${current.bioMax} characters or fewer.`,'bio');
 if((input.firstName===undefined)!==(input.lastName===undefined))throw bad('Provide both first and last names.','firstName');
 if(input.name!==undefined&&input.firstName!==undefined&&input.name!==input.firstName+' '+input.lastName)throw bad('The full name must match the first and last names.','name');
 if(input.expertise){const active=new Set((await activeTopics(tx)).flatMap(t=>[t.slug,...t.subtopics.map(s=>t.slug+'/'+s.slug)]));if(new Set(input.expertise).size!==input.expertise.length||input.expertise.some(e=>!active.has(e)&&!current.profile?.expertise.includes(e)))throw bad('Choose 1 to 5 active topics or subtopics.','expertise');}
 if(input.orcid!==undefined&&input.orcid!==(current.profile?.orcid||''))throw bad('ORCID is no longer collected. Existing records remain in your account history.','orcid');
 if(input.socialLinks){const canonical=input.socialLinks.map(link=>new URL(link.url).href.replace(/\/$/,''));if(new Set(canonical).size!==canonical.length)throw bad('Use each profile URL only once.','socialLinks');}
 if(input.affiliationType==='institution'&&!String(input.affiliation??current.profile?.affiliation??'').trim())throw bad('Enter your institution or choose Independent.','affiliation');
 const merged={...current.profile,...input},graduation=merged.graduationStatus;
 if(graduation&&graduation!=='professional'&&!merged.graduationYear)throw bad('Enter your graduation or expected graduation year.','graduationYear');
 if(graduation==='enrolled'&&merged.graduationYear&&merged.graduationYear<new Date().getFullYear())throw bad('An expected graduation year must be the current year or later.','graduationYear');
 if(graduation==='graduated'&&merged.graduationYear&&merged.graduationYear>new Date().getFullYear())throw bad('Graduation year cannot be in the future.','graduationYear');
 const {name:fullName,username,...fields}=input,name=input.firstName!==undefined?input.firstName+' '+input.lastName:fullName,now=new Date();
 if(name&&name!==user.name)await tx.update(schema.users).set({name,updatedAt:now}).where(eq(schema.users.id,user.id));
 let slug=current.profile?.slug||(slugify(name||user.name).slice(0,36)||'contributor')+'-'+user.id.slice(0,8),changed=current.profile?.usernameChangedAt;
 if(username&&username!==slug){
  if(username.length>60)throw bad('Use at most 60 characters for a new username.','username');
  if(current.usernameChangesRemaining===0)throw conflict('You have used all three profile username changes. Contact PSF if it needs correction.','username');
  if(['admin','api','psf','psf-desk','editor','editorial-desk','pakistan-strategic-forum','support','deleted-user','former-contributor'].includes(username))throw bad('Choose another profile username.','username');
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-profile-usernames'))`);
  const [used]=await tx.select().from(schema.profiles).where(eq(schema.profiles.slug,username)),[alias]=await tx.select().from(schema.profileAliases).where(eq(schema.profileAliases.slug,username));
  // Reserve existing published byline URLs, including archive authors, without rewriting their data.
  const {currentPublicArticles}=await import('./public-visibility');const published=await currentPublicArticles();
  if(used||alias||published.some(a=>a.author.slug===username||slugify(a.author.name)===username||a.publication?.authors.some(a=>a.profileSlug===username||slugify(a.name)===username)))throw conflict('This profile username is unavailable.','username');
  const [previous] = await tx.insert(schema.profileAliases).values({slug,userId:user.id})
   .onConflictDoNothing().returning({slug:schema.profileAliases.slug});
  if(!previous)throw conflict('We could not preserve the previous profile address. Contact PSF for help.','username');
  slug=username;
  changed=now;
 }
 for(const field of ['photoId','coverPhotoId'] as const){
  const selected=input[field],prior=current.profile?.[field];
  if(selected&&selected!==prior){const [photo]=await tx.select().from(schema.profilePhotos).where(and(eq(schema.profilePhotos.id,selected),eq(schema.profilePhotos.userId,user.id))).for('update');if(!photo||photo.kind!==(field==='coverPhotoId'?'profile-cover':'profile')||photo.expiresAt&&photo.expiresAt<=now)throw bad('Upload a current image for this account.',field);const ratio=field==='coverPhotoId'?4:1;if(Math.abs(photo.width/photo.height-ratio)>.02||field==='coverPhotoId'&&(photo.width<1600||photo.height<400))throw bad(field==='coverPhotoId'?'Choose a1600 ×400 cover image.':'Choose a square profile image.',field);await tx.update(schema.profilePhotos).set({expiresAt:null}).where(eq(schema.profilePhotos.id,photo.id));}
  if(selected!==undefined&&selected!==prior&&prior)await tx.update(schema.profilePhotos).set({expiresAt:new Date(Date.now()+86400000)}).where(eq(schema.profilePhotos.id,prior));
 }

 const patch={...Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,typeof v==='string'?(v||null):v])),...(input.name!==undefined&&input.firstName===undefined?{firstName:null,lastName:null}:{}),...(graduation==='professional'?{graduationYear:null}:{}),...(input.affiliationType==='independent'?{affiliation:null}:{}),...(publicListingApproved!==undefined?{publicListingApproved:publicListingApproved&&current.canApprovePublicListing}:{}),slug,usernameChangedAt:changed,updatedAt:now};
 await tx.insert(schema.profiles).values({...patch,userId:user.id}).onConflictDoUpdate({target:schema.profiles.userId,set:patch});
 return profileView({...user,name:name||user.name},access,tx);
}

/** Capture declared name components; legacy full names are a fallback, never a replacement for saved components. */
export function applicationProfileSnapshot(user:Pick<User,'name'>,profile:Profile|null|undefined,track:'article'|'research'|'photographer'){
 const [first,...last]=user.name.trim().split(/\s+/),named=!!(profile?.firstName&&profile?.lastName);
 return {firstName:named?profile!.firstName!:first,lastName:named?profile!.lastName!:last.join(' '),institution:profile?.affiliation||'',designation:profile?.title||'',expertise:profile?.expertise||[],affiliationType:profile?.affiliationType==='institution'?'institution' as const:'independent' as const,track,photoId:profile?.photoId||null};
}
