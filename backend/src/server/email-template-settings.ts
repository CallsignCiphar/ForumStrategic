import {eq} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {audit} from './audit';
import {bad,conflict} from './http';
import {lockedSettingsUser} from './platform-settings';
import {EmailCopy,readEmailTemplate,sampleEmail,templateDefinition,validateCopy} from './email-templates';
import {deliverQueuedEmail,mailConfigured} from './mail';
import {limit} from './rate-limit';
import type {AuthUser} from './session';
import {accountIsAvailable} from './account-state';
import {accessFor} from './access';
import {isSuperAdmin} from './publication-authors';
export const TemplateInput=z.object({version:z.number().int().positive(),value:EmailCopy,reason:z.string().trim().min(20).max(1000)}).strict();
export const TemplatePreview=z.object({value:EmailCopy}).strict();
export async function saveEmailTemplate(req:Request,actor:AuthUser,key:string,input:z.infer<typeof TemplateInput>){const definition=templateDefinition(key),value=validateCopy(key,input.value);return db.transaction(async tx=>{const user=await lockedSettingsUser(tx,actor),name='email_template:'+key;await tx.insert(schema.platformSettings).values({key:name,value:definition.defaults}).onConflictDoNothing();const [row]=await tx.select().from(schema.platformSettings).where(eq(schema.platformSettings.key,name)).for('update');if(row.version!==input.version)throw conflict('This template changed in another tab. Reload the current version before saving.');await tx.update(schema.platformSettings).set({value,version:row.version+1,updatedBy:user.id,updatedAt:new Date()}).where(eq(schema.platformSettings.key,name));await audit(req,user,'settings.email_template_updated',{type:'email_template',id:key},row.value,{value,reason:input.reason},tx);return readEmailTemplate(key,tx);});}
export async function testEmailTemplate(req:Request,actor:AuthUser,key:string,input:z.infer<typeof TemplatePreview>){const preview=sampleEmail(key,input.value);if(!mailConfigured())throw bad('Configure an email provider before sending a test. You can still preview the template.');await limit('email-template-test:'+actor.id,5,3600);const queued=await db.transaction(async tx=>{const user=await lockedSettingsUser(tx,actor);const [account]=await tx.select().from(schema.users).where(eq(schema.users.id,user.id));if(!account?.emailVerifiedAt)throw bad('Verify your own email address before sending a test.');const [row]=await tx.insert(schema.emailOutbox).values({to:account.email,recipientId:user.id,kind:'template_test',subject:'[PSF test] '+preview.subject,body:preview.body}).returning({id:schema.emailOutbox.id});await audit(req,user,'settings.email_template_tested',{type:'email_template',id:key},undefined,{testId:row.id},tx);return row;});await deliverQueuedEmail(queued.id);const [delivery]=await db.select({sentAt:schema.emailOutbox.sentAt,providerId:schema.emailOutbox.providerId}).from(schema.emailOutbox).where(eq(schema.emailOutbox.id,queued.id));return {id:queued.id,status:delivery?.providerId==='suppressed'?'suppressed':delivery?.sentAt?'sent':'queued'};}
/** Recheck a queued test against current verified account and settings rights before delivery. */
export async function resolveTemplateTestRecipient(userId:string|null){if(!userId)return null;const [u]=await db.select().from(schema.users).where(eq(schema.users.id,userId));if(!u||!accountIsAvailable(u)||!u.emailVerifiedAt||!u.mfaEnabled)return null;const roles=await db.select().from(schema.userRoles).where(eq(schema.userRoles.userId,userId)),legacy=['reader' as const,...roles.map(r=>r.role)],access=await accessFor(u.id,legacy);if(!isSuperAdmin({roles:legacy,platformRoles:access.platformRoles})||!access.permissions.has('settings.manage'))return null;return u.email;}
