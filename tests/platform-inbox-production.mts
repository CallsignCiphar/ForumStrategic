/** Production-mode acceptance using only the disposable local browser fixture. */
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
const require=createRequire(path.resolve('package.json')),{Pool}=require('pg');
const url=new URL(process.env.DATABASE_URL!);assert.equal(url.hostname,'127.0.0.1');assert.equal(url.port,'5433');assert.equal(url.pathname,'/psf_platform_v1');assert.ok(!process.env.TURNSTILE_SECRET_KEY);assert.match(process.env.SMTP_URL||'',/localhost:1025|127\.0\.0\.1:1025/);assert.ok(!process.env.RESEND_API_KEY);
const raw=await fs.readFile('dev-accounts.local.md','utf8'),state=JSON.parse(raw.split('<!-- PSF-INBOX-BROWSER-START -->')[1].split('<!-- PSF-INBOX-BROWSER-END -->')[0].trim().slice(8,-3).trim());
const db=new Pool({connectionString:process.env.DATABASE_URL});let checks=0;const eq=(a:unknown,b:unknown)=>{assert.deepEqual(a,b);checks++;};
async function request(route:string,status:number,options:RequestInit={}){const r=await fetch('http://127.0.0.1:4000/v1'+route,options);eq(r.status,status);return r.json();}
try{
 const rows=(await db.query('select id,source,fields,request_id from inbox_threads where email=$1 order by created_at',[state.senderEmail])).rows;eq(rows.length,3);
 for(const row of rows){
  const body=new FormData();body.set('payload',JSON.stringify({source:row.source,fields:row.fields,requestId:randomUUID()}));
  const result=await request('/inbox',503,{method:'POST',headers:{Origin:'http://www.localhost:3001','X-Forwarded-For':'198.18.90.1'},body});eq(result.error.code,'verification_unavailable');
 }
 eq((await db.query('select count(*)::int n from inbox_threads where email=$1',[state.senderEmail])).rows[0].n,3);
 const id=rows[0].id;
 for(const route of ['/admin/inbox','/admin/inbox/'+id,'/admin/inbox/staff'])await request(route,401);
 const headers={Authorization:'Bearer '+state.users.viewer.token};
 const viewed=await request('/admin/inbox/'+id,200,{headers});eq(viewed.fields.email,state.senderEmail);eq(viewed.placementLabels.home_leaderboard_1,'Home leaderboard');
 await request('/admin/inbox/'+id,403,{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({action:'note',version:viewed.version,text:'Not allowed',requestId:randomUUID()})});
 await request('/admin/inbox/staff',403,{headers});await request('/admin/users',403,{headers});
 await request('/admin/inbox/'+id,403,{method:'POST',headers:{Cookie:'__Host-psf_session='+state.users.manager.token,Origin:'https://untrusted.invalid','Content-Type':'application/json'},body:JSON.stringify({action:'note',version:viewed.version,text:'No CSRF bypass',requestId:randomUUID()})});
 const updated=await request('/admin/inbox/'+id,200,{method:'POST',headers:{Cookie:'__Host-psf_session='+state.users.manager.token,Origin:'http://www.localhost:3001','Content-Type':'application/json'},body:JSON.stringify({action:'note',version:viewed.version,text:'Production-mode local acceptance note.',requestId:randomUUID()})});eq(updated.entries[0].body,'Production-mode local acceptance note.');
 eq((await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0],state.archive);
 const receipt={checkedAt:new Date().toISOString(),passed:true,checks,archiveRowsUnchanged:state.archive.n,productionChanged:false,mode:'local production builds',coverage:['unconfigured production verification fails closed without storing enquiries','no direct URL/API authentication or permission bypass','read-only staff cannot write or enumerate assignees','production Secure-cookie name, CSRF denial and authorized note write','human-readable placement labels and archive preservation'],providerAcceptance:'Pending actual configured Turnstile and external email provider'};
 await fs.writeFile('../docs/platform-v1/inbox-production-verification.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
}finally{await db.end();}
