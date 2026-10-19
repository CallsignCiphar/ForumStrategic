import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import fs from 'node:fs';import path from 'node:path';
const database=process.env.PSF_RESTORE_DATABASE!,directory=process.env.PSF_RESTORE_DIRECTORY!;
assert.match(database,/^psf_restore_[a-f0-9]{16}$/);assert.match(directory,/^\/tmp\/psf-recovery-[^/]+\/restored$/);assert.ok(!process.env.RESEND_API_KEY);assert.match(process.env.SMTP_URL||'',/(localhost|127\.0\.0\.1):1025/);
const url=new URL(process.env.DATABASE_URL!);assert.equal(url.hostname,'127.0.0.1');assert.equal(url.port,'5433');assert.equal(url.pathname,'/psf_platform_v1');url.pathname='/'+database;
const log=fs.openSync('/tmp/psf-restored-api.private.log','w',0o600);
const api=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--port','4100','--hostname','127.0.0.1'],{cwd:path.resolve('backend'),env:{...process.env,DATABASE_URL:url.toString(),DATABASE_OWNER_URL:'',ARTICLES_DIR:path.join(directory,'articles'),MEDIA_DIR:path.join(directory,'media'),RUN_MIGRATIONS:'false'},stdio:['ignore',log,log]});
let checks=0;try{
 let ready=false;for(let i=0;i<50;i++){if(api.exitCode!==null)throw Error('Restored API exited');try{const r=await fetch('http://127.0.0.1:4100/v1/health',{signal:AbortSignal.timeout(1500)});if(r.ok){const h=await r.json();assert.ok(h.full>=421);ready=true;checks++;break;}}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready);
 const anonymous=await fetch('http://127.0.0.1:4100/v1/auth/me');assert.equal(anonymous.status,200);assert.equal((await anonymous.json()).user,null);checks++;
 for(const endpoint of ['/v1/admin/users','/v1/admin/settings/operations']){const r=await fetch('http://127.0.0.1:4100'+endpoint);assert.equal(r.status,401,endpoint);checks++;}
 const listing=await fetch('http://127.0.0.1:4100/v1/articles?limit=1');assert.equal(listing.status,200);const body=await listing.json();const items=body.items||body.articles;assert.ok(items?.length);checks++;
 const detail=await fetch('http://127.0.0.1:4100/v1/articles/'+encodeURIComponent(items[0].slug));assert.equal(detail.status,200);const text=await detail.text();assert.ok(text.length>1000);checks++;
 console.log(JSON.stringify({passed:true,checks,port:4100,productionChanged:false}));
}finally{api.kill('SIGTERM');await new Promise<void>(resolve=>{if(api.exitCode!==null)resolve();else api.once('exit',()=>resolve());});fs.closeSync(log);}
