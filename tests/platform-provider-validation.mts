/** Contract transport only: no external credentials, mail, visitors or provider accounts. */
import assert from 'node:assert/strict';import fs from 'node:fs/promises';
import {validateProvider,providerJson} from '../backend/src/server/provider-validation.ts';
let checks=0,calls:any[]=[];const eq=(a:unknown,b:unknown)=>{assert.deepEqual(a,b);checks++;},yes=(v:unknown)=>{assert.ok(v);checks++;};
const key='synthetic-contract-provider-key',channelId='UC'+'a'.repeat(22),zoneId='a'.repeat(32);
const response=(value:any,init:ResponseInit={})=>new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'},...init});
const transport=(value:any):typeof fetch=>(async(url:any,init:any)=>{calls.push({url:String(url),init});return response(value);}) as typeof fetch;
const good=await validateProvider('YOUTUBE',{channelId},{apiKey:key},{transport:transport({items:[{id:channelId}]})});eq(good.verification,'credentials_verified');eq(good.ok,true);eq(new URL(calls[0].url).hostname,'www.googleapis.com');eq(calls[0].init.headers['X-Goog-Api-Key'],key);yes(!calls[0].url.includes(key));eq(calls[0].init.redirect,'error');eq(calls[0].init.cache,'no-store');
for(const items of [[],[{id:'UC'+'b'.repeat(22)}]])eq((await validateProvider('YOUTUBE',{channelId},{apiKey:key},{transport:transport({items})})).ok,false);
const noNetwork=(async()=>{throw Error('Network must not be used.');}) as typeof fetch;
eq((await validateProvider('YOUTUBE',{channelId},{},{transport:noNetwork})).ok,false);eq((await validateProvider('GOOGLE_ANALYTICS',{measurementId:'G-ABCD1234'},{},{transport:noNetwork})).verification,'configuration_valid');
for(const status of [301,400,401,403,429,500]){const result=await validateProvider('YOUTUBE',{channelId},{apiKey:key},{transport:(async()=>response({secret:key},{status})) as typeof fetch});eq(result.ok,false);yes(!JSON.stringify(result).includes(key));}
eq((await validateProvider('YOUTUBE',{channelId},{apiKey:key},{transport:transport({private:key})})).ok,false);
eq((await validateProvider('YOUTUBE',{channelId},{apiKey:key},{transport:(async()=>new Response('malformed '+key)) as typeof fetch})).ok,false);
eq((await validateProvider('YOUTUBE',{channelId},{apiKey:key},{transport:(async()=>{throw Error('Sensitive upstream '+key);}) as typeof fetch})).ok,false);
for(const url of ['http://www.googleapis.com/','https://evil.invalid/','https://www.googleapis.com.evil.invalid/','https://user@www.googleapis.com/','https://www.googleapis.com:444/','https://us2.api.mailchimp.com.evil.invalid/','https://127.0.0.1/']){await assert.rejects(providerJson(new URL(url),{},noNetwork));checks++;}
await assert.rejects(providerJson(new URL('https://api.brevo.com/v3/contacts/lists/1'),{},(async()=>new Response('x',{headers:{'Content-Length':'262145'}})) as typeof fetch));checks++;
await assert.rejects(providerJson(new URL('https://api.brevo.com/v3/contacts/lists/1'),{},(async()=>new Response('x'.repeat(262145))) as typeof fetch));checks++;
eq((await validateProvider('NEWSLETTER',{provider:'other',listId:'list'},{apiKey:key},{transport:noNetwork})).ok,false);
eq((await validateProvider('NEWSLETTER',{provider:'brevo',listId:'42'},{apiKey:key},{transport:transport({id:42})})).ok,true);yes(calls.at(-1).url.endsWith('/v3/contacts/lists/42'));eq(calls.at(-1).init.headers['api-key'],key);
eq((await validateProvider('NEWSLETTER',{provider:'brevo',listId:'42'},{apiKey:key},{transport:transport({id:43})})).ok,false);
eq((await validateProvider('NEWSLETTER',{provider:'mailchimp',listId:'list'},{apiKey:key+'-us12'},{transport:transport({id:'list'})})).ok,true);eq(new URL(calls.at(-1).url).hostname,'us12.api.mailchimp.com');yes(calls.at(-1).init.headers.Authorization.startsWith('Basic '));
eq((await validateProvider('NEWSLETTER',{provider:'mailchimp',listId:'list'},{apiKey:key},{transport:noNetwork})).ok,false);
eq((await validateProvider('CLOUDFLARE',{zoneId},{apiToken:key},{transport:transport({success:true,result:{id:zoneId,status:'active'}})})).ok,true);
for(const status of ['pending','moved','deleted'])eq((await validateProvider('CLOUDFLARE',{zoneId},{apiToken:key},{transport:transport({success:true,result:{id:zoneId,status}})})).ok,false);
eq((await validateProvider('CLOUDFLARE',{zoneId},{},{transport:noNetwork})).ok,false);
const cf={turnstileSiteKey:'owned-contract-site-key'},secret={turnstileSecret:key},options={allowedHosts:['www.localhost'],turnstileToken:'owned-test-challenge',transport:transport({success:true,hostname:'www.localhost',action:'integration-test'})};
eq((await validateProvider('CLOUDFLARE',cf,secret,options)).ok,true);eq(JSON.parse(calls.at(-1).init.body),{secret:key,response:'owned-test-challenge'});eq(calls.at(-1).init.method,'POST');
for(const value of [{success:false,hostname:'www.localhost',action:'integration-test'},{success:true,hostname:'evil.invalid',action:'integration-test'},{success:true,hostname:'www.localhost',action:'signup'},{success:true,action:'integration-test'}])eq((await validateProvider('CLOUDFLARE',cf,secret,{...options,transport:transport(value)})).ok,false);
eq((await validateProvider('CLOUDFLARE',cf,secret,{transport:noNetwork})).ok,false);
const receipt={observedAt:new Date().toISOString(),passed:true,checks,scope:'Fixed-origin, redirect-free, byte/time-bounded provider validation with explicit simulated responses; no external account verification',externalNetwork:false,verified:['YouTube channel identity and key in header','GA format-only status is never credential verification','Brevo numeric list and Mailchimp data-centre/audience identity','Cloudflare active-zone and exact challenge hostname/action','Wrong credentials, malformed, redirects, oversized bodies and upstream failures do not leak provider response bodies'],productionChanged:false,stagingChanged:false};await fs.writeFile(new URL('../docs/platform-november-2026/PROVIDER-TRANSPORT-VERIFICATION.json',import.meta.url),JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
