/** Public build specification and application-source binding; no control credentials. */
import {execFileSync} from 'node:child_process';
import {manifestDigest,requireServiceValue as check,SERVICE_RESOURCES} from './service-release.mjs';
const folders={api:'backend',portal:'portal',cms:'cms',website:'frontend'};
export function imageBuildSpec(plan,kind,publicKey){
 check(SERVICE_RESOURCES.order.includes(kind),'build_application_required');
 check(['staging','production'].includes(plan.environment),'build_environment_required');
 check(/^0x[A-Za-z0-9_-]{10,100}$/.test(publicKey),'public_turnstile_key_required');
 check(publicKey===SERVICE_RESOURCES[plan.environment].turnstileSiteKey,'approved_public_turnstile_key_required');
 const urls=Object.fromEntries(plan.apps.map(a=>[a.kind,a.url]));
 return{reference:'psf-'+plan.environment+'-release/'+kind+':'+plan.sha,dockerfile:'deploy/'+folders[kind]+'.Dockerfile',labels:{'org.opencontainers.image.revision':plan.sha,'org.opencontainers.image.source':'https://github.com/'+plan.repository,'psf.environment':plan.environment,'psf.service.kind':kind,'psf.allow-indexing':'false','psf.show-preview':'false'},args:{ALLOW_INDEXING:'false',NEXT_PUBLIC_SHOW_PREVIEW:'false',API_URL:urls.api,SITE_URL:urls.website,NEXT_PUBLIC_SITE_URL:urls.website,NEXT_PUBLIC_API_URL:urls.api,NEXT_PUBLIC_PORTAL_URL:urls.portal,NEXT_PUBLIC_CMS_URL:urls.cms,NEXT_PUBLIC_RESEARCH_URL:urls.website+'/research',NEXT_PUBLIC_TURNSTILE_SITE_KEY:publicKey}};
}
export function applicationDigestFromEntries(entries){
 const included=([path])=>/^(frontend|backend|portal|cms|shared|packages|patches)\//.test(path)||/^deploy\/[^/]+$/.test(path)||/^(\.dockerignore|\.npmrc|package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|tsconfig[^/]*\.json)$/.test(path);
 const selected=entries.filter(included).sort(([a],[b])=>a<b?-1:a>b?1:0);
 check(selected.length>0&&new Set(selected.map(e=>e[0])).size===selected.length,'application_source_inventory_required');
 return manifestDigest(selected);
}
function sourceEntries(root,revision='HEAD'){
 check(revision==='HEAD'||/^[a-f0-9]{40}$/.test(revision),'application_exact_revision_required');
 const output=execFileSync('git',['ls-tree','-r','-z','--full-tree',revision],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});
 return output.split('\0').filter(Boolean).map(line=>{const split=line.indexOf('\t');check(split>0,'git_source_inventory_invalid');return[line.slice(split+1),line.slice(0,split)];});
}

export function applicationSourceDigest(root,revision='HEAD'){return applicationDigestFromEntries(sourceEntries(root,revision));}
export function migrationDigestFromEntries(entries){
 const selected=entries.filter(([p])=>p==='backend/src/db/migrate.ts'||/^backend\/src\/db\/migrations\/(?:[^/]+\.sql|meta\/_journal\.json)$/.test(p)||['backend/package.json','package.json','pnpm-lock.yaml','pnpm-workspace.yaml','deploy/backend.Dockerfile','deploy/backend-entrypoint.sh'].includes(p)).sort(([a],[b])=>a<b?-1:a>b?1:0);
 check(selected.length>2&&new Set(selected.map(e=>e[0])).size===selected.length,'migration_source_inventory_required');return manifestDigest(selected);
}
export function migrationSourceDigest(root,revision='HEAD'){return migrationDigestFromEntries(sourceEntries(root,revision));}
