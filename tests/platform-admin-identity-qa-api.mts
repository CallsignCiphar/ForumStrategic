import assert from 'node:assert/strict';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
import {encrypt} from '../backend/src/server/crypto';
import {cleanupTestMailpit} from './test-mailpit-cleanup.mts';

assertIsolatedPlatformTarget(process.env.DATABASE_URL);
const require=createRequire(import.meta.url),{Client}=require('../backend/node_modules/pg');
const {hash}=require('../backend/node_modules/@node-rs/argon2'),{generateSecret,generate}=require('../backend/node_modules/otplib');
const db=new Client({connectionString:process.env.DATABASE_OWNER_URL});
const marker='qa-roles-'+randomUUID().slice(0,8);
const userIds:string[]=[],roleIds:string[]=[],addresses:string[]=[];
const sha=(value:string)=>createHash('sha256').update(value).digest('hex');
const site='http://127.0.0.1:4000/v1';
let requests=0;

async function request(path:string,status:number,token:string,method='GET',body?:unknown){
  const response=await fetch(site+path,{
    method,
    headers:{Origin:'http://www.localhost:3001',Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:body===undefined?undefined:JSON.stringify(body),
    signal:AbortSignal.timeout(25_000),
  });
  const data=await response.json();
  assert.equal(response.status,status,`${method} ${path}: ${data.error?.message||response.status}`);
  requests++;
  return data;
}

async function fixture(role:'super_admin'|string[]){
  const id=randomUUID(),email=marker+'-'+userIds.length+'@example.invalid',token=randomBytes(32).toString('base64url');
  await db.query("insert into users(id,email,name,password_hash,email_verified_at,mfa_enabled) values ($1,$2,'Administrative QA fixture','local-test',now(),true)",[id,email]);
  userIds.push(id);
  addresses.push(email);
  if(role==='super_admin')await db.query("insert into user_roles(user_id,role) values($1,'super_admin')",[id]);
  else{
    const roleId=randomUUID();
    await db.query("insert into platform_roles(id,key,name,permissions,rank) values($1,$2,'Local module manager',$3,2)",[roleId,marker+'-'+roleIds.length,role]);
    roleIds.push(roleId);
    await db.query("insert into platform_role_grants(user_id,role_id) values($1,$2)",[id,roleId]);
  }
  await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,sha(token)]);
  return {id,email,token};
}

