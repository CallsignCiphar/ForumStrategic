/** Public provider metadata only. Credentials never belong in these DTOs. */
export const INTEGRATION_KINDS=['YOUTUBE','GOOGLE_ANALYTICS','CLOUDFLARE','NEWSLETTER'] as const;
export type IntegrationKind=typeof INTEGRATION_KINDS[number];
export const INTEGRATION_SECRET_KEYS={YOUTUBE:['apiKey'],GOOGLE_ANALYTICS:[],CLOUDFLARE:['apiToken','turnstileSecret'],NEWSLETTER:['apiKey']} as const;
export type IntegrationVerification='not_tested'|'configuration_valid'|'credentials_verified'|'failed';
export type IntegrationView={kind:IntegrationKind;config:Record<string,string>;source:'managed'|'deployment'|'none';connected:boolean;configured:boolean;version:number;secretFields:Record<string,boolean>;verification:IntegrationVerification;lastTestedAt:string|null;lastError:string|null;updatedAt:string|null};
export const integrationAction=(kind:IntegrationKind)=>'settings:integrations:'+kind;
