/** Evidence consistency binding only; this is neither CI acceptance nor a deployment controller. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
export function canonical(value){if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';return JSON.stringify(value);}
const sha=value=>createHash('sha256').update(value).digest('hex');
export function claimsDigest(manifest){const claims=structuredClone(manifest);delete claims.reviewBinding.reviewedDigest;return sha(canonical(claims));}
export async function sourcesDigest(root,allowlist){
 if(!Array.isArray(allowlist)||!allowlist.length||allowlist.length>3000||new Set(allowlist).size!==allowlist.length)throw Error('An explicit unique source allowlist is required');
 const base=await fs.realpath(root),entries=[];
 for(const file of [...allowlist].sort()){if(typeof file!=='string'||file.startsWith('media/')||file.length>400||path.isAbsolute(file)||file.split(/[\\/]/).some(x=>x==='..'||x==='.'||!x)||/(^|\/)(node_modules|\.git|\.next|scraped_articles)(\/|$)|\.local\.|\.env(?!\.example$)/.test(file))throw Error('Disallowed evidence source');
  const source=await fs.realpath(path.join(base,file));if(!source.startsWith(base+path.sep)||(await fs.stat(source)).isFile()===false)throw Error('Evidence source escapes its project');entries.push([file,sha(await fs.readFile(source))]);
 }
 return sha(canonical(entries));
}
export async function verifyBinding(root,manifest){const sourceDigest=await sourcesDigest(root,manifest.reviewBinding.allowlist);return {sourcesMatch:sourceDigest===manifest.reviewBinding.sourceDigest,claimsMatch:claimsDigest(manifest)===manifest.reviewBinding.reviewedDigest};}
async function main(){const root=fileURLToPath(new URL('../',import.meta.url)),file=path.join(root,'docs/platform-november-2026/JOURNEY-CONTRACTS.json'),manifest=JSON.parse(await fs.readFile(file,'utf8'));execFileSync('git',['merge-base','--is-ancestor',manifest.baseRevision,'HEAD'],{cwd:root,stdio:'pipe'});
 if(process.argv.includes('--bind')){manifest.reviewBinding.sourceDigest=await sourcesDigest(root,manifest.reviewBinding.allowlist);manifest.reviewBinding.reviewedDigest=claimsDigest(manifest);await fs.writeFile(file,JSON.stringify(manifest,null,2)+'\n');}
 const result=await verifyBinding(root,manifest);if(!result.sourcesMatch||!result.claimsMatch){console.error('November evidence has drifted; verification state is unknown until reviewed and rebound.');process.exitCode=1;return;}console.log(JSON.stringify({binding:'consistent',baseRevision:manifest.baseRevision,allowlistedFiles:manifest.reviewBinding.allowlist.length,productionAcceptance:'not-established',stagingAcceptance:'not-established'}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
