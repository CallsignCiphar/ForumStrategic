/** Exact-source staging image builder. No deployment authority or production secrets. */
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {planServiceRelease,requireServiceValue} from './service-release.mjs';

const run=(args,options={})=>execFileSync(args[0],args.slice(1),{encoding:'utf8',stdio:['ignore','pipe','pipe'],...options});
const plan=planServiceRelease(JSON.parse(process.env.PSF_RELEASE_CONFIG||'{}'),process.env.RELEASE_SHA,process.env.RELEASE_BRANCH);
requireServiceValue(process.platform==='linux'&&process.arch==='x64'&&process.getuid?.()!==0,'isolated_linux_builder_required');
requireServiceValue(process.env.PSF_BUILD_ENABLED==='true','image_build_not_enabled');
requireServiceValue(run(['git','rev-parse','HEAD']).trim()===plan.sha&&!run(['git','status','--porcelain']).trim(),'clean_exact_source_required');
requireServiceValue(JSON.parse(run(['docker','info','--format','{{json .SecurityOptions}}'])).some(value=>value.includes('rootless')),'rootless_builder_required');
const publicKey=process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY||'';
requireServiceValue(/^0x[A-Za-z0-9_-]{10,100}$/.test(publicKey),'staging_public_turnstile_key_required');
const output=path.resolve('output/staging-images-'+plan.sha+'.local');
requireServiceValue(!fs.existsSync(output),'new_private_output_required');fs.mkdirSync(output,{recursive:true,mode:0o700});
const appUrls=Object.fromEntries(plan.apps.map(a=>[a.kind,a.url])),images={};
for(const kind of ['api','portal','cms','website']){
 const reference='psf-staging-release/'+kind+':'+plan.sha,folder={api:'backend',website:'frontend',portal:'portal',cms:'cms'}[kind];
 const args=['build','--file','deploy/'+folder+'.Dockerfile','--tag',reference];
 for(const [key,value] of Object.entries({'org.opencontainers.image.revision':plan.sha,'org.opencontainers.image.source':'https://github.com/'+plan.repository,'psf.environment':'staging','psf.service.kind':kind,'psf.allow-indexing':'false','psf.show-preview':'false'}))args.push('--label',key+'='+value);
 for(const [key,value] of Object.entries({ALLOW_INDEXING:'false',NEXT_PUBLIC_SHOW_PREVIEW:'false',API_URL:appUrls.api,SITE_URL:appUrls.website,NEXT_PUBLIC_SITE_URL:appUrls.website,NEXT_PUBLIC_API_URL:appUrls.api,NEXT_PUBLIC_PORTAL_URL:appUrls.portal,NEXT_PUBLIC_CMS_URL:appUrls.cms,NEXT_PUBLIC_RESEARCH_URL:appUrls.website+'/research',NEXT_PUBLIC_TURNSTILE_SITE_KEY:publicKey}))args.push('--build-arg',key+'='+value);
 args.push('.');const log=fs.openSync(path.join(output,kind+'.log'),'wx',0o600);
 const built=spawnSync('docker',args,{stdio:['ignore',log,log],timeout:3600000});fs.closeSync(log);
 requireServiceValue(!built.error&&built.status===0,'image_build_failed_'+kind);
 const image=JSON.parse(run(['docker','image','inspect',reference]))[0];images[kind]={reference,id:image.Id};
 console.log(kind+' exact-source staging image built.');
}
const bundle=path.join(output,'images.tar');run(['docker','image','save','--output',bundle,...Object.values(images).map(a=>a.reference)],{timeout:900000});fs.chmodSync(bundle,0o600);
const hash=createHash('sha256');for await(const chunk of fs.createReadStream(bundle))hash.update(chunk);
const manifest={schemaVersion:1,repository:plan.repository,environment:'staging',serviceUuid:plan.serviceUuid,commit:plan.sha,bundle:{file:'images.tar',sha256:hash.digest('hex')},images};
fs.writeFileSync(path.join(output,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{mode:0o600,flag:'wx'});
fs.writeFileSync(path.join(output,'plan.json'),JSON.stringify(plan,null,2)+'\n',{mode:0o600,flag:'wx'});
console.log(JSON.stringify({packaged:true,environment:'staging',commit:plan.sha,output,controlCredentialsPresent:false}));
