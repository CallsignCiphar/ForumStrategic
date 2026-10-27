import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {body,HttpError} from '../backend/src/server/http';
const require=createRequire(import.meta.url),{z}=require('../backend/node_modules/zod');
const schema=z.object({text:z.string()}),encoder=new TextEncoder();let checks=0;
const request=(bytes:Uint8Array,headers:Record<string,string>={})=>new Request('http://localhost/test',{method:'POST',body:bytes as BodyInit,headers});
async function rejects(req:Request,status:number,limit=200000){await assert.rejects(body(req,schema,limit),e=>e instanceof HttpError&&e.status===status);checks++;}
assert.deepEqual(await body(request(encoder.encode('{"text":"okay"}')),schema),{text:'okay'});checks++;
const exact=encoder.encode(JSON.stringify({text:'پاکستان 🌐'}));assert.equal((await body(request(exact),schema,exact.length)).text,'پاکستان 🌐');checks++;
await rejects(request(exact),413,exact.length-1);
await rejects(request(encoder.encode('{}'),{'content-length':'999999'}),413);
await rejects(request(new Uint8Array([123,34,116,101,120,116,34,58,34,0xc3,0x28,34,125])),400);
await rejects(request(encoder.encode('{broken')),400);
assert.deepEqual(await body(new Request('http://localhost/test',{method:'POST'}),z.object({})),{});checks++;
// Split a multi-byte character across transport chunks: decoding must happen after collection.
const stream=new ReadableStream({start(c){for(const b of exact)c.enqueue(new Uint8Array([b]));c.close();}});
assert.equal((await body(new Request('http://localhost/test',{method:'POST',body:stream,duplex:'half'} as RequestInit),schema,exact.length)).text,'پاکستان 🌐');checks++;
let cancelled=false,pulled=0;
const oversized=new ReadableStream({pull(c){pulled++;c.enqueue(new Uint8Array(32768));},cancel(){cancelled=true;}});
await rejects(new Request('http://localhost/test',{method:'POST',body:oversized,duplex:'half',headers:{'content-length':'1'}} as RequestInit),413,65536);
assert.ok(cancelled);assert.ok(pulled<=4);checks+=2;
const failed=new ReadableStream({start(c){c.error(new Error('private upstream detail'));}});
await rejects(new Request('http://localhost/test',{method:'POST',body:failed,duplex:'half'} as RequestInit),400);
console.log(JSON.stringify({passed:true,checks,productionChanged:false}));
