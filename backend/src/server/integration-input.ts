import {z} from 'zod';
import {INTEGRATION_KINDS,INTEGRATION_SECRET_KEYS,type IntegrationKind} from '../../../shared/provider-integrations';
import {bad} from './http';
const line=(max:number)=>z.string().trim().max(max).refine(value=>!/[\u0000-\u001f\u007f]/.test(value),'Use a single line of text.');
export const ProviderKind=z.enum(INTEGRATION_KINDS);
export const ProviderConfig={
 YOUTUBE:z.object({channelId:line(24).regex(/^UC[A-Za-z0-9_-]{22}$/,'Use the public channel ID beginning with UC.')} ).strict(),
 GOOGLE_ANALYTICS:z.object({measurementId:line(40).toUpperCase().regex(/^G-[A-Z0-9]{4,30}$/,'Use a Google Analytics measurement ID beginning with G-.')}).strict(),
 CLOUDFLARE:z.object({zoneId:line(32).regex(/^[a-f0-9]{32}$/,'Use the32-character Cloudflare zone ID.').or(z.literal('')).default(''),turnstileSiteKey:line(100).regex(/^[A-Za-z0-9_-]{10,100}$/,'Check the public Turnstile site key.').or(z.literal('')).default('')}).strict().refine(value=>!!value.zoneId||!!value.turnstileSiteKey,'Configure the zone connection, Turnstile, or both.'),
 NEWSLETTER:z.object({provider:z.enum(['mailchimp','brevo','other']),listId:line(100).min(1,'Enter the audience or list ID.')}).strict(),
};
const secret=line(8192).refine(value=>!value||value.length>=10,'Check the complete credential; leave it blank to keep the saved value.');
const SecretFields=z.object({apiKey:secret.optional(),apiToken:secret.optional(),turnstileSecret:secret.optional()}).strict();
export const IntegrationChange=z.object({version:z.number().int().min(0),config:z.unknown(),secrets:SecretFields.default({}),reason:line(1000).min(20),turnstileToken:line(2048).optional()}).strict();
export const IntegrationVersion=z.object({version:z.number().int().min(0),reason:line(1000).min(20)}).strict();
export function integrationInput(kind:IntegrationKind,input:z.infer<typeof IntegrationChange>){const config=ProviderConfig[kind].parse(input.config),allowed:readonly string[]=INTEGRATION_SECRET_KEYS[kind];if(Object.entries(input.secrets).some(([name,value])=>!!value&&!allowed.includes(name)))throw bad('Use the credential fields for this provider.','secrets');const secrets=Object.fromEntries(Object.entries(input.secrets).filter(([,value])=>!!value)) as Record<string,string>;if(kind==='NEWSLETTER'){const selected=config as z.infer<typeof ProviderConfig.NEWSLETTER>;if(selected.provider==='brevo'&&!/^[1-9]\d{0,9}$/.test(selected.listId))throw bad('Use the numeric Brevo list ID.','listId');if(selected.provider==='mailchimp'&&!/^[A-Za-z0-9_-]{1,100}$/.test(selected.listId))throw bad('Check the Mailchimp audience ID.','listId');}return {config:config as Record<string,string>,secrets};}
