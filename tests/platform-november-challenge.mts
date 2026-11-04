/** Local-only abuse-check transport regression. No real challenge or provider credential is used. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
import {validateChallenge} from '../backend/src/server/signup-security.ts';
import {db,schema} from '../backend/src/db/client.ts';
import {createRequire} from 'node:module';
const {eq}=createRequire(new URL('../backend/package.json',import.meta.url))('drizzle-orm');
assertIsolatedPlatformTarget(process.env.DATABASE_URL);
assert.equal((await db.select().from(schema.providerIntegrations).where(eq(schema.providerIntegrations.kind,'CLOUDFLARE'))).length,0,'No managed Cloudflare configuration may be overridden by this test.');
let checks=1,calls=0;
const savedFetch=globalThis.fetch,saved={NODE_ENV:process.env.NODE_ENV,TURNSTILE_SECRET_KEY:process.env.TURNSTILE_SECRET_KEY,APP_ORIGINS:process.env.APP_ORIGINS};
const secret='owned-synthetic-turnstile-contract-secret',token='owned-synthetic-challenge';
const env=process.env as Record<string,string|undefined>;
const yes=(value:unknown)=>{assert.ok(value);checks++;},equal=(a:unknown,b:unknown)=>{assert.deepEqual(a,b);checks++;};
let responder:()=>Response|Promise<Response>=()=>Response.json({success:true,hostname:'www.localhost',action:'signup'});
globalThis.fetch=(async(url:any,init:any)=>{calls++;equal(String(url),'https://challenges.cloudflare.com/turnstile/v0/siteverify');equal(init.method,'POST');equal(init.redirect,'error');equal(init.cache,'no-store');equal(JSON.parse(init.body),{secret,response:token});yes(init.signal instanceof AbortSignal);return responder();}) as typeof fetch;
async function denied(status:number,code:string){await assert.rejects(validateChallenge(token,'signup'),(error:any)=>{equal(error.status,status);equal(error.code,code);yes(!error.message.includes(secret));return true;});checks++;}
try{
 env.NODE_ENV='production';env.APP_ORIGINS='http://www.localhost:3001, http://research.localhost:3001';delete env.TURNSTILE_SECRET_KEY;
 await denied(503,'verification_unavailable');equal(calls,0);
 env.TURNSTILE_SECRET_KEY=secret;
 await assert.rejects(validateChallenge(undefined,'signup'),(error:any)=>error.status===400&&error.field==='challengeToken');checks++;equal(calls,0);
 await validateChallenge(token,'signup');checks++;
 for(const body of [{success:false,hostname:'www.localhost',action:'signup'},{success:true,hostname:'evil.invalid',action:'signup'},{success:true,hostname:'www.localhost.evil.invalid',action:'signup'},{success:true,hostname:'www.localhost',action:'reset'},{success:true,action:'signup'}]){responder=()=>Response.json(body);await denied(400,'bad_request');}
 for(const body of [{success:'true',hostname:'www.localhost',action:'signup'},{success:1,hostname:'www.localhost',action:'signup'},{hostname:'www.localhost',action:'signup'},{success:true,hostname:null,action:'signup'}]){responder=()=>Response.json(body);await denied(503,'verification_unavailable');}
 for(const status of [301,400,403,429,500]){responder=()=>Response.json({secret},{status});await denied(503,'verification_unavailable');}
 for(const value of ['not JSON '+secret,'x'.repeat(262145)]){responder=()=>new Response(value);await denied(503,'verification_unavailable');}
 responder=()=>new Response('x',{headers:{'Content-Length':'262145'}});await denied(503,'verification_unavailable');
 responder=()=>new Response(new Uint8Array([0xc3,0x28]));await denied(503,'verification_unavailable');
 responder=()=>{throw Error('Sensitive upstream '+secret);};await denied(503,'verification_unavailable');
 const receipt={observedAt:new Date().toISOString(),passed:true,checks,scope:'Actual validateChallenge fail-closed contract with simulated fixed-origin Siteverify responses on the owned loopback QA database. No real challenge solved or external key used.',externalNetwork:false,productionChanged:false,stagingChanged:false,verified:['Production missing secret refuses requests without network','Missing token rejected before network','Boolean success, exact action and configured hostname mandatory','Redirects, upstream errors, invalid UTF-8/JSON, oversized declared/streamed bodies and thrown errors fail closed without provider-body/secret disclosure','Request retains no-store, redirect prohibition and AbortSignal deadline']};
 await fs.writeFile(new URL('../docs/platform-november-2026/CHALLENGE-TRANSPORT-VERIFICATION.json',import.meta.url),JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{globalThis.fetch=savedFetch;for(const [key,value] of Object.entries(saved)){if(value===undefined)delete env[key];else env[key]=value;}}
