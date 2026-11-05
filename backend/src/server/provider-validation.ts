import {z} from 'zod';
import type {IntegrationKind,IntegrationVerification} from '../../../shared/provider-integrations';
export type ProviderCheck={ok:boolean;verification:IntegrationVerification;message:string};
const failure=(message:string):ProviderCheck=>({ok:false,verification:'failed',message});
/** Only fixed provider origins are reachable. No redirects, user URLs or provider error bodies escape. */
export async function providerJson(url:URL,init:RequestInit={},transport:typeof fetch=fetch){
 const allowed=url.protocol==='https:'&&(!url.port||url.port==='443')&&!url.username&&!url.password&&['www.googleapis.com','api.cloudflare.com','challenges.cloudflare.com','api.brevo.com'].includes(url.hostname)||url.protocol==='https:'&&!url.port&&!url.username&&!url.password&&/^us\d{1,4}\.api\.mailchimp\.com$/.test(url.hostname);
 if(!allowed)throw Error('Provider address is not allowed.');
 const response=await transport(url,{...init,headers:{Accept:'application/json',...init.headers},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
 if(!response.ok){await response.body?.cancel();throw Error('Provider request was not accepted.');}
 if(Number(response.headers.get('content-length')||0)>262144){await response.body?.cancel();throw Error('Provider response was too large.');}
 const reader=response.body?.getReader();if(!reader)throw Error('Provider returned no data.');let size=0;const chunks:Uint8Array[]=[];
 try{for(;;){const next=await reader.read();if(next.done)break;size+=next.value.byteLength;if(size>262144){await reader.cancel();throw Error('Provider response was too large.');}chunks.push(next.value);}}finally{reader.releaseLock();}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks,size))) as unknown;
}
export async function validateProvider(kind:IntegrationKind,config:Record<string,string>,secrets:Record<string,string>,options:{turnstileToken?:string;transport?:typeof fetch;allowedHosts?:string[]}={}):Promise<ProviderCheck>{
 const transport=options.transport||fetch;
 try{
  if(kind==='GOOGLE_ANALYTICS')return {ok:true,verification:'configuration_valid',message:'Measurement ID format checked. Property ownership and event delivery require acceptance in Google Analytics.'};
  if(kind==='YOUTUBE'){
   if(!secrets.apiKey)return failure('Enter a YouTube Data API key.');
   const url=new URL('https://www.googleapis.com/youtube/v3/channels');url.search=new URLSearchParams({id:config.channelId,part:'id',maxResults:'1'}).toString();
   const data=z.object({items:z.array(z.object({id:z.string()})).max(1)}).parse(await providerJson(url,{headers:{'X-Goog-Api-Key':secrets.apiKey}},transport));
   return data.items.some(row=>row.id===config.channelId)?{ok:true,verification:'credentials_verified',message:'YouTube accepted the key and returned the configured public channel.'}:failure('The key did not return the configured channel. Check the public channel ID.');
  }
  if(kind==='NEWSLETTER'){
   if(config.provider==='other')return failure('Select Mailchimp or Brevo. Another provider needs a supported adapter before it can be connected.');
   if(!secrets.apiKey)return failure('Enter the newsletter provider API key.');
   if(config.provider==='brevo'){
    const data=z.object({id:z.number().int()}).parse(await providerJson(new URL('https://api.brevo.com/v3/contacts/lists/'+config.listId),{headers:{'api-key':secrets.apiKey}},transport));
    if(String(data.id)!==config.listId)return failure('The configured Brevo list was not returned.');
   }else{
    const dc=secrets.apiKey.match(/-(us\d{1,4})$/)?.[1];if(!dc)return failure('Use a Mailchimp API key with its us data-centre suffix.');
    const data=z.object({id:z.string()}).parse(await providerJson(new URL('https://'+dc+'.api.mailchimp.com/3.0/lists/'+encodeURIComponent(config.listId)),{headers:{Authorization:'Basic '+Buffer.from('psf:'+secrets.apiKey).toString('base64')}},transport));
    if(data.id!==config.listId)return failure('The configured Mailchimp audience was not returned.');
   }
   return {ok:true,verification:'credentials_verified',message:'Provider credentials can read the selected audience. Subscription delivery is checked separately.'};
  }
  if(config.zoneId){
   if(!secrets.apiToken)return failure('Enter a Cloudflare API token with access to this zone.');
   const data=z.object({success:z.literal(true),result:z.object({id:z.string(),status:z.string()})}).parse(await providerJson(new URL('https://api.cloudflare.com/client/v4/zones/'+config.zoneId),{headers:{Authorization:'Bearer '+secrets.apiToken}},transport));
   if(data.result.id!==config.zoneId||data.result.status!=='active')return failure('The token must return the configured active Cloudflare zone.');
  }
  if(config.turnstileSiteKey){
   if(!secrets.turnstileSecret)return failure('Enter the secret for this Turnstile widget.');
   if(!options.turnstileToken)return failure('Complete the new widget’s verification check before saving or testing this pair.');
   if(process.env.NODE_ENV==='production'&&(/^[123]x0{8,}/.test(config.turnstileSiteKey)||/^[123]x0{8,}/.test(secrets.turnstileSecret)))return failure('Production cannot use Cloudflare test credentials.');
   const data=z.object({success:z.boolean(),hostname:z.string().optional(),action:z.string().optional()}).parse(await providerJson(new URL('https://challenges.cloudflare.com/turnstile/v0/siteverify'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret:secrets.turnstileSecret,response:options.turnstileToken})},transport));
   const hosts=options.allowedHosts||(process.env.APP_ORIGINS||'').split(',').filter(Boolean).flatMap(value=>{try{return[new URL(value.trim()).hostname];}catch{return[];}});
   if(!data.success||data.action!=='integration-test'||!data.hostname||!hosts.includes(data.hostname))return failure('The widget check expired or did not match this site. Complete a new check.');
  }
  return {ok:true,verification:'credentials_verified',message:'The configured Cloudflare credentials passed their requested checks. Cache and firewall permissions require separate operational acceptance.'};
 }catch{return failure('The provider could not verify this configuration. Check its identifiers, credentials, permissions and service availability. Existing connections are retained.');}
}