await db.connect();
try{
  const admin=await fixture('super_admin');
  const current=await request('/admin/roles',200,admin.token);
  const superAdmin=current.items.find((role:any)=>role.key==='super_admin');
  assert.ok(superAdmin.userCount>=1);
  assert.ok(current.items.some((role:any)=>role.key==='editor'&&role.system));
  assert.ok(!current.items.some((role:any)=>role.key==='approver'));
  await db.query("insert into platform_role_grants(user_id,role_id) values($1,$2)",[admin.id,superAdmin.id]);
  const deduped=await request('/admin/roles?type=system',200,admin.token);
  assert.equal(deduped.items.find((role:any)=>role.key==='super_admin').userCount,superAdmin.userCount);
  assert.ok(['users.change_email','users.soft_delete','settings.modules','settings.maintenance','gallery.deactivate'].every(key=>current.permissions.includes(key)));

  const {items}=await request('/admin/invitations',200,admin.token);
  assert.ok(items.some((role:any)=>role.key==='academic_reviewer'));
  assert.ok(items.some((role:any)=>role.key==='psf_reviewer'));
  assert.ok(!items.some((role:any)=>role.key==='approver'));
  const writer=items.find((role:any)=>role.key==='article_writer'),inviteEmail=marker+'-invite@example.invalid';
  const invited=await request('/admin/invitations',201,admin.token,'POST',{
    firstName:'Review',lastName:'Invitee',email:inviteEmail,roleIds:[writer.id],expertise:['defence'],
  });
  userIds.push(invited.userId);
  addresses.push(inviteEmail);
  const before=await request('/admin/search',200,admin.token,'POST',{query:inviteEmail});
  assert.equal(before.groups.find((group:any)=>group.key==='users').items[0].status,'invited');

  const copied=await request('/admin/invitations/'+invited.invitationId,200,admin.token,'POST',{action:'copy'});
  const invitationToken=new URL(copied.url).searchParams.get('token')!;
  await request('/admin/invitations/'+invited.invitationId,200,admin.token,'POST',{action:'revoke'});
  const user=await request('/admin/users/'+invited.userId,200,admin.token);
  assert.equal(user.user.displayStatus,'invite_revoked');
  assert.deepEqual(user.user.roles,[]);
  assert.deepEqual(user.user.platformRoles,[]);
  const revoked=await request('/admin/users?status=invite_revoked&q='+encodeURIComponent(inviteEmail),200,admin.token);
  assert.equal(revoked.total,1);
  const allViews=await request('/admin/users?viewCounts=true',200,admin.token);
  assert.equal(typeof allViews.viewCounts['status=invited'],'number');
  assert.ok(allViews.viewCounts['status=invite_revoked']>=1);

  const pending=await request('/admin/users?status=invited&q='+encodeURIComponent(inviteEmail),200,admin.token);
  assert.equal(pending.total,0);
  const after=await request('/admin/search',200,admin.token,'POST',{query:inviteEmail});
  assert.equal(after.groups.find((group:any)=>group.key==='users').items[0].status,'invite_revoked');
  await request('/admin/users/'+invited.userId+'/platform-roles',409,admin.token);
  await request('/auth/invitation',400,'','POST',{action:'inspect',token:invitationToken});
  const reset=randomBytes(32).toString('base64url');
  await db.query("insert into auth_tokens(user_id,kind,token_hash,expires_at) values($1,'reset_password',$2,now()+interval '1 hour')",[invited.userId,sha(reset)]);
  await request('/auth/reset/inspect',400,'','POST',{token:reset});

  const recoveryTarget=await fixture([]),secret=generateSecret(),password=randomBytes(24).toString('base64url')+'QA7';
  const targetHash=await hash(randomBytes(24).toString('base64url')+'QA8');
  await db.query('update users set password_hash=$1 where id=$2',[targetHash,recoveryTarget.id]);
  await db.query('update users set password_hash=$1,mfa_secret=$2 where id=$3',[await hash(password),encrypt(secret),admin.id]);
  const recoveryBase='/admin/users/'+recoveryTarget.id;
  const review=await request(recoveryBase+'/mfa-reset',200,admin.token);
  assert.equal(review.canSendPasswordReset,true);
  const resetInput={token:review.token,email:recoveryTarget.email,reason:'Verify isolated account recovery.',password,code:await generate({secret})};
  await request(recoveryBase+'/password-reset',401,'','POST',resetInput);
  await request(recoveryBase+'/password-reset',403,recoveryTarget.token,'POST',resetInput);
  await request('/admin/users/'+admin.id+'/password-reset',403,admin.token,'POST',resetInput);
  const revokedReview=await request('/admin/users/'+invited.userId+'/mfa-reset',200,admin.token);
  assert.equal(revokedReview.canSendPasswordReset,false);
  await request('/admin/users/'+invited.userId+'/password-reset',409,admin.token,'POST',{...resetInput,token:revokedReview.token,email:inviteEmail});
  await request(recoveryBase+'/password-reset',400,admin.token,'POST',{...resetInput,email:admin.email});
  await request(recoveryBase+'/password-reset',400,admin.token,'POST',{...resetInput,password:'incorrect local test password'});
  const queued=await request(recoveryBase+'/password-reset',202,admin.token,'POST',resetInput);
  assert.deepEqual(queued,{ok:true,queued:true});
  const delivery=(await db.query("select body,sent_at from email_outbox where \"to\"=$1 and kind='reset_password'",[recoveryTarget.email])).rows[0];
  assert.ok(delivery.sent_at);
  const recoveryUrl=delivery.body.match(/http[^\s]+\/reset-password\?token=[^\s]+/)?.[0];
  assert.ok(recoveryUrl);
  const recoveryToken=new URL(recoveryUrl).searchParams.get('token');
  await request('/auth/reset/inspect',200,'','POST',{token:recoveryToken});
  await request(recoveryBase+'/password-reset',409,admin.token,'POST',resetInput);
  assert.equal((await db.query('select password_hash from users where id=$1',[recoveryTarget.id])).rows[0].password_hash,targetHash);
  assert.equal((await db.query("select count(*)::int n from audit_log where target_id=$1 and action='user.password_reset_queued'",[recoveryTarget.id])).rows[0].n,1);

  const bulkA=await fixture(['dashboard.view']),bulkB=await fixture([]);
  const bulkIds=[bulkA.id,bulkB.id],roleId=current.items.find((role:any)=>role.key==='editor').id;
  const bulkPreview='/admin/users/bulk/preview',bulkPath='/admin/users/bulk';
  await request(bulkPreview,403,bulkB.token,'POST',{action:'change_role',ids:bulkIds});
  const rolePlan=await request(bulkPreview,200,admin.token,'POST',{action:'change_role',ids:bulkIds});
  assert.ok(rolePlan.roles.some((role:any)=>role.id===roleId));
  assert.ok(!rolePlan.roles.some((role:any)=>role.id===superAdmin.id));
  const roleChange={requestId:randomUUID(),action:'change_role',ids:bulkIds,revision:rolePlan.revision,roleId,grant:true,reason:'Local batch role change'};
  await request(bulkPath,403,admin.token,'POST',{...roleChange,roleId:superAdmin.id});
  const changed=await request(bulkPath,200,admin.token,'POST',roleChange);
  assert.equal(changed.count,2);
  assert.equal((await request(bulkPath,200,admin.token,'POST',roleChange)).replayed,true);
  let grants=(await db.query('select user_id,role_id from platform_role_grants where user_id=any($1::uuid[]) order by user_id,role_id',[bulkIds])).rows;
  assert.equal(grants.filter((role:any)=>role.role_id===roleId).length,2);
  assert.equal(grants.filter((role:any)=>role.user_id===bulkA.id).length,2);
  const grantsBeforeDelete=grants;
  const deletePlan=await request(bulkPreview,200,admin.token,'POST',{action:'delete',ids:bulkIds});
  const removal={requestId:randomUUID(),action:'delete',ids:bulkIds,revision:deletePlan.revision,confirmation:'DELETE',reason:'Local-only verification of recoverable bulk account deletion.'};
  await request(bulkPath,400,admin.token,'POST',{...removal,confirmation:'delete'});
  await db.query('update users set status_version=status_version+1 where id=$1',[bulkB.id]);
  await request(bulkPath,409,admin.token,'POST',removal);
  assert.equal((await db.query('select count(*)::int n from users where id=any($1::uuid[]) and deleted_at is not null',[bulkIds])).rows[0].n,0);
  const refreshed=await request(bulkPreview,200,admin.token,'POST',{action:'delete',ids:bulkIds});
  const deleted=await request(bulkPath,200,admin.token,'POST',{...removal,revision:refreshed.revision});
  assert.equal(deleted.count,2);
  assert.deepEqual((await db.query('select status from users where id=any($1::uuid[]) and deleted_at is not null',[bulkIds])).rows.map((row:any)=>row.status),['suspended','suspended']);
  grants=(await db.query('select user_id,role_id from platform_role_grants where user_id=any($1::uuid[]) order by user_id,role_id',[bulkIds])).rows;
  assert.deepEqual(grants,grantsBeforeDelete,'Bulk soft deletion must retain roles and the original records');

  const moduleManager=await fixture(['settings.modules']);
  const modules=await request('/admin/settings/modules',200,moduleManager.token);
  assert.equal(typeof modules.value.research.enabled,'boolean');
  await request('/admin/settings/maintenance',403,moduleManager.token);
  await request('/admin/settings/security',403,moduleManager.token);
  const settings=await request('/admin/settings',200,admin.token);
  assert.ok(settings.mfaRoles.some((role:any)=>role.key==='editor'));
  assert.ok(!settings.mfaRoles.some((role:any)=>['reader','contributor','reviewer','moderator','approver'].includes(role.key)));
  const choices=await request('/admin/search',200,admin.token,'POST',{query:'About'});
  assert.ok(choices.groups.find((group:any)=>group.key==='cms').items.some((item:any)=>item.href==='/admin/cms/pages/about'));
  const limited=await request('/admin/search',200,moduleManager.token,'POST',{query:'About'});
  assert.ok(!limited.groups.some((group:any)=>group.key==='cms'));
  const form=await request('/admin/settings/institution_domains',400,admin.token,'PUT',{
    version:settings.settings.institution_domains.version,
    reason:'Validate the institution domain.',
    value:[{institution:'Local QA Institution',domains:['https://invalid.example/']}],
  });
  assert.match(form.error.message,/Enter a domain such as university\.edu\.pk/);
  console.log(`Verified ${requests} isolated Admin identity, invitation, password recovery, search and settings API responses.`);
}finally{
  try{
    await cleanupTestMailpit(addresses);
    await db.query('delete from email_outbox where recipient_id=any($1::uuid[]) or "to"=any($2::text[])',[userIds,addresses]);
    await db.query('delete from users where id=any($1::uuid[])',[userIds]);
    await db.query('delete from platform_roles where id=any($1::uuid[])',[roleIds]);
  }finally{await db.end();}
}
