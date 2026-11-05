import assert from 'node:assert/strict';
import {api,ApiRequestError} from '../frontend/src/lib/api.ts';
const original=globalThis.fetch;let checks=0;
try{
 for(const failure of [new DOMException('Private network details','TimeoutError'),new TypeError('Private upstream address')]){
  globalThis.fetch=async(_input,init)=>{assert.ok(init?.signal instanceof AbortSignal);checks++;throw failure;};
  await assert.rejects(api.taxonomy(),error=>{assert.ok(error instanceof ApiRequestError);assert.equal(error.status,503);assert.ok(!error.message.includes('Private'));error.message='Safe framework rendering context: '+error.message;assert.match(error.message,/Safe framework/);checks+=4;return true;});checks++;
 }
 globalThis.fetch=async()=>new Response('not-json',{status:200});await assert.rejects(api.taxonomy(),error=>{assert.ok(error instanceof ApiRequestError);assert.equal(error.status,502);checks+=2;return true;});checks++;
 globalThis.fetch=async()=>Response.json({error:{message:'Choose an active topic.',field:'topic'}},{status:400});await assert.rejects(api.taxonomy(),error=>{assert.ok(error instanceof ApiRequestError);assert.equal(error.status,400);assert.equal(error.message,'Choose an active topic.');assert.equal(error.field,'topic');checks+=4;return true;});checks++;
 globalThis.fetch=async()=>Response.json({topics:[]});assert.deepEqual(await api.taxonomy(),{topics:[]});checks++;
 console.log(JSON.stringify({authority:'Controlled fetch failures including a real readonly DOMException; no external provider',observedAt:new Date().toISOString(),environment:'isolated-local-test',passed:true,checks,scope:'Network/readonly DOMException and malformed JSON normalization; bounded fetch signal; backend validation and successful payload preserved'}));
}finally{globalThis.fetch=original;}
