import {eq,sql} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {audit} from './audit';
import {bad,conflict} from './http';
import type {AuthUser} from './session';
import {requireSettingsUser,lockedSettingsUser} from './platform-settings';
import {consumeReauthentication,type SensitiveAction} from './reauthentication';
import {limit} from './rate-limit';
import {integrationInput,type IntegrationChange,type IntegrationVersion} from './integration-input';
import {providerRow,providerRuntime,providerView,providerViews} from './provider-runtime';
import {sealIntegrationSecrets,openIntegrationSecrets,redactIntegrationReason} from './integration-secrets';
import {validateProvider} from './provider-validation';
import {integrationAction,type IntegrationKind} from '../../../shared/provider-integrations';
import type {z} from 'zod';
import {revalidateSite} from './revalidate';
export async function listProviderIntegrations(req:Request){await requireSettingsUser(req);const items=await providerViews();await requireSettingsUser(req);return {items};}
/** Consume the proof before external I/O; commit only after rechecking current role, session and version. */
async function prepare(req:Request,actor:AuthUser,kind:IntegrationKind,version:number){
 await limit('provider-integration:'+actor.id,20,600);
 return db.transaction(async tx=>{const fresh=await lockedSettingsUser(tx,actor);await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'psf-provider:'+kind}))`);const row=await providerRow(kind,tx);if((row?.version||0)!==version)throw conflict('This connection changed. Reload it before continuing.');await consumeReauthentication(tx,req,fresh,integrationAction(kind) as SensitiveAction);return row;});
}
async function lockCurrent(tx:Parameters<Parameters<typeof db.transaction>[0]>[0],actor:AuthUser,kind:IntegrationKind,version:number){const fresh=await lockedSettingsUser(tx,actor);await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'psf-provider:'+kind}))`);const old=await providerRow(kind,tx);if((old?.version||0)!==version)throw conflict('This connection changed while the provider was being checked. Reload and try again.');return {fresh,old};}
async function changed(){await revalidateSite(['videos','home','platform']);}
export async function saveProviderIntegration(req:Request,actor:AuthUser,kind:IntegrationKind,input:z.infer<typeof IntegrationChange>,transport?:typeof fetch){
 const parsed=integrationInput(kind,input),old=await prepare(req,actor,kind,input.version);
 let previous:Record<string,string>={};try{previous=old?.secretCipher?openIntegrationSecrets(kind,old.secretCipher):(await providerRuntime(kind)).secrets;}catch{if(!Object.keys(parsed.secrets).length)throw bad('Reconnect with new credentials. Stored credentials need review.');}
 // A new newsletter vendor cannot inherit another vendor’s key.
 if(kind==='NEWSLETTER'&&old&&old.config.provider!==parsed.config.provider)previous={};
 const secrets={...previous,...parsed.secrets};for(const name of Object.keys(secrets))if(kind==='CLOUDFLARE'&&(name==='apiToken'&&!parsed.config.zoneId||name==='turnstileSecret'&&!parsed.config.turnstileSiteKey))delete secrets[name];
 const check=await validateProvider(kind,parsed.config,secrets,{turnstileToken:input.turnstileToken,transport});
 if(!check.ok){await requireSettingsUser(req);throw bad(check.message);}
 await db.transaction(async tx=>{const {fresh,old:current}=await lockCurrent(tx,actor,kind,input.version);const value={config:parsed.config,secretCipher:Object.keys(secrets).length?sealIntegrationSecrets(kind,secrets):null,connected:true,verification:check.verification,lastTestedAt:new Date(),lastError:null,updatedBy:fresh.id,updatedAt:new Date(),version:input.version+1};
 if(current)await tx.update(schema.providerIntegrations).set(value).where(eq(schema.providerIntegrations.id,current.id));else await tx.insert(schema.providerIntegrations).values({kind,...value});
 await audit(req,fresh,'integration.saved',{type:'integration',id:kind},current?{config:current.config,connected:current.connected,version:current.version}:undefined,{config:parsed.config,connected:true,version:value.version,verification:check.verification,reason:redactIntegrationReason(input.reason,previous,secrets)},tx);});
 await changed();return {integration:await providerView(kind),message:check.message};
}
export async function testProviderIntegration(req:Request,actor:AuthUser,kind:IntegrationKind,input:z.infer<typeof IntegrationVersion>&{turnstileToken?:string},transport?:typeof fetch){
 const old=await prepare(req,actor,kind,input.version);const runtime=await providerRuntime(kind);if(!runtime.connected)throw bad('Connect this provider before testing it.');
 const check=await validateProvider(kind,runtime.config,runtime.secrets,{turnstileToken:input.turnstileToken,transport});
 await db.transaction(async tx=>{const {fresh,old:current}=await lockCurrent(tx,actor,kind,input.version);
 if(current)await tx.update(schema.providerIntegrations).set({verification:check.verification,lastTestedAt:new Date(),lastError:check.ok?null:check.message,version:current.version+1,updatedAt:new Date(),updatedBy:fresh.id}).where(eq(schema.providerIntegrations.id,current.id));
 await audit(req,fresh,'integration.tested',{type:'integration',id:kind},undefined,{source:old?'managed':'deployment',successful:check.ok,verification:check.verification,reason:redactIntegrationReason(input.reason,runtime.secrets)},tx);});
 return {integration:await providerView(kind),message:check.message,successful:check.ok};
}
export async function disconnectProviderIntegration(req:Request,actor:AuthUser,kind:IntegrationKind,input:z.infer<typeof IntegrationVersion>){
 await prepare(req,actor,kind,input.version);
 await db.transaction(async tx=>{const {fresh,old}=await lockCurrent(tx,actor,kind,input.version);let secrets:Record<string,string>={};try{secrets=old?.secretCipher?openIntegrationSecrets(kind,old.secretCipher):{};}catch{/* Removing unreadable credentials is allowed. */}
 if(kind==='CLOUDFLARE'&&old?.connected&&old.config.turnstileSiteKey&&!(process.env.TURNSTILE_SECRET_KEY&&(process.env.TURNSTILE_SITE_KEY||process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY)))throw conflict('Restore deployment-managed Turnstile keys before disconnecting this widget. Public security checks must remain available.');
 const value={config:{},secretCipher:null,connected:false,version:input.version+1,verification:'not_tested',lastTestedAt:null,lastError:null,updatedAt:new Date(),updatedBy:fresh.id};if(old)await tx.update(schema.providerIntegrations).set(value).where(eq(schema.providerIntegrations.id,old.id));else await tx.insert(schema.providerIntegrations).values({kind,...value});await audit(req,fresh,'integration.disconnected',{type:'integration',id:kind},old?{config:old.config,connected:old.connected,version:old.version}:undefined,{connected:false,version:value.version,reason:redactIntegrationReason(input.reason,secrets)},tx);});await changed();return {integration:await providerView(kind),message:kind==='CLOUDFLARE'?'Managed connection removed. Deployment-managed bot protection remains in force.':'Provider disconnected. Its stored credentials were removed.'};
}
