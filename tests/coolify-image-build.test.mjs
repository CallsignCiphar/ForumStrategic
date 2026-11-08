import test from 'node:test';
import assert from 'node:assert/strict';
import {planServiceRelease,SERVICE_RESOURCES} from '../deploy/coolify/service-release.mjs';
const build=await import('../deploy/coolify/image-build.mjs').catch(()=>({}));
function plan(environment){const f=structuredClone(SERVICE_RESOURCES[environment]);for(const[k,a]of Object.entries(f.apps))a.url=environment==='production'?'https://'+({api:'api',portal:'portal',cms:'cms',website:'www'}[k])+'.forumstrategic.com':k==='website'?'https://staging.forumstrategic.com':'https://psf-'+k+'-test.103.73.102.158.sslip.io';return planServiceRelease({...f,transport:'coolify-service',environment,archiveRows:421},'a'.repeat(40),environment==='production'?'main':'staging');}
test('image build specification binds exact environment, public endpoints and indexing-off labels',()=>{
 assert.equal(typeof build.imageBuildSpec,'function');
 for(const env of ['staging','production']){const p=plan(env),key=env==='staging'?'0x4AAAAAAFshcpF3NzQ8ng6N':'0x4AAAAAAFoTT38E66zo5hKv',spec=build.imageBuildSpec(p,'website',key);assert.equal(spec.reference,'psf-'+env+'-release/website:'+p.sha);assert.equal(spec.labels['psf.environment'],env);assert.equal(spec.args.ALLOW_INDEXING,'false');assert.equal(spec.args.NEXT_PUBLIC_SHOW_PREVIEW,'false');assert.equal(spec.args.SITE_URL,p.apps.find(a=>a.kind==='website').url);assert.ok(!Object.keys(spec.args).some(k=>/SECRET|PASSWORD|TOKEN|DATABASE/.test(k)));}
 assert.throws(()=>build.imageBuildSpec(plan('production'),'website','0xPublicTestKey123456'),'An arbitrary token cannot be embedded as the public site key');
 assert.throws(()=>build.imageBuildSpec(plan('production'),'postgres','0xPublicTestKey123456'));assert.throws(()=>build.imageBuildSpec(plan('production'),'api','private-secret'));
});
test('application-source digest ignores controller/docs evidence but detects code and Docker changes',()=>{
 assert.equal(typeof build.applicationDigestFromEntries,'function');
 const entries=[['frontend/app.ts','1'],['backend/route.ts','2'],['deploy/frontend.Dockerfile','3'],['pnpm-lock.yaml','4'],['shared/security.ts','5']];
 const expected=build.applicationDigestFromEntries(entries);assert.equal(build.applicationDigestFromEntries([...entries,['docs/status.md','different'],['deploy/coolify/service-host.py','different']]),expected);
 for(const path of entries.map(e=>e[0]))assert.notEqual(build.applicationDigestFromEntries(entries.map(e=>e[0]===path?[e[0],'changed']:e)),expected);
});
test('migration-source digest binds SQL, migrator and dependencies independently of UI and controller changes',()=>{
 assert.equal(typeof build.migrationDigestFromEntries,'function');
 const entries=[['backend/src/db/migrate.ts','1'],['backend/src/db/migrations/0000_start.sql','2'],['backend/src/db/migrations/meta/_journal.json','3'],['pnpm-lock.yaml','4'],['backend/package.json','5']];
 const digest=build.migrationDigestFromEntries(entries);assert.equal(build.migrationDigestFromEntries([...entries,['frontend/app.ts','different'],['deploy/coolify/service-host.py','different']]),digest);
 for(const p of entries.map(e=>e[0]))assert.notEqual(build.migrationDigestFromEntries(entries.map(e=>e[0]===p?[e[0],'changed']:e)),digest);
});
