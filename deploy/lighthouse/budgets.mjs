import {gzipSync} from 'node:zlib';
import {writeFile,mkdir} from 'node:fs/promises';
import {planRelease} from '../coolify/release.mjs';
import privateAccess from './private-access.cjs';
const local=process.env.PSF_BUDGET_LOCAL==='true';
const origin=local?'http://www.localhost:3001':(()=>{const plan=planRelease(JSON.parse(process.env.PSF_RELEASE_CONFIG||'{}'),process.env.RELEASE_SHA,process.env.RELEASE_BRANCH);if(plan.environment!=='staging')throw Error('Staging required');return plan.apps.find(app=>app.kind==='website').url;})();
const credentials=privateAccess.access(origin);
async function read(path){const url=new URL(path,origin);if(url.origin!==origin)throw Error('Unexpected asset origin');const response=await fetch(url,{redirect:'error',headers:credentials?{Authorization:'Basic '+Buffer.from(credentials.username+':'+credentials.password).toString('base64')}:undefined,signal:AbortSignal.timeout(15000)});if(response.status!==200)throw Error('Asset unavailable '+url.pathname);return Buffer.from(await response.arrayBuffer());}
const article='/articles/the-story-of-the-blown-up-generation-2',html=(await read(article)).toString(),scripts=[...html.matchAll(/<script\b[^>]*\bsrc="([^"<>]+\.js)"[^>]*>/g)].filter(match=>!/\bnomodule\b/i.test(match[0])).map(match=>match[1]);
if(!scripts.length)throw Error('Missing production scripts');
let bytes=0;for(const src of new Set(scripts)){if(!src.startsWith('/_next/static/'))throw Error('Unexpected initial script');bytes+=gzipSync(await read(src),{level:9}).length;}
const home=(await read('/')).toString(),shapes=await read('/global-watch/shapes.json'),boundaries=await read('/global-watch/boundaries.json');
const geometryBytes=gzipSync(shapes,{level:9}).length+gzipSync(boundaries,{level:9}).length;
const geometryInlined=home.includes('"disputed":[')||home.includes('\\"disputed\\":[');
const checks={
 articleJavaScript:{bytes,limitBytes:170000,passed:bytes<=170000,legacyNomoduleExcluded:true,basis:'Document script references before interaction'},
 globeGeometry:{bytes:geometryBytes,limitBytes:150000,passed:geometryBytes<=150000},
 initialHome:{geometryInlined,passed:!geometryInlined},
};
const report={checkedAt:new Date().toISOString(),passed:Object.values(checks).every(check=>check.passed),origin,checks,measurement:'Production HTTP resources compressed independently with gzip level9; initial modern-browser scripts. Local lab, not field INP/p75.'};
await mkdir('.lighthouseci',{recursive:true});await writeFile('.lighthouseci/payload-budget.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));if(!report.passed)process.exitCode=1;
