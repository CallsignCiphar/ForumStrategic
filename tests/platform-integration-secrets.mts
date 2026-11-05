/** Security properties of write-only provider storage, without any provider/network/database access. */
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {sealIntegrationSecrets,openIntegrationSecrets,redactIntegrationReason} from '../backend/src/server/integration-secrets.ts';
import {integrationInput,IntegrationChange} from '../backend/src/server/integration-input.ts';
import {encrypt,decrypt} from '../backend/src/server/crypto.ts';
let checks=0;const ok=(value:unknown)=>{assert.ok(value);checks++;},eq=(a:unknown,b:unknown)=>{assert.deepEqual(a,b);checks++;},denied=(run:()=>unknown)=>{assert.throws(run);checks++;};
const previous=process.env.SESSION_SECRET;process.env.SESSION_SECRET=randomBytes(48).toString('base64url');
try{
 const raw={apiKey:'owned-contract-key-'+randomBytes(20).toString('hex')},a=sealIntegrationSecrets('YOUTUBE',raw),b=sealIntegrationSecrets('YOUTUBE',raw);ok(a!==b);ok(!a.includes(raw.apiKey));eq(openIntegrationSecrets('YOUTUBE',a),raw);denied(()=>openIntegrationSecrets('NEWSLETTER',a));denied(()=>openIntegrationSecrets('CLOUDFLARE',a));
 const parts=a.split('.');for(const index of [1,2,3]){const modified=[...parts];modified[index]=(modified[index].startsWith('a')?'b':'a')+modified[index].slice(1);denied(()=>openIntegrationSecrets('YOUTUBE',modified.join('.')));}
 for(const value of ['',a+'.extra',a.replace('v1.','v2.'),'v1.a.b.c','x'.repeat(32769)])denied(()=>openIntegrationSecrets('YOUTUBE',value));
 const secret=process.env.SESSION_SECRET;process.env.SESSION_SECRET=randomBytes(48).toString('base64url');denied(()=>openIntegrationSecrets('YOUTUBE',a));process.env.SESSION_SECRET=secret;
 for(const value of [{},{apiToken:'wrong-provider'},{apiKey:''},{apiKey:'a\nmalformed-header'},{apiKey:'x'.repeat(8193)}])denied(()=>sealIntegrationSecrets('YOUTUBE',value));
 denied(()=>sealIntegrationSecrets('GOOGLE_ANALYTICS',{apiKey:'not-permitted'}));
 const mfaPlain='owned-existing-MFA-format-check',mfa=encrypt(mfaPlain);eq(decrypt(mfa),mfaPlain);denied(()=>openIntegrationSecrets('YOUTUBE',mfa));denied(()=>decrypt(a));
 const parsed=IntegrationChange.parse({version:0,config:{channelId:'UC'+'a'.repeat(22)},secrets:{apiKey:''},reason:'Store only the public provider configuration.'});eq(integrationInput('YOUTUBE',parsed).secrets,{});
 denied(()=>integrationInput('YOUTUBE',{...parsed,secrets:{apiToken:'not-a-youtube-key'}}));denied(()=>integrationInput('YOUTUBE',{...parsed,config:{channelId:'not-a-channel'}}));denied(()=>integrationInput('YOUTUBE',{...parsed,config:{channelId:'UC'+'a'.repeat(22),apiKey:raw.apiKey}}));
 eq(integrationInput('GOOGLE_ANALYTICS',{...parsed,config:{measurementId:'g-abcd1234'},secrets:{}}).config,{measurementId:'G-ABCD1234'});denied(()=>integrationInput('GOOGLE_ANALYTICS',{...parsed,config:{measurementId:'G-ABCD1234'},secrets:raw}));
 denied(()=>integrationInput('NEWSLETTER',{...parsed,config:{provider:'brevo',listId:'1/../contacts'}}));denied(()=>integrationInput('NEWSLETTER',{...parsed,config:{provider:'mailchimp',listId:'other?token=hidden'}}));
 eq(integrationInput('CLOUDFLARE',{...parsed,config:{zoneId:'a'.repeat(32)},secrets:{apiToken:'owned-zone-contract-token'}}).config,{zoneId:'a'.repeat(32),turnstileSiteKey:''});
 eq(redactIntegrationReason('Do not log '+raw.apiKey+' or '+raw.apiKey,raw),'Do not log [redacted] or [redacted]');
 process.env.SESSION_SECRET='short';denied(()=>sealIntegrationSecrets('YOUTUBE',raw));
 console.log(JSON.stringify({passed:true,checks,scope:'AAD provider binding; random nonces; tamper/wrong-key rejection; bounded strict secrets/config; MFA-format separation; safe audit reason redaction',networkAccess:false,databaseChanged:false}));
}finally{if(previous===undefined)delete process.env.SESSION_SECRET;else process.env.SESSION_SECRET=previous;}
