/** Acceptance checks against the isolated Platform v1 local database. Never run against production. */
import assert from 'node:assert/strict';
import { randomBytes, createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
const QA_API=process.env.QA_API_BASE||'http://localhost:4000';assert.ok(['http://localhost:4000','http://127.0.0.1:4000','http://localhost:4011'].includes(QA_API));
const require = createRequire(import.meta.url);
const { Client } = require('../backend/node_modules/pg');
const { generate } = require('../backend/node_modules/otplib');
const dbUrl = new URL(process.env.DATABASE_URL!);
assert.ok(['localhost', '127.0.0.1'].includes(dbUrl.hostname) && dbUrl.port === '5433' && dbUrl.pathname === '/psf_platform_v1', 'Isolated local database required');
const db = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
await db.connect();
const marker = 'identity-' + Date.now();
const testIp='127.77.'+(1+randomBytes(1)[0]%254)+'.'+(1+randomBytes(1)[0]%254);
const users: string[] = [], roles: string[] = [], emails: string[] = [];
let checks = 0;
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
async function request(path: string, expected: number, token = '', method = 'GET', body?: unknown) {
  const response = await fetch(QA_API+'/v1' + path, { method, signal: AbortSignal.timeout(20000), headers: { Origin: 'http://www.localhost:3001', 'x-forwarded-for': testIp, ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const data = await response.json();
  assert.equal(response.status, expected, `${method} ${path}: ${data.error?.message || response.status}`); checks++;
  return { data, response };
}
async function fixture(role: 'reader' | 'super_admin', mfa = true) {
  const email = marker + '-' + users.length + '@example.invalid'; emails.push(email);
  const user = (await db.query('insert into users(email,password_hash,name,email_verified_at,mfa_enabled) values($1,$2,$3,now(),$4) returning id', [email, '!', 'Local identity fixture', mfa])).rows[0]; users.push(user.id);
  if (role !== 'reader') await db.query('insert into user_roles(user_id,role) values($1,$2)', [user.id, role]);
  const token = randomBytes(32).toString('base64url');
  await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)", [user.id, sha(token)]);
  return { id: user.id, token, email };
}
async function codeFor(email: string) {
  const body = (await db.query("select body from email_outbox where \"to\"=$1 and kind='signup_otp' order by created_at desc limit 1", [email])).rows[0]?.body;
  assert.ok(body, 'OTP held in local Mailpit outbox'); checks++;
  return body.match(/code is (\d{6})/)[1] as string;
}
const archiveDigest = async () => (await db.query("select md5(string_agg(row_to_json(p)::text, '' order by id)) digest from posts p where source='archive'")).rows[0].digest;
const digestBefore = await archiveDigest();
const countBefore = (await db.query("select count(*)::int n from posts where source='archive'")).rows[0].n;
try {
  const admin = await fixture('super_admin'); const reader = await fixture('reader'); const unprotected = await fixture('super_admin', false);
  await request('/admin/roles', 401); await request('/admin/roles', 403, reader.token);
  const denied = await request('/admin/roles', 403, unprotected.token); assert.equal(denied.data.error.code, 'mfa_setup_required'); checks++;
  await request('/submissions?scope=all', 403, unprotected.token);
  await request('/admin/audit', 403, reader.token);
  const catalogue = (await request('/admin/roles', 200, admin.token)).data;
  assert.equal(catalogue.permissions.length, 55); checks++;
  const role = (await request('/admin/roles', 201, admin.token, 'POST', { name: marker, permissions: ['ads.view'], rank: 2 })).data.item; roles.push(role.id);
  await request(`/admin/roles/${role.id}`, 400, admin.token, 'PATCH', { name: marker, permissions: ['invented.allow'], rank: 2, version: 1 });
  await request(`/admin/roles/${role.id}`, 200, admin.token, 'PATCH', { name: marker, permissions: ['ads.view'], rank: 2, version: 1 });
  await request(`/admin/roles/${role.id}`, 409, admin.token, 'PATCH', { name: marker, permissions: ['ads.manage'], rank: 2, version: 1 });
  await request('/admin/roles', 403, admin.token, 'POST', { name: marker, permissions: ['research.review', 'research.see_identities'], rank: 1 });
  await request(`/admin/users/${admin.id}/platform-roles`, 403, admin.token, 'POST', { roleId: role.id, grant: true });
  await request(`/admin/users/${reader.id}/platform-roles`, 200, admin.token, 'POST', { roleId: role.id, grant: true });
  await request('/admin/roles', 401, reader.token); // Role mutation revokes existing sessions.
  await request(`/admin/roles/${role.id}`, 409, admin.token, 'DELETE');

  const email = marker + '-applicant@example.invalid'; emails.push(email);
  const form = { track: 'article', firstName: 'Local', lastName: 'Applicant', email, password: 'Testing' + randomBytes(16).toString('hex') + '7', expertise: ['defence/air'], institution: '', designation: 'Analyst', acceptTerms: true };
  const pending = (await request('/auth/signup/start', 202, '', 'POST', form)).data;
  assert.equal((await db.query('select id from users where email=$1', [email])).rowCount, 0, 'No account before email verification'); checks++;
  const code = await codeFor(email);
  await request('/auth/signup/resend', 429, '', 'POST', { challenge: pending.challenge });
  for (let i = 0; i < 5; i++) await request('/auth/signup/verify', 400, '', 'POST', { challenge: pending.challenge, code: code === '000000' ? '111111' : '000000' });
  await request('/auth/signup/verify', 400, '', 'POST', { challenge: pending.challenge, code });
  assert.equal((await db.query('select attempts from pending_signups where email=$1', [email])).rows[0].attempts, 5); checks++;
  await db.query("update pending_signups set last_sent_at=now()-interval '61 seconds' where email=$1", [email]);
  await request('/auth/signup/resend', 200, '', 'POST', { challenge: pending.challenge });
  const verified = await request('/auth/signup/verify', 201, '', 'POST', { challenge: pending.challenge, code: await codeFor(email) });
  users.push(verified.data.user.id);
  const cookie = verified.response.headers.get('set-cookie')!.split(';')[0]; const userToken = cookie.slice(cookie.indexOf('=') + 1);
  const imageForm=new FormData(),imageBytes=await require('../backend/node_modules/sharp')({create:{width:400,height:400,channels:3,background:'#26583d'}}).png().toBuffer();imageForm.set('file',new Blob([imageBytes]),'signup-profile.png');imageForm.set('kind','profile');imageForm.set('alt','Disposable signup profile illustration');imageForm.set('credit','Local QA');imageForm.set('uploadId',randomUUID());
  const anonymousPhoto=await fetch(QA_API+'/v1/me/profile/photo',{method:'POST',headers:{Origin:'http://www.localhost:3001'},body:imageForm});assert.equal(anonymousPhoto.status,401);checks++;
  const uploadedPhoto=await fetch(QA_API+'/v1/me/profile/photo',{method:'POST',headers:{Origin:'http://www.localhost:3001',Cookie:cookie},body:imageForm});assert.equal(uploadedPhoto.status,201);const photo=(await uploadedPhoto.json()).media;checks++;
  const ownProfile=(await request('/me/profile',200,userToken)).data;assert.equal(ownProfile.profile.firstName,'Local');assert.equal(ownProfile.profile.lastName,'Applicant');checks+=2;
  await request('/me/profile',200,userToken,'PATCH',{revision:ownProfile.revision,photoId:photo.id});const privatePhoto=await fetch(QA_API+'/v1/profile-photos/'+photo.id);assert.equal(privatePhoto.status,404);checks++;
  await request('/auth/signup/verify', 400, '', 'POST', { challenge: pending.challenge, code: await codeFor(email) });
  await request('/admin/contributor-applications', 403, userToken);
  await request('/submissions', 403, userToken, 'POST', { title: 'Not approved yet' });
  let application = (await request('/me/applications/article', 200, userToken)).data.item;
  application=(await request('/me/applications/article',200,userToken,'PATCH',{version:application.version,action:'save',details:{statement:'Incomplete'}})).data.item;
  const details = { statement: 'A local test application describing independent analysis and careful writing on security and defence, created solely for an isolated acceptance check.', publications: [] };
  await request('/me/applications/article', 400, userToken, 'PATCH', { version: application.version, action: 'submit', details: { statement: 'short' } });
  const submitted = (await request('/me/applications/article', 200, userToken, 'PATCH', { version: application.version, action: 'submit', details })).data.item;
  await request('/me/applications/article', 409, userToken, 'PATCH', { version: application.version, action: 'submit', details });
  const returned = (await request(`/admin/contributor-applications/${application.id}`, 200, admin.token, 'PATCH', { version: submitted.version, action: 'return', note: 'Please expand the proposed scope of your contribution.' })).data.item;
  const resubmitted = (await request('/me/applications/article', 200, userToken, 'PATCH', { version: returned.version, action: 'submit', details })).data.item;
  await request(`/admin/contributor-applications/${application.id}`, 200, admin.token, 'PATCH', { version: resubmitted.version, action: 'approve' });
  const me = (await request('/auth/me', 200, userToken)).data.user;
  assert.ok(me.permissions.includes('articles.submit') && me.permissions.includes('reports.submit') && !me.permissions.includes('research.submit') && !me.permissions.includes('articles.publish')); checks++;
  const exported = (await request('/me/export', 200, userToken)).data;
  assert.equal(exported.contributorApplications.length, 1); assert.ok(!JSON.stringify(exported).includes('passwordHash')); checks += 2;
  const draftBody = { type: 'Analysis', title: 'A local approved author draft', abstract: '', areaTopic: 'defence', body: '' };
  const ownDraft = (await request('/submissions', 201, userToken, 'POST', draftBody)).data.submission;
  await request('/submissions', 403, userToken, 'POST', { ...draftBody, type: 'Research paper' });
  await request(`/submissions/${ownDraft.id}`, 403, userToken, 'PATCH', { type: 'Research paper', editRevision:ownDraft.editRevision });
  await db.query('delete from submissions where id=$1', [ownDraft.id]);
  const inviteEmail = marker + '-invited@example.invalid'; emails.push(inviteEmail);
  const approverRole = catalogue.items.find((r: any) => r.key === 'academic_reviewer');
  const invitation = (await request('/admin/invitations', 201, admin.token, 'POST', { name: 'Invited Test Reviewer', email: inviteEmail, roleIds: [approverRole.id], institution: 'Local Test Institution', designation: 'Test Reviewer', description: 'A disposable local reviewer for identity acceptance checks.', expertise: ['defence/air'] })).data;
  users.push(invitation.userId);
  const inviteToken = async () => (await db.query("select body from email_outbox where \"to\"=$1 and kind='invitation' order by created_at desc limit 1", [inviteEmail])).rows[0].body.match(/token=([^\s]+)/)[1];
  await request('/auth/forgot',200,'','POST',{email:inviteEmail});
  assert.equal((await db.query("select id from auth_tokens where user_id=$1 and kind='reset_password'",[invitation.userId])).rowCount,0,'Forgot password cannot bypass an invitation');checks++;
  const oldToken = await inviteToken();
  await request('/auth/invitation', 200, '', 'POST', { action: 'inspect', token: oldToken });
  await request(`/admin/invitations/${invitation.invitationId}`, 200, admin.token, 'POST', { action: 'resend' });
  await request('/auth/invitation', 400, '', 'POST', { action: 'inspect', token: oldToken });
  const newToken = await inviteToken(), invitedPassword = 'Test' + randomBytes(16).toString('hex') + '3';
  const accepted = await request('/auth/invitation', 200, '', 'POST', { action: 'accept', token: newToken, password: invitedPassword, acceptTerms: true });
  const inviteCookie = accepted.response.headers.get('set-cookie')!.split(';')[0], inviteSession = inviteCookie.slice(inviteCookie.indexOf('=') + 1);
  await request('/auth/invitation', 400, '', 'POST', { action: 'accept', token: newToken, password: invitedPassword, acceptTerms: true });
  const setup = (await request('/auth/mfa/setup', 200, inviteSession, 'POST', {})).data;
  const enabled = (await request('/auth/mfa/enable', 200, inviteSession, 'POST', { code: await generate({ secret: setup.secret }) })).data;
  assert.equal(enabled.codes.length, 10); checks++;
  await request('/submissions',403,inviteSession);await request('/auth/mfa/recovery-codes/confirm',200,inviteSession,'POST',{receipt:enabled.receipt,saved:true});
  await request('/auth/mfa/disable', 403, inviteSession, 'POST', { password: invitedPassword, code: await generate({ secret: setup.secret }) });
  await request('/auth/login', 401, '', 'POST', { email: inviteEmail, password: invitedPassword });
  await request('/auth/login', 200, '', 'POST', { email: inviteEmail, password: invitedPassword, code: enabled.codes[0] });
  await request('/auth/login', 401, '', 'POST', { email: inviteEmail, password: invitedPassword, code: enabled.codes[0] });
  const regenerated = (await request('/auth/mfa/recovery-codes', 200, inviteSession, 'POST', { password: invitedPassword, code: await generate({ secret: setup.secret }) })).data;
  await request('/auth/mfa/recovery-codes/confirm',200,inviteSession,'POST',{receipt:regenerated.receipt,saved:true});
  await request('/auth/login', 401, '', 'POST', { email: inviteEmail, password: invitedPassword, code: enabled.codes[1] });
  await request('/auth/login', 200, '', 'POST', { email: inviteEmail, password: invitedPassword, code: regenerated.codes[0] });
  const resetToken=randomBytes(32).toString('base64url');
  await db.query("insert into auth_tokens(user_id,kind,token_hash,expires_at) values($1,'reset_password',$2,now()+interval '1 hour')",[verified.data.user.id,sha(resetToken)]);
  await request('/auth/reset',400,'','POST',{token:resetToken,password:'short'});
  assert.equal((await db.query('select used_at from auth_tokens where token_hash=$1',[sha(resetToken)])).rows[0].used_at,null,'Invalid password leaves reset link usable');checks++;
  const resetPassword='Secure'+randomBytes(16).toString('hex')+'9';
  const concurrent=await Promise.all([1,2].map(()=>fetch(QA_API+'/v1/auth/reset',{method:'POST',headers:{Origin:'http://www.localhost:3001','Content-Type':'application/json','x-forwarded-for':testIp},body:JSON.stringify({token:resetToken,password:resetPassword})})));
  assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,400],'Only one concurrent reset can claim a link');checks++;
  await request('/auth/reset',400,'','POST',{token:resetToken,password:resetPassword});
  await request('/me/export',401,userToken);
  assert.equal(await archiveDigest(),digestBefore,'All archive post fields are unchanged');checks++;
  assert.equal((await db.query("select count(*)::int n from posts where source='archive'")).rows[0].n, countBefore); checks++;
  console.log(JSON.stringify({ passed: true, checks, archiveRowsUnchanged: countBefore,archiveChecksumUnchanged:true, coverage: ['55 permissions', 'anonymous / reader denial', 'mandatory MFA', 'stale role version', 'role separation', 'self privilege guard', 'session revocation', 'OTP pre-account / attempts / resend / replay', 'application return and resubmission', 'approval grants only selected track', 'personal data export', 'contributor type restrictions', 'invitation resend and single-use', 'MFA enrolment and recovery replay denial','incomplete application draft','invitation reset bypass denial','reset validation preserves token','concurrent reset single-use and session revocation','archive full-row checksum'] }));
} finally {
  const photoFiles=(await db.query('delete from profile_photos where user_id=any($1::uuid[]) returning file_key',[users])).rows;for(const photo of photoFiles)await fs.unlink(path.resolve(process.env.MEDIA_DIR||'../media',photo.file_key)).catch(()=>{});
  for (const id of users) await db.query('delete from users where id=$1', [id]);
  for (const id of roles) await db.query('delete from platform_roles where id=$1', [id]);
  for (const email of emails) {
    await db.query('delete from pending_signups where email=$1', [email]);
    await db.query('delete from email_outbox where "to"=$1', [email]);
  }
  await db.end();
}
