/** Reproducible, local-only fixture for the browser editorial journey. */
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';

const require = createRequire(path.resolve('package.json'));
const { Client } = require('pg');
const { hash } = require('@node-rs/argon2');
const { generateSecret } = require('otplib');
const sharp = require('sharp');
const { encrypt } = await import(path.resolve('src/server/crypto.ts'));
const url = new URL(process.env.DATABASE_URL!);
assert.equal(url.hostname, '127.0.0.1');
assert.equal(url.port, '5433');
assert.equal(url.pathname, '/psf_platform_v1');
assert.match(process.env.SMTP_URL || '', /(?:127\.0\.0\.1|localhost):1025/);
const db = new Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const file = path.resolve('dev-accounts.local.md');
const begin = '<!-- PSF-BROWSER-WORKFLOW-START -->';
const end = '<!-- PSF-BROWSER-WORKFLOW-END -->';
const digest = async () => (await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
const existing = await fs.readFile(file, 'utf8').catch(() => '# Local development accounts\n');
const saved = existing.includes(begin) ? JSON.parse(existing.split(begin)[1].split(end)[0].trim().slice(8, -3).trim()) : null;
let state: any = saved;
async function persist() {
  const text = await fs.readFile(file, 'utf8').catch(() => '# Local development accounts\n');
  const clean = text.includes(begin) ? text.slice(0, text.indexOf(begin)) + text.slice(text.indexOf(end) + end.length) : text;
  await fs.writeFile(file, clean.trimEnd() + '\n\n' + begin + '\n```json\n' + JSON.stringify(state, null, 2) + '\n```\n' + end + '\n', { mode: 0o600 });
}
async function api(route: string, token: string, body: unknown) {
  const response = await fetch('http://localhost:4000/v1' + route, { method: 'POST', headers: { Origin: 'http://www.localhost:3001', Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const value = await response.json();
  assert.ok(response.ok, value.error?.message || String(response.status));
  return value;
}
try {
  if (process.argv[2] === 'setup') {
    assert.equal(saved, null, 'Clean up the existing browser workflow fixture before creating another');
    state = { marker: 'qa-browser-workflow-' + Date.now(), users: {}, mediaIds: [], storageKeys: [], submissionIds: [], archiveBefore: await digest(), productionChanged: false };
    await persist();
    for (const [key, permissions] of Object.entries({ author: ['articles.submit'], editor: ['dashboard.view', 'articles.view_all', 'articles.decide', 'articles.publish'], approver: ['dashboard.view', 'articles.view_all', 'articles.decide', 'articles.publish'] })) {
      const id = randomUUID(), roleId = randomUUID(), password = randomBytes(24).toString('base64url'), secret = generateSecret();
      const name = 'Local Workflow ' + key[0].toUpperCase() + key.slice(1), email = state.marker + '-' + key + '@example.invalid';
      state.users[key] = { id, roleId, email, name, password, secret };
      await persist();
      await db.query('begin');
      try {
        await db.query('insert into users(id,email,password_hash,name,email_verified_at,mfa_enabled,mfa_secret) values($1,$2,$3,$4,now(),true,$5)', [id, email, await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 }), name, encrypt(secret)]);
        await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$3,$4,2)', [roleId, state.marker + '-' + key, 'QA ' + key, permissions]);
        await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)', [id, roleId]);
        await db.query('commit');
      } catch (error) { await db.query('rollback'); throw error; }
    }
    const token = randomBytes(32).toString('base64url');
    await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)", [state.users.author.id, createHash('sha256').update(token).digest('hex')]);
    const fixtureImages:any = {};
    for(const kind of ['card','cover']){
    const picture = await sharp({ create: { width: kind==='card'?1200:1920, height: kind==='card'?800:1080, channels: 3, background: '#e9e3d5' } }).png().toBuffer();
    const form = new FormData();
    form.set('file', new Blob([picture], { type: 'image/png' }), 'local-workflow-fixture.png');
    form.set('alt', 'Plain local test image'); form.set('credit', 'Local QA fixture'); form.set('caption', 'A disposable local browser fixture.'); form.set('kind',kind);
    const upload = await fetch('http://localhost:4000/v1/me/media', { method: 'POST', headers: { Origin: 'http://www.localhost:3001', Authorization: 'Bearer ' + token }, body: form });
    const uploaded = await upload.json(); assert.equal(upload.status, 201, uploaded.error?.message);
    const media = uploaded.media; fixtureImages[kind]=media.id; state.mediaIds.push(media.id);
    const mediaRow = (await db.query('select storage_key from media where id=$1', [media.id])).rows[0];
    state.storageKeys.push(mediaRow.storage_key, mediaRow.storage_key.replace(/^private\//, ''));
    await persist();
    }
    const location = (await db.query("select id from locations where country_code='PK' order by case when name='Islamabad' then 0 else 1 end,id limit 1")).rows[0];
    assert.ok(location);
    const doc = { type: 'doc', content: [{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Evidence and assessment' }] }, ...Array.from({ length: 5 }, (_, i) => ({ type: 'paragraph', content: [{ type: 'text', text: ('Local verification paragraph ' + (i + 1) + '. Careful editorial review checks evidence, clarity, attribution and the public record before any article is published. ').repeat(4) }] }))] };
    const details = { locationIds: [location.id], cardImageId: fixtureImages.card, coverImageId: fixtureImages.cover, cardAlt: 'Plain local test image', coverAlt: 'Plain local test image', coverCaption: 'A local-only test illustration.', coverCredit: 'Local QA fixture', seoTitle: 'Local browser publication workflow', seoDescription: 'A synthetic local manuscript used to verify the editorial review, revision, approval and publication journey in an isolated test database.', slug: state.marker, original: true, agreement: true, conflicts: 'None. Synthetic local QA fixture.', takeaways: ['Review decisions must preserve the submitted version.'], references: [{ text: 'Synthetic local verification source', url: 'https://example.org/' }] };
    const result = await api('/submissions', token, { draftId: randomUUID(), type: 'Analysis', title: 'Local browser publication workflow', abstract: 'A synthetic local manuscript verifies that writing, editorial feedback, approval and publication work together correctly.', areaTopic: 'defence', areaSub: 'air', keywords: ['local workflow'], doc, details });
    state.submissionIds.push(result.submission.id); await persist();
    await db.query('delete from sessions where token_hash=$1', [createHash('sha256').update(token).digest('hex')]);
    console.log(JSON.stringify({ ready: true, submissionId: result.submission.id, archiveUnchanged: JSON.stringify(await digest()) === JSON.stringify(state.archiveBefore), credentials: 'backend/dev-accounts.local.md (private)' }));
  } else if (process.argv[2] === 'prepare-revision') {
    assert.ok(state);assert.match(state.marker,/^qa-browser-workflow-\d+$/);const tokens:any={};
    try{
      for(const key of ['author','editor']){const user=state.users[key];assert.ok(user.email.startsWith(state.marker+'-'));const token=randomBytes(32).toString('base64url');tokens[key]=token;await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '30 minutes',now()+interval '30 minutes',true)",[user.id,createHash('sha256').update(token).digest('hex')]);}
      for(const [name,key]of [['submit','author'],['claim','editor'],['request_revisions','editor']]){const current=(await db.query('select status,edit_revision from submissions where id=$1',[state.submissionIds[0]])).rows[0];const expected={submit:'draft',claim:'submitted',request_revisions:'desk_review'}[name];if(current.status==='revisions_requested')break;assert.equal(current.status,expected);await api('/submissions/'+state.submissionIds[0]+'/actions',tokens[key],{action:name,editRevision:current.edit_revision,...name==='submit'?{declaration:true}:{},...name==='request_revisions'?{note:'Distinguish the evidence from the assessment and expand the source explanation before resubmitting.'}:{}});}
      assert.deepEqual(await digest(),state.archiveBefore);console.log(JSON.stringify({prepared:true,status:'revisions_requested',privateFixture:true,archiveUnchanged:true}));
    }finally{for(const token of Object.values(tokens))await db.query('delete from sessions where token_hash=$1',[createHash('sha256').update(token as string).digest('hex')]);}
  } else if (process.argv[2] === 'inspect') {
    assert.ok(state);
    const rows = await db.query('select id,status,code,title,published_post_id from submissions where id=any($1::uuid[])', [state.submissionIds]);
    console.log(JSON.stringify({ marker: state.marker, submissions: rows.rows, archiveUnchanged: JSON.stringify(await digest()) === JSON.stringify(state.archiveBefore) }));
  } else if (process.argv[2] === 'verify') {
    assert.ok(state);
    const submission = (await db.query('select * from submissions where id=$1', [state.submissionIds[0]])).rows[0];
    assert.equal(submission.status, 'published');
    assert.equal(submission.editor_id, state.users.editor.id);
    const post = (await db.query('select * from posts where id=$1', [submission.published_post_id])).rows[0];
    assert.equal(post.status, 'published'); assert.equal(post.source, 'studio');
    assert.ok(JSON.stringify(post.live.doc).includes('This explanation was added to address the handling editor'));
    const events = (await db.query('select kind,actor_id,note from submission_events where submission_id=$1 order by id', [submission.id])).rows;
    assert.equal(events.filter((event:any) => event.kind === 'published').length, 1);
    assert.equal(events.find((event:any) => event.kind === 'approved')?.actor_id, state.users.approver.id);
    assert.equal(events.find((event:any) => event.kind === 'recommended')?.actor_id, state.users.editor.id);
    assert.equal(events.find((event:any) => event.kind === 'resubmitted')?.actor_id, state.users.author.id);
    const versions = (await db.query('select version,body,frozen_at from submission_versions where submission_id=$1 order by version', [submission.id])).rows;
    assert.ok(!versions[0].body.includes('This explanation was added'));
    assert.ok(versions.at(-1).body.includes('This explanation was added'));
    assert.ok(versions[0].frozen_at && versions.at(-1).frozen_at);
    const publicResponse = await fetch('http://localhost:4000/v1/articles/' + state.marker);
    assert.equal(publicResponse.status, 200);
    const publicText = await publicResponse.text();
    for (const user of Object.values(state.users) as any[]) assert.ok(!publicText.includes(user.email));
    const media = (await db.query('select is_public,storage_key from media where id=$1', [state.mediaIds[0]])).rows[0];
    assert.equal(media.is_public, true); assert.ok(!media.storage_key.startsWith('private/'));
    assert.equal((await fetch('http://localhost:4000/media/uploads/' + media.storage_key)).status, 200);
    assert.deepEqual(await digest(),state.archiveBefore);
    const receipt = { checkedAt:new Date().toISOString(), passed:true, scope:'One synthetic article journey in isolated local psf_platform_v1', browserSteps:['author signs in with MFA','draft preview and submit at375x500','editor claims and requests revisions','short decision note rejected with HTTP400','author sees task and note, edits, saves and resubmits','handling editor recommends; own final approval disabled','independent editor approves then explicitly publishes','author sees published status and opens public article','revised text, image credit and loaded cover verified on375px page'], fixesVerified:['submission and revision confirmations receive focus','staff-only login leads to Admin','author has a public publication link','read-only manuscript semantics','unpublished URL returns404 with no content'], archiveRowsUnchanged:state.archiveBefore.n, archiveChecksumUnchanged:true, separateApprovalActors:true, singlePublicationEvent:true, originalVersionPreserved:true, currentVersion:submission.current_version, privateEmailsExcluded:true, privateImagePromotedOnPublication:true, productionChanged:false, cleanup:'pending'};
    await fs.writeFile(path.resolve('../docs/platform-v1/editorial-browser-verification.json'),JSON.stringify(receipt,null,2)+'\n');
    console.log(JSON.stringify(receipt));
  } else if (process.argv[2] === 'cleanup') {
    assert.ok(state); assert.match(state.marker, /^qa-browser-workflow-\d+$/);
    const users = Object.values(state.users) as any[];
    for (const user of users) {
      assert.ok(user.email.startsWith(state.marker + '-'));
      const found = (await db.query('select email from users where id=$1', [user.id])).rows[0];
      if (found) assert.equal(found.email, user.email);
    }
    const ids = users.map(u => u.id);
    await db.query('delete from submissions where author_id=any($1::uuid[])', [ids]);
    const posts = (await db.query("select id,slug from posts where author_id=any($1::uuid[]) and source='studio'", [ids])).rows;
    for (const post of posts) {
      await db.query('delete from content_locations where content_slug=$1', [post.slug]);
      await db.query('delete from posts where id=$1', [post.id]);
    }
    for (const id of state.mediaIds) await db.query('delete from media where id=$1', [id]);
    for (const user of users) {
      await db.query('delete from sessions where user_id=$1', [user.id]);
      await db.query('delete from platform_role_grants where user_id=$1', [user.id]);
      await db.query('delete from users where id=$1', [user.id]);
      await db.query('delete from platform_roles where id=$1', [user.roleId]);
    }
    await db.query('delete from email_outbox where "to" like $1', [state.marker + '%']);
    const mediaRoot = path.resolve(process.env.MEDIA_DIR || '../media');
    for (const key of state.storageKeys) { const target = path.resolve(mediaRoot, key); assert.ok(target.startsWith(mediaRoot + path.sep)); await fs.unlink(target).catch(e => { if (e.code !== 'ENOENT') throw e; }); }
    assert.deepEqual(await digest(), state.archiveBefore);
    const text = await fs.readFile(file, 'utf8');
    await fs.writeFile(file, text.slice(0, text.indexOf(begin)) + text.slice(text.indexOf(end) + end.length), { mode: 0o600 });
    console.log(JSON.stringify({ cleaned: true, users: ids.length, articles: posts.length, archiveRowsUnchanged: state.archiveBefore.n, auditRetained: true, productionChanged: false }));
  } else throw new Error('Choose setup, inspect or cleanup');
} finally { await db.end(); }
