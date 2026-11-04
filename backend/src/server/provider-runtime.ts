import {eq} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {readConfig,type ConfigReader} from './platform-config';
import {openIntegrationSecrets} from './integration-secrets';
import {INTEGRATION_KINDS,INTEGRATION_SECRET_KEYS,type IntegrationKind,type IntegrationView,type IntegrationVerification} from '../../../shared/provider-integrations';
export const providerRow=async(kind:IntegrationKind,reader:ConfigReader=db)=>(await reader.select().from(schema.providerIntegrations).where(eq(schema.providerIntegrations.kind,kind)))[0];
async function deployment(kind:IntegrationKind,reader:ConfigReader=db){
 if(kind==='YOUTUBE')return {config:{channelId:(await readConfig('integrations',reader)).value.youtubeChannelId},secrets:{apiKey:process.env.YOUTUBE_API_KEY||''}};
 if(kind==='CLOUDFLARE')return {config:{zoneId:process.env.CLOUDFLARE_ZONE_ID||'',turnstileSiteKey:process.env.TURNSTILE_SITE_KEY||process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY||''},secrets:{apiToken:process.env.CLOUDFLARE_API_TOKEN||'',turnstileSecret:process.env.TURNSTILE_SECRET_KEY||''}};
 return {config:{} as Record<string,string>,secrets:{} as Record<string,string>};
}
/** The managed tombstone overrides old YouTube settings; Cloudflare never removes deployment abuse protection. */
export async function providerRuntime(kind:IntegrationKind,reader:ConfigReader=db){
 const row=await providerRow(kind,reader);
 if(row){
  if(!row.connected&&kind!=='CLOUDFLARE')return {config:{} as Record<string,string>,secrets:{} as Record<string,string>,source:'managed' as const,version:row.version,connected:false};
  if(row.connected){const secrets=row.secretCipher?openIntegrationSecrets(kind,row.secretCipher):{};return {config:row.config,secrets,source:'managed' as const,version:row.version,connected:true};}
 }
 const value=await deployment(kind,reader),connected=kind==='YOUTUBE'?!!value.config.channelId&&!!value.secrets.apiKey:kind==='CLOUDFLARE'?!!value.config.zoneId&&!!value.secrets.apiToken||!!value.config.turnstileSiteKey&&!!value.secrets.turnstileSecret:false;
 return {...value,source:connected?'deployment' as const:'none' as const,version:row?.version||0,connected};
}
export async function providerView(kind:IntegrationKind,reader:ConfigReader=db):Promise<IntegrationView>{
 const row=await providerRow(kind,reader),value=row?{...await deployment(kind,reader),source:'managed' as const,connected:row.connected}:await providerRuntime(kind,reader),config=row?.config||value.config;let fields:Record<string,boolean>={};
 try{const managed=row?.secretCipher?openIntegrationSecrets(kind,row.secretCipher):value.secrets;fields=Object.fromEntries(INTEGRATION_SECRET_KEYS[kind].map(key=>[key,!!managed[key]]));}catch{fields=Object.fromEntries(INTEGRATION_SECRET_KEYS[kind].map(key=>[key,true]));}
 return {kind,config,source:row?'managed':value.source,connected:row?.connected??value.connected,configured:Object.values(config).some(Boolean),version:row?.version||0,secretFields:fields,verification:(row?.verification||'not_tested') as IntegrationVerification,lastTestedAt:row?.lastTestedAt?.toISOString()||null,lastError:row?.lastError||null,updatedAt:row?.updatedAt?.toISOString()||null};
}
export const providerViews=()=>Promise.all(INTEGRATION_KINDS.map(kind=>providerView(kind)));
export async function turnstileRuntime(){const value=await providerRuntime('CLOUDFLARE');if(value.connected&&value.config.turnstileSiteKey&&value.secrets.turnstileSecret)return {siteKey:value.config.turnstileSiteKey,secret:value.secrets.turnstileSecret};const deployed=await deployment('CLOUDFLARE');return {siteKey:deployed.config.turnstileSiteKey||'',secret:deployed.secrets.turnstileSecret||''};}
