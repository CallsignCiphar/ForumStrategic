import test from 'node:test';
import assert from 'node:assert/strict';
import { flushChanges, localDateTime, type QueueRefs } from '../cms/src/lib/save-queue';
import { safeReturnTo } from '../portal/src/lib/navigation';
const refs = (patch = { title: 'First' }): QueueRefs<{title:string}> => ({ pending:{current:patch}, inflight:{current:null}, blocked:{current:null} });
test('failed save rejects publication gate and retains the newest edit for retry', async () => {
 const r=refs(); let published=false;
 await assert.rejects(async()=>{await flushChanges(r,async()=>{r.pending.current={title:'Newer'};throw Error('offline');});published=true;},/offline/);
 assert.equal(published,false); assert.equal(r.pending.current.title,'Newer'); assert.equal(r.inflight.current,null);
 const sent:unknown[]=[];await flushChanges(r,async p=>{sent.push(p)}); assert.deepEqual(sent,[{title:'Newer'}]);
});
test('concurrent flushes drain edits in sequence without duplicates', async () => {
 const r=refs(); const sent:unknown[]=[]; let release!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve});
 const send=async(p:unknown)=>{sent.push(p);if(sent.length===1)await gate;};
 const first=flushChanges(r,send);r.pending.current={title:'Second'};const second=flushChanges(r,send);release();await Promise.all([first,second]);
 assert.deepEqual(sent,[{title:'First'},{title:'Second'}]);assert.deepEqual(r.pending.current,{});
});
test('409 blocks automatic retry and retains draft for recovery',async()=>{
 const r=refs();let calls=0;const send=async()=>{calls++;throw Object.assign(Error('conflict'),{status:409})};
 await assert.rejects(flushChanges(r,send),/conflict/);await assert.rejects(flushChanges(r,send),/conflict/);assert.equal(calls,1);assert.equal(r.pending.current.title,'First');
});
test('datetime-local retains local wall clock',()=>{
 const date=new Date(2026,9,9,16,45); assert.equal(localDateTime(date),'2026-10-09T16:45');
});
const portal='https://portal.forumstrategic.com';const site='https://www.forumstrategic.com';
test('sign-in keeps submission type, query, and allowed public destinations',()=>{
 for(const path of ['/submissions/new?type=brief','/submissions/new?type=scholars#form',site+'/articles/example','https://research.forumstrategic.com/papers']) assert.equal(safeReturnTo(path,portal,site),path);
 assert.equal(safeReturnTo('https://research.forumstrategic.com/',portal,'https://forumstrategic.com'),'https://research.forumstrategic.com/');
});
test('sign-in rejects external, credentialed, script and malformed redirects',()=>{
 for(const path of ['//evil.example','https://portal.forumstrategic.com.evil.example','javascript:alert(1)','https://user@www.forumstrategic.com','/\\evil.example','/login?next=/login','/signup','https://evil.example','\n/dashboard']) assert.equal(safeReturnTo(path,portal,site),'/dashboard');
});
