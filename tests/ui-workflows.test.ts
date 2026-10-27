import test from 'node:test';
import assert from 'node:assert/strict';
import { flushChanges, localDateTime, type QueueRefs } from '../cms/src/lib/save-queue';
import {isPsfPublicationAddress} from '../backend/src/server/inbox-publication-url';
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

test('publication enquiries accept original domains and the exact isolated staging origin',()=>{
 const context={production:true,siteUrl:'https://psf-stage.example.invalid'};
 for(const value of ['https://forumstrategic.com/articles/original','https://www.forumstrategic.com/reports/report','https://research.forumstrategic.com/papers/paper','https://psf-stage.example.invalid/articles/article#corrections'])assert.equal(isPsfPublicationAddress(value,context),true,value);
 for(const value of ['https://psf-stage.example.invalid.evil.invalid/articles/a','https://evil.invalid/articles/a','http://psf-stage.example.invalid/articles/a','https://psf-stage.example.invalid:8443/articles/a'])assert.equal(isPsfPublicationAddress(value,context),false,value);
});
test('publication enquiries reject credentialed, non-web, malformed and spoofed addresses',()=>{
 const context={production:true,siteUrl:'https://psf-stage.example.invalid'};
 for(const value of ['https://user@forumstrategic.com/articles/a','https://user:pass@psf-stage.example.invalid/articles/a','javascript:alert(1)','file:///articles/a','//www.forumstrategic.com/articles/a','https://www.forumstrategic.com:444/articles/a','https://www.forumstrategic.com/articles/%ZZ','https://www.forumstrategic.com.evil.invalid/articles/a','https://www.forumstrategic.com\\@evil.invalid/articles/a','https://psf-stage.example.invalid/articles/a b'])assert.equal(isPsfPublicationAddress(value,context),false,value);
 assert.equal(isPsfPublicationAddress('http://unverified.example.invalid/articles/a',{production:true,siteUrl:'http://unverified.example.invalid'}),false);
});
test('local production QA accepts only its configured loopback origin without broadening production hosts',()=>{
 const context={production:true,siteUrl:'http://www.localhost:3001'};
 assert.equal(isPsfPublicationAddress('http://www.localhost:3001/articles/a',context),true);
 for(const value of ['http://www.localhost:3002/articles/a','http://localhost:3001/articles/a','http://www.localhost.evil.invalid:3001/articles/a','https://www.localhost:3001/articles/a'])assert.equal(isPsfPublicationAddress(value,context),false,value);
 assert.equal(isPsfPublicationAddress('http://www.localhost:3001/articles/a',{production:true,siteUrl:'https://www.forumstrategic.com',localOrigins:['http://www.localhost:3001']}),false);
 assert.equal(isPsfPublicationAddress('http://www.localhost:3001/articles/a',{production:false,localOrigins:['http://www.localhost:3001']}),true);
});


test('notification date groups use the API PKT day across UTC midnight and retain each page row once',async()=>{
 const {notificationGroups}=await import('../shared/notification-groups');
 const a={id:'current',createdAt:'2026-12-31T20:01:00Z'},b={id:'prior',createdAt:'2026-12-31T18:59:59Z'},c={id:'utc-next',createdAt:'2027-01-01T01:00:00Z'};
 const groups=notificationGroups([c,a,b],'2027-01-01T01:30:00Z');
 assert.deepEqual(groups.map(g=>g.key),['today','earlier']);assert.equal(groups[0].label,'Today · 1 January 2027');assert.deepEqual(groups.map(g=>g.items.map(x=>x.id)),[['utc-next','current'],['prior']]);
 assert.deepEqual(notificationGroups([],a.createdAt),[]);assert.deepEqual(notificationGroups([b],a.createdAt).map(g=>g.key),['earlier']);
});

test('booking recovery preserves duration and never rounds a sub-minute end back into a paused reservation',async()=>{
 const {nextWindowAfter,pktDate,overlap}=await import('../frontend/src/lib/advertising');
 const duration=7*86400000;
 for(const end of ['2026-11-01T18:59:00.000Z','2026-11-01T18:59:00.001Z','2026-11-01T18:59:59.999Z']){
  const next=nextWindowAfter(end,duration),start=pktDate(next.start),finish=pktDate(next.end);
  assert.equal(new Date(finish).getTime()-new Date(start).getTime(),duration);
  assert.equal(overlap({startsAt:'2026-10-25T00:00:00.000Z',endsAt:end},{startsAt:start,endsAt:finish}),false);
  assert.ok(new Date(start).getTime()-new Date(end).getTime()>=0&&new Date(start).getTime()-new Date(end).getTime()<60000);
 }
 assert.equal(nextWindowAfter('2026-11-01T18:59:00.000Z',duration).start,'2026-11-01T23:59');
 assert.equal(nextWindowAfter('2026-11-01T18:59:00.001Z',duration).start,'2026-11-02T00:00');
});


test('durable worker schedules tolerate startup offsets and DB timestamp latency without missing a full interval',async()=>{
 const {scheduleBackgroundJob}=await import('../backend/src/server/job-schedule');
 const {JOB_SPECS}=await import('../backend/src/server/job-specs');
 for(const spec of JOB_SPECS){
  let now=0,sequence=0,unrefs=0,lastDurableStart=-Infinity;
  const queue:{at:number;repeat:number;run:()=>void;sequence:number}[]=[],runs:number[]=[];
  const add=(run:()=>void,ms:number,repeat:number)=>{queue.push({at:now+ms,repeat,run,sequence:sequence++});return {unref(){unrefs++;}};};
  scheduleBackgroundJob(spec,()=>{if(now-lastDurableStart<spec.intervalMs)return;lastDurableStart=now+100;runs.push(now);},{setTimeout:(run,ms)=>add(run,ms,0),setInterval:(run,ms)=>add(run,ms,ms)});
  const end=spec.startAfterMs+spec.intervalMs*3+60000;
  while(queue.length){queue.sort((a,b)=>a.at-b.at||a.sequence-b.sequence);const next=queue.shift()!;if(next.at>end)break;now=next.at;next.run();if(next.repeat)queue.push({...next,at:now+next.repeat});}
  assert.equal(runs[0],spec.startAfterMs,spec.key+' preserves its initial stagger');assert.ok(runs.length>=3,spec.key+' repeats');
  for(let i=1;i<runs.length;i++)assert.ok(runs[i]-runs[i-1]<=spec.intervalMs+30000,spec.key+' cannot wait an extra full interval after a not-due poll');
  assert.equal(unrefs,2,spec.key+' timers must not keep a terminating API process alive');
 }
});
