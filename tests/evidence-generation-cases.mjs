import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {sourcesDigest,claimsDigest} from '../tools/november-evidence.mjs';
import {verifyCurrentGeneration} from '../tools/evidence-generations.mjs';
async function fixture(run){const root=await fs.mkdtemp(path.join(os.tmpdir(),'psf-generation-'));try{await fs.mkdir(path.join(root,'frontend/src'),{recursive:true});await fs.writeFile(path.join(root,'frontend/src/page.tsx'),'export default function Page(){return null;}');const manifest={projectId:'psf',journeys:[{id:'sample',runtimeStatus:'unknown'}],reviewBinding:{allowlist:['frontend/src/page.tsx'],sourceDigest:'',reviewedDigest:''}};manifest.reviewBinding.sourceDigest=await sourcesDigest(root,manifest.reviewBinding.allowlist);manifest.reviewBinding.reviewedDigest=claimsDigest(manifest);await run(root,manifest);}finally{await fs.rm(root,{recursive:true,force:true});}}
test('active generation verifies current code without asserting runtime or launch acceptance',()=>fixture(async(root,m)=>{assert.equal((await verifyCurrentGeneration(root,m)).sourceFiles,1);assert.equal(m.journeys[0].runtimeStatus,'unknown');}));
test('active generation rejects current source edits',()=>fixture(async(root,m)=>{await fs.writeFile(path.join(root,'frontend/src/page.tsx'),'changed');await assert.rejects(verifyCurrentGeneration(root,m),/source.*drift/i);}));
test('active generation rejects edited claims even if source is unchanged',()=>fixture(async(root,m)=>{m.journeys[0].runtimeStatus='healthy';await assert.rejects(verifyCurrentGeneration(root,m),/claims.*drift/i);}));
test('active generation rejects new unbound runtime files',()=>fixture(async(root,m)=>{await fs.writeFile(path.join(root,'frontend/src/unreviewed.ts'),'export const surprise=true;');await assert.rejects(verifyCurrentGeneration(root,m),/unbound.*unreviewed/i);}));
test('active generation rejects a missing bound runtime file',()=>fixture(async(root,m)=>{await fs.unlink(path.join(root,'frontend/src/page.tsx'));await assert.rejects(verifyCurrentGeneration(root,m));}));
test('active generation cannot silently disappear or use another project',()=>fixture(async(root,m)=>{await assert.rejects(verifyCurrentGeneration(root,null));m.projectId='other';await assert.rejects(verifyCurrentGeneration(root,m));}));

test('active generation retains inherited release/config evidence requirements',()=>fixture(async(root,m)=>{await assert.rejects(verifyCurrentGeneration(root,m,['deploy/ci/merge-guard.mjs']),/Inherited.*merge-guard/);}));
