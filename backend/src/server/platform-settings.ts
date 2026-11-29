import {bustLive} from '@/lib/live';
import {revalidateSite} from './revalidate';
import {eq,inArray,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {audit} from './audit';
import {bad,clientIp,conflict,forbidden} from './http';
import {requireUser,type AuthUser} from './session';
import {isSuperAdmin} from './publication-authors';
import {lockRoleManagement} from './role-management';
import {ROLES} from './permissions';
import {isRetiredSystemRole} from './platform-permissions';
import {CONFIG_SCHEMAS,CONFIG_DEFAULTS,readConfig,inRanges,type ConfigKey,type ConfigValue} from './platform-config';
import {geoIpStatus} from './geoip';
import {stat} from 'node:fs/promises';
import {consumeReauthentication} from './reauthentication';
export const SettingChange=z.object({version:z.number().int().positive(),value:z.unknown(),reason:z.string().trim().min(20,'Enter a reason of at least 20 characters.').max(1000,'Use at most 1,000 characters for the reason.')}).strict();
export const BumpConsent=z.object({version:z.number().int().positive(),reason:z.string().trim().min(20,'Enter a reason of at least 20 characters.').max(1000,'Use at most 1,000 characters for the reason.'),confirm:z.literal('REPROMPT')}).strict();
export async function requireSettingsUser(req:Request){const u=await requireUser(req,'settings.manage');if(!isSuperAdmin(u))throw forbidden();return u;}
export async function requireSettingUser(req:Request,key:ConfigKey){
 if(key==='modules')return requireUser(req,'settings.modules');
 if(key==='maintenance'){
  const actor=await requireUser(req,'settings.maintenance');
  if(!isSuperAdmin(actor))throw forbidden();
  return actor;
 }
 return requireSettingsUser(req);
}
export async function lockedSettingsUser(tx:Parameters<Parameters<typeof db.transaction>[0]>[0],actor:AuthUser){const fresh=await lockRoleManagement(tx,actor,'settings.manage');if(!isSuperAdmin(fresh))throw forbidden();return fresh;}
export async function settingsOverview(req:Request){await requireSettingsUser(req);const data=Object.fromEntries(await Promise.all((Object.keys(CONFIG_SCHEMAS) as ConfigKey[]).map(async key=>[key,await readConfig(key)])));const integrations=await integrationStatus(),roles=await db.select({key:schema.platformRoles.key,name:schema.platformRoles.name}).from(schema.platformRoles);await requireSettingsUser(req);return {settings:data,integrations,mfaRoles:roles.filter(role=>!isRetiredSystemRole(role.key)).sort((a,b)=>a.name.localeCompare(b.name)),timezone:'Asia/Karachi',currentIp:clientIp(req),fixed:{minimumIndependentReviews:2,mandatoryMfa:'Staff and peer reviewers',loginWindowMinutes:15,activityLogRetention:'Retained indefinitely; append-only',deletedContentRetention:'Recoverable until authorised permanent deletion; removed-URL tombstones and immutable audit history remain'}};}
export async function saveSetting(req:Request,actor:AuthUser,key:ConfigKey,input:z.infer<typeof SettingChange>){
 if(key==='general'||(await readConfig(key)).locked)throw forbidden('These settings are locked and cannot be changed here.');
 if(key==='consent')throw bad('Use the consent-version action to request new choices.');
 const value=CONFIG_SCHEMAS[key].parse(input.value);
 const saved=await db.transaction(async tx=>{
  const fresh=key==='modules'?await lockRoleManagement(tx,actor,'settings.modules'):key==='maintenance'?await lockRoleManagement(tx,actor,'settings.maintenance'):await lockedSettingsUser(tx,actor);
  if(key==='maintenance'&&!isSuperAdmin(fresh))throw forbidden();
  if(key==='security'){
   const p=value as ConfigValue<'security'>,ip=clientIp(req);
   if(inRanges(ip,p.blockedIpRanges))throw bad('The blocklist includes your current address. Remove that range before saving.','value.blockedIpRanges');
   if(p.adminIpRanges.length&&!inRanges(ip,p.adminIpRanges))throw bad('The admin allowlist must include your current trusted address. Check proxy configuration before enabling it.','value.adminIpRanges');
   if(p.additionalMfaRoleKeys.length){const keys=await tx.select({key:schema.platformRoles.key}).from(schema.platformRoles).where(inArray(schema.platformRoles.key,p.additionalMfaRoleKeys));if(p.additionalMfaRoleKeys.some(k=>!keys.some(r=>r.key===k)&&!(ROLES as readonly string[]).includes(k)))throw bad('One of the selected roles is no longer available. Reload the roles.','value.additionalMfaRoleKeys');}
  }
  await tx.insert(schema.platformSettings).values({key,value:CONFIG_DEFAULTS[key]}).onConflictDoNothing();
  const [row]=await tx.select().from(schema.platformSettings).where(eq(schema.platformSettings.key,key)).for('update');
  if(row.locked)throw forbidden('These settings are locked and cannot be changed here.');
  if(row.version!==input.version)throw conflict('These settings changed. Reload the current version before saving.');
  if(key==='maintenance'||key==='security')await consumeReauthentication(tx,req,fresh,key==='maintenance'?'settings:maintenance':'settings:security');
  await tx.update(schema.platformSettings).set({value,version:row.version+1,updatedBy:fresh.id,updatedAt:new Date()}).where(eq(schema.platformSettings.key,key));
  if(key==='retention'){
   // A tighter policy shortens existing deadlines; a later increase never extends a stored deadline.
   const days=(value as ConfigValue<'retention'>).applicationIdDays;
   await tx.execute(sql`update private_files f set delete_after=least(f.delete_after, a.decided_at+${days}*interval '1 day') from (select details->>'idFileId' file_id,min(decided_at) decided_at from contributor_applications where decided_at is not null group by details->>'idFileId') a where a.file_id=f.id::text and f.purpose='application_id' and f.deleted_at is null`);
  }
  await audit(req,fresh,key==='maintenance'?'settings.maintenance_updated':'settings.'+key+'_updated',{type:'settings',id:key},row.value,{value,reason:input.reason},tx);
  return readConfig(key,tx);
 });
 if(key==='modules'){bustLive();await revalidateSite(['articles','home','topics','research','atlas']);}
 return saved;
}
export async function bumpConsent(req:Request,actor:AuthUser,input:z.infer<typeof BumpConsent>){return db.transaction(async tx=>{const fresh=await lockedSettingsUser(tx,actor);await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-consent-policy'))`);await tx.insert(schema.platformSettings).values({key:'consent',value:CONFIG_DEFAULTS.consent}).onConflictDoNothing();const row=await readConfig('consent',tx);const [locked]=await tx.select().from(schema.platformSettings).where(eq(schema.platformSettings.key,'consent')).for('update');if(locked.version!==input.version)throw conflict('The cookie policy version changed. Reload before requesting new choices.');const revision=row.value.revision+1,value={revision,version:CONFIG_DEFAULTS.consent.version+'.'+revision};await tx.update(schema.platformSettings).set({value,version:locked.version+1,updatedBy:fresh.id,updatedAt:new Date()}).where(eq(schema.platformSettings.key,'consent'));await audit(req,fresh,'settings.cookie_version_bumped',{type:'settings',id:'consent'},locked.value,{...value,reason:input.reason},tx);return readConfig('consent',tx);});}
async function modifiedAt(file:string|undefined){if(!file)return null;try{const info=await stat(file);return info.isFile()?info.mtime.toISOString():null;}catch{return null;}}
export async function integrationStatus(){const geo=await geoIpStatus();return {youtube:{keyConfigured:!!process.env.YOUTUBE_API_KEY,connectionVerified:false},turnstile:{secretConfigured:!!process.env.TURNSTILE_SECRET_KEY,siteKeyConfigured:!!(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY||process.env.TURNSTILE_SITE_KEY),connectionVerified:false},mail:{provider:process.env.RESEND_API_KEY?'Resend':process.env.SMTP_URL?'SMTP':'Not configured',configured:!!(process.env.RESEND_API_KEY||process.env.SMTP_URL),domainVerified:false,webhookConfigured:!!process.env.RESEND_WEBHOOK_SECRET,sourceSenders:Object.fromEntries(['CONTACT','CORRECTIONS','ADVERTISE','COPYRIGHT'].map(k=>[k.toLowerCase(),!!process.env['MAIL_FORM_'+k+'_FROM']]))},geoip:{...geo,lastUpdated:await modifiedAt(process.env.GEOIP_COUNTRY_DB),cityLastUpdated:await modifiedAt(process.env.GEOIP_CITY_DB)}};}
