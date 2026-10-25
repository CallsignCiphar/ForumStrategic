/** Loopback-only production HTTP provider fixture. Never preload this in the website or a deployed API.
 * The real login route still validates token, hostname, action and lockout policy.
 * Only the external provider response is controlled; real provider acceptance remains a release gate.
 */
import assert from 'node:assert/strict';
const database=new URL(process.env.DATABASE_URL||'http://invalid');
assert.equal(database.hostname,'127.0.0.1');assert.equal(database.port,'5433');assert.equal(database.pathname,'/psf_platform_v1');
assert.equal(process.env.NODE_ENV,'production');assert.equal(process.env.PSF_QA_PROVIDER_FIXTURE,'local-login-only');
assert.equal(process.env.TURNSTILE_SECRET_KEY,'local-login-provider-fixture');
assert.equal(process.env.PSF_TEST_CHALLENGE_TOKEN,'local-login-contract-token');
assert.ok(process.argv.includes('4010')&&process.argv.includes('127.0.0.1'),'Bind the isolated fixture server to loopback:4010 only.');
const originalFetch=globalThis.fetch;
globalThis.fetch=async(input,init)=>{
 const address=typeof input==='string'?input:input instanceof URL?input.href:input.url;
 if(address==='https://challenges.cloudflare.com/turnstile/v0/siteverify'){
  let body;try{body=JSON.parse(String(init?.body||''));}catch{body={};}
  const success=body.secret===process.env.TURNSTILE_SECRET_KEY&&body.response===process.env.PSF_TEST_CHALLENGE_TOKEN;
  return Response.json({success,hostname:'www.localhost',action:'login',...success?{}:{'error-codes':['invalid-input-response']}});
 }
 return originalFetch(input,init);
};
