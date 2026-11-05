import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {customPageCandidate} from '../frontend/src/lib/custom-page-path';
test('Every registered static publication root bypasses custom-CMS preflight',async()=>{
 const base=path.resolve('frontend/src/app/(publication)');let count=0;
 async function walk(at:string){for(const entry of await fs.readdir(at,{withFileTypes:true})){const full=path.join(at,entry.name);if(entry.isDirectory())await walk(full);else if(entry.name==='page.tsx'){const parts=path.relative(base,path.dirname(full)).split(path.sep).filter(part=>part&&part[0]!=='(');if(parts.length===1&&!parts[0].includes('[')){assert.equal(customPageCandidate('/'+parts[0]),null,'Registered route /'+parts[0]);count++;}}}}
 await walk(base);assert.ok(count>=25,'Actual route inventory inspected');
});
test('Private, token, asset and nested paths never use public custom-page lookup',()=>{
 for(const value of ['/','/api','/v1','/portal','/admin','/sign-in','/join','/verify','/verify-email','/set-password','/account-export','/publication-preview','/maintenance','/brand','/_next','/search','/gallery','/favicon.ico','/feed.xml','/robots.txt','/topics/defence','/articles/known-slug','/verify/opaque-card-token','/portal/account'])assert.equal(customPageCandidate(value),null,value);
 for(const value of ['valid-page','z','page-2026','not_a_slug','Page','bad--slug'])assert.equal(customPageCandidate('/'+value),value);
});

test('Registered root share-image metadata never becomes a custom CMS document',async()=>{
 const root=path.resolve('frontend/src/app'),files=await fs.readdir(root);let count=0;
 for(const file of files){const match=file.match(/^(opengraph-image|twitter-image)\.(?:tsx?|jsx?|png|jpe?g|gif)$/);if(match){assert.equal(customPageCandidate('/'+match[1]),null,'Metadata route '+file);count++;}}
 assert.ok(count>=1,'Actual root share-image route inspected');
});
