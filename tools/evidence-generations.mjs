/** Historical integrity and mandatory active-source consistency; neither grants release acceptance. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {verifyBinding} from './november-evidence.mjs';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export const HISTORICAL_SNAPSHOT='30c22a78727f15e57cc824279434dea3f77b859d';
export const HISTORICAL_MANIFEST_SHA='dc498ebbb238ab0e5b521e12a6bcbd739adacffcfb34914353824f4bfddb71d6';
export const RETIRED_SOURCES={
 'frontend/src/app/(publication)/where-we-are/page.tsx':['shared/public-route-aliases.ts'],
 'frontend/src/styles/card-verification.css':['frontend/src/lib/card-verification-style.ts','frontend/src/app/verify/[token]/page.tsx'],
 'frontend/src/components/auth/EmailChangeForm.tsx':['frontend/src/components/workspace/UserEmailChange.tsx'],
 'frontend/src/app/maintenance/maintenance.css':['frontend/src/components/FailureCard.tsx','frontend/src/app/maintenance/page.tsx'],
 'frontend/src/components/info/InstitutionalPages.tsx':['frontend/src/components/info/InfoPage.tsx','frontend/src/components/info/AboutPage.tsx','frontend/src/components/info/GuidancePage.tsx','frontend/src/components/info/PeerReviewPage.tsx'],
 'frontend/src/components/info/institutional.css':['frontend/src/components/info/about-page.css'],
 'frontend/src/styles/inbox.css':['frontend/src/components/workspace/InboxWorkspace.tsx','frontend/src/components/workspace/Inbox.tsx']
};
export const RUNTIME_ROOTS=['backend/src','backend/contracts/src','frontend/src','portal/src','cms/src','shared','packages'];
export async function runtimeSourceFiles(root){
 const files=[];
 async function walk(at){for(const entry of await fs.readdir(at,{withFileTypes:true})){if(['node_modules','.next','.git'].includes(entry.name))continue;const file=path.join(at,entry.name);if(entry.isSymbolicLink())throw Error('Runtime source symlink requires explicit review: '+path.relative(root,file));if(entry.isDirectory())await walk(file);else if(entry.isFile()&&/\.(?:ts|tsx|css|mjs)$/.test(entry.name))files.push(path.relative(root,file).split(path.sep).join('/'));}}
 for(const directory of RUNTIME_ROOTS){const full=path.join(root,directory);if(await fs.stat(full).then(s=>s.isDirectory()).catch(()=>false))await walk(full);}
 return files.sort();
}
export async function verifyCurrentGeneration(root,manifest,inheritedPaths=[]){
 assert.ok(manifest&&manifest.projectId==='psf'&&Array.isArray(manifest.journeys)&&manifest.journeys.length,'Active PSF evidence generation is required');
 const current=await runtimeSourceFiles(root),bound=new Set(manifest.reviewBinding?.allowlist);
 assert.ok(current.length,'Active runtime source inventory is required');
 for(const file of current)assert.ok(bound.has(file),'Unbound current runtime source: '+file);
 for(const file of inheritedPaths)assert.ok(bound.has(file),'Inherited current evidence binding missing: '+file);
 const result=await verifyBinding(root,manifest);
 assert.ok(result.sourcesMatch,'Active source evidence drift');assert.ok(result.claimsMatch,'Active claims evidence drift');
 return {sourceFiles:current.length,allowlistedFiles:bound.size,meaning:'consistency only; functional/runtime/CI/staging/release acceptance remain separate'};
}
export async function verifyHistoricalGeneration(root){
 const file='docs/platform-v1/journey-evidence.json';
 execFileSync('git',['merge-base','--is-ancestor',HISTORICAL_SNAPSHOT,'HEAD'],{cwd:root,stdio:'pipe'});
 const blob=relative=>{assert.ok(typeof relative==='string'&&!path.isAbsolute(relative)&&!relative.split(/[\\/]/).some(p=>p==='..'||p==='.'||!p),'Bounded historical source path');return execFileSync('git',['show',HISTORICAL_SNAPSHOT+':'+relative],{cwd:root,maxBuffer:32*1024*1024,stdio:['ignore','pipe','pipe']});};
 const original=blob(file);assert.equal(sha(original),HISTORICAL_MANIFEST_SHA,'Pinned historical manifest identity');
 assert.equal(sha(await fs.readFile(path.join(root,file))),HISTORICAL_MANIFEST_SHA,'Historical manifest must stay immutable');
 const manifest=JSON.parse(original);let files=0;const currentFiles=new Set();
 for(const item of [...manifest.sourceFiles,...manifest.evidence]){assert.equal(sha(blob(item.path)),item.sha256,'Historical snapshot mismatch: '+item.path);files++;if(RETIRED_SOURCES[item.path]){assert.equal(await fs.access(path.join(root,item.path)).then(()=>true).catch(()=>false),false,'Retired source unexpectedly restored: '+item.path);for(const replacement of RETIRED_SOURCES[item.path])currentFiles.add(replacement);}else currentFiles.add(item.path);}
 return {currentFiles:[...currentFiles].sort(),snapshot:HISTORICAL_SNAPSHOT,files,meaning:'historical integrity only; never current functional/runtime acceptance'};
}
