import {manifestDigest} from '../../deploy/coolify/service-release.mjs';
import {readFileSync} from 'node:fs';
const profile=JSON.parse(readFileSync(new URL('../../deploy/coolify/migration-contract.json',import.meta.url),'utf8'));
const now=Date.parse('2026-11-08T12:00:00Z'),digest=n=>String(n).repeat(64),sha='a'.repeat(40);
export function context(environment='production',operation='deploy'){
 const serviceUuid=environment==='production'?'ladkkcaxy1sopnxczr7fl9yv':'yvfjwt6ulrbgp22zzae3z2jg';
 const plan={environment,serviceUuid,sha},manifest={commit:sha,applicationDigest:digest(1),migrationDigest:profile.baselineMigrationDigest};
 const state={schemaDigest:digest(2),dataDigest:digest(3),filesDigest:digest(8),migrationCount:66,launchMode:environment==='production'?'coming_soon':'open'};
 const targets=['api','portal','cms','website'].map((kind,i)=>({kind,commit:'b'.repeat(40),imageId:'sha256:'+digest(i+4)}));
 const records={checkpoint:{schemaVersion:1,kind:'checkpoint',environment,serviceUuid,observedAt:new Date(now-10000).toISOString(),schemaDigest:state.schemaDigest,dataDigest:state.dataDigest,backupSha256:digest(7),filesDigest:digest(8),completeAuthentication:true,restored:true},staging:{schemaVersion:1,kind:'staging-acceptance',environment:'staging',serviceUuid:'yvfjwt6ulrbgp22zzae3z2jg',observedAt:new Date(now-10000).toISOString(),applicationDigest:manifest.applicationDigest,passed:true,lighthousePassed:true,ciRunId:1234},compatibility:{schemaVersion:1,kind:'rollback-compatibility',environment,serviceUuid,observedAt:new Date(now-10000).toISOString(),schemaDigest:state.schemaDigest,method:'identical-application-tree',sourceApplicationDigest:digest(1),targetApplicationDigest:digest(1),targets:structuredClone(targets),passed:true}};
 const permit={schemaVersion:1,environment,serviceUuid,operation,commit:sha,manifestDigest:manifestDigest(manifest),issuedAt:new Date(now-1000).toISOString(),expiresAt:new Date(now+3600000).toISOString(),authorizer:environment==='production'?'owner':'staging-rehearsal',schemaBeforeDigest:state.schemaDigest,schemaAfterDigest:state.schemaDigest,proofs:{checkpoint:manifestDigest(records.checkpoint),...(environment==='production'&&operation==='deploy'?{staging:manifestDigest(records.staging)}:{}),...(operation==='rollback'?{compatibility:manifestDigest(records.compatibility)}:{})}};
 return{plan,manifest,state,permit,records,options:{operation,now,targets}};
}
