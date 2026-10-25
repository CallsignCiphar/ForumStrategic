/** Disposable link-state fixture. No production connection or real user is permitted. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomBytes,createHash} from 'node:crypto';
import fs from 'node:fs/promises';
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg'),{hash}=require('../backend/node_modules/@node-rs/argon2');
const url=new URL(process.env.DATABASE_URL!);assert.equal(url.pathname,'/psf_platform_v1');assert.equal(url.port,'5433');assert.ok(['localhost','127.0.0.1'].includes(url.hostname));
const db=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000});await db.connect();
const file='dev-accounts.local.md',start='<!-- PSF-AUTH-LINK-BROWSER-START -->',end='<!-- PSF-AUTH-LINK-BROWSER-END -->';
let content=await fs.readFile(file,'utf8').catch(()=>''),state=content.includes(start)?JSON.parse(content.split(start)[1].split(end)[0]):null;
const digest=async()=>(await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
try{
 const action=process.argv[2];
 if(action==='setup'){
  assert.ok(!state,'Clean the existing fixture first.');const before=await digest();assert.equal(before.n,421);
  const email='auth-link-browser-'+Date.now()+'@example.invalid',passwordHash=await hash('Testing'+randomBytes(20).toString('hex')+'9'),user=(await db.query('insert into users(email,password_hash,name,email_verified_at) values($1,$2,$3,now()) returning id',[email,passwordHash,'Local reset browser fixture'])).rows[0];
  state={userId:user.id,email,before,token:randomBytes(32).toString('base64url'),expiredToken:randomBytes(32).toString('base64url')};
  for(const [key,expiry] of [['token',new Date(Date.now()+3600000)],['expiredToken',new Date(Date.now()-1000)]] as const)await db.query("insert into auth_tokens(user_id,kind,token_hash,expires_at) values($1,'reset_password',$2,$3)",[user.id,createHash('sha256').update(state[key]).digest('hex'),expiry]);
  await fs.writeFile(file,content+'\n'+start+'\n'+JSON.stringify(state)+'\n'+end+'\n');console.log(JSON.stringify({prepared:true,archiveUnchanged:true}));
 }else if(action==='cleanup'){
  if(state){await db.query('delete from email_outbox where "to"=$1',[state.email]);await db.query('delete from users where id=$1',[state.userId]);assert.deepEqual(await digest(),state.before);content=content.slice(0,content.indexOf(start))+content.slice(content.indexOf(end)+end.length);await fs.writeFile(file,content);}
  console.log(JSON.stringify({cleaned:true,archiveUnchanged:true}));
 }else throw Error('Use setup or cleanup.');
}finally{await db.end();}
