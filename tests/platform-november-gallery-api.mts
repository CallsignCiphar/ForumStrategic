import {COOKIE_POLICY_VERSION} from '../shared/consent-policy.ts';
/** Actual scanner, filesystem, publication and permission checks in the owned disposable database only. */
import assert from 'node:assert/strict';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
process.chdir(new URL('../backend/',import.meta.url).pathname); // Worker uses the same bundled-asset root as the API.
const require = createRequire(new URL('../backend/package.json', import.meta.url));
const { Client } = require('pg'), sharp = require('sharp');
const url = new URL(process.env.DATABASE_OWNER_URL!);
assert.equal(url.hostname, '127.0.0.1'); assert.equal(url.port, '5433'); assert.ok(['/psf_platform_v1','/psf_gallery_controls_qa'].includes(url.pathname));
const appUrl = new URL(process.env.DATABASE_URL!);
assert.equal(appUrl.host,url.host); assert.equal(appUrl.pathname,url.pathname);
assert.match(process.env.MEDIA_DIR||'',/^(?:\/private)?\/tmp\/psf-(?:november-integration-[^/]+|portal-qa\.[A-Za-z0-9]+)\/media$/);
const db = new Client({ connectionString: url.href }); await db.connect();
const marker = 'nov-gallery-' + Date.now(), people: string[] = [], photos: string[] = [];
const testCategories: string[] = [];
const base = url.pathname==='/psf_gallery_controls_qa'?'http://127.0.0.1:4114/v1':'http://127.0.0.1:4000/v1'; let checks = 0, requestNumber = 0;
const original = (await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0];
const cards = (await db.query("select md5(coalesce(string_agg(row_to_json(c)::text,'' order by id),'')) digest from id_cards c")).rows[0];
const previous = (await db.query("select * from platform_settings where key='gallery'")).rows[0];
const { processGalleryPublications, cleanGalleryFiles } = await import('../backend/src/server/gallery-publisher');
const { pool } = await import('../backend/src/db/client');
function check(value: unknown, label: string) { assert.ok(value, label); checks++; }
async function req(route: string, status: number, options: any = {}) {
  const { method = 'GET', data, actor, cookie = false, origin = 'http://www.localhost:3001', consent = false, ip, dnt = false } = options;
  const multi = data instanceof FormData, now = Date.now();
  const consentCookie = consent ? 'psf_consent=' + encodeURIComponent(JSON.stringify({ version: COOKIE_POLICY_VERSION,
    chosenAt: now - 1000, expiresAt: now + 86400000, analytics: true, social: false, video: false })) : '';
  const response = await fetch(base + route, { method, headers: { Origin: origin,
    'User-Agent': 'PSF-disposable-gallery-check', 'x-forwarded-for': ip || `127.78.${Math.floor(++requestNumber / 250) + 1}.${requestNumber % 250 + 1}`,
    ...dnt ? { DNT: '1' } : {},
    ...actor && !cookie ? { Authorization: 'Bearer ' + actor.token } : {},
    ...consentCookie || cookie && actor ? { Cookie: [cookie && actor ? 'psf_session=' + actor.token : '', consentCookie].filter(Boolean).join('; ') } : {},
    ...data && !multi ? { 'Content-Type': 'application/json' } : {} },
    body: data ? multi ? data : JSON.stringify(data) : undefined, signal: AbortSignal.timeout(60000) });
  const bytes = Buffer.from(await response.arrayBuffer());
  const value = response.headers.get('content-type')?.includes('application/json') ? JSON.parse(bytes.toString()) : null;
  assert.equal(response.status, status, route + ': ' + (value?.error?.message || response.status)); checks++;
  return { response, bytes, value };
}
async function person(kind: 'photographer' | 'admin' | 'reader') {
  const row = (await db.query('insert into users(email,password_hash,name,email_verified_at,mfa_enabled) values($1,$2,$3,now(),$4) returning id',
    [marker + '-' + people.length + '@example.invalid', '!disposable-disabled-password', 'Disposable Gallery Tester', kind === 'admin'])).rows[0];
  people.push(row.id);
  if (kind === 'admin') await db.query("insert into user_roles(user_id,role) values($1,'super_admin')", [row.id]);
  if (kind !== 'reader') await db.query("insert into platform_role_grants(user_id,role_id) select $1,id from platform_roles where key='photographer'", [row.id]);
  const slug = marker + '-' + people.length;
  await db.query('insert into profiles(user_id,slug,display_name,is_public) values($1,$2,$3,false)', [row.id, slug, 'Disposable Photographer']);
  const token = randomBytes(32).toString('base64url');
  await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '2 hours',now()+interval '2 hours',true)",
    [row.id, createHash('sha256').update(token).digest('hex')]);
  return { ...row, token, slug };
}
let category: string,legalVersions:any;let categoryBase=0;
const metadata = (title: string) => ({ title, caption: 'An original photograph submitted for isolated workflow verification.',
  categoryId: category, location: 'Islamabad, Pakistan', takenOn: '2026-11-01', tags: [marker],
  alt: 'A geometric landscape used only in an isolated gallery workflow test', metaTitle: '', metaDescription: '' });
const declarations = { ownWork: true, noSensitiveContent: true, licenceToPublish: true, contributorAgreement: true };
const image = (colour = '#135e3c', width = 1400, height = 900) => sharp({ create: { width, height, channels: 3, background: colour } })
  .withExif({ IFD0: { Make: 'Disposable camera', Model: 'QA only' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '34/1 0/1 0/1', GPSLongitudeRef: 'E', GPSLongitude: '73/1 0/1 0/1' } }).jpeg({ quality: 85 }).toBuffer();
function form(bytes: Buffer, details: any, id = randomUUID()) {
  const data = new FormData(); data.set('file', new Blob([bytes], { type: 'image/jpeg' }), 'photograph.jpg');
  data.set('kind', 'gallery-photo'); data.set('uploadId', id); data.set('alt', details.alt); data.set('credit', 'Disposable Photographer');
  data.set('metadata', JSON.stringify(details)); return data;
}
async function action(actor: any, id: string, action: string, admin = false, extra: any = {}, status = 200) {
  const detail = (await req(`${admin ? '/admin/gallery' : '/me/photos'}/${id}`, 200, { actor })).value;
  return req(`${admin ? '/admin/gallery' : '/me/photos'}/${id}/actions`, status,
    { actor, method: 'POST', data: { action, version: detail.photo.version,...action==='submit'?{legalVersions}:{}, ...extra } });
}
try {
  const photographer = await person('photographer'), other = await person('photographer'), admin = await person('admin'), reader = await person('reader');
  legalVersions=(await req('/platform/legal-versions',200)).value;
  const categories = (await req('/gallery/categories', 200)).value.items.filter((row:any)=>['air','land','sea','others'].includes(row.slug));
  check(categories.length === 4 && categories.every((row: any) => Number.isInteger(row.count)&&row.count>=0), 'Four real categories with numeric published counts'); category = categories[0].id;categoryBase=categories[0].count;
  const gallerySettings = (await req('/admin/taxonomy', 200, { actor: admin })).value.items.find((row: any) => row.id === category);
  check(gallerySettings.showGalleryFilter === true && gallerySettings.acceptGalleryUploads === true,
    'Existing active Gallery categories default to visible filters and open uploads.');
  await req('/me/photos', 401); await req('/me/photos', 403, { actor: reader });
  await req('/admin/gallery', 403, { actor: photographer });
  const bytes = await image(), details = metadata(marker + '-first'), uploadId = randomUUID();
  const incomplete=await req('/me/photos',400,{actor:photographer,method:'POST',data:form(bytes,{...details,categoryId:''})});
  check(incomplete.value.error.message==='Choose a gallery category.', 'Incomplete draft gives a clear category message');
  await req('/me/photos', 403, { actor: photographer, cookie: true, origin: 'https://untrusted.invalid', method: 'POST', data: form(bytes, details) });
  // Any dimensions are accepted now (owner, 10 Dec 2026); only a file that is not an image is refused.
  await req('/me/photos', 400, { actor: photographer, method: 'POST', data: form(Buffer.from('not an image'), details) });
  const uploaded = (await req('/me/photos', 201, { actor: photographer, method: 'POST', data: form(bytes, details, uploadId) })).value;
  photos.push(uploaded.id); check(uploaded.quota.used === 1 && uploaded.status === 'draft', 'Draft uses one monthly upload');
  await action(photographer,uploaded.id,'withdraw',false,{},409);
  const replay = (await req('/me/photos', 201, { actor: photographer, method: 'POST', data: form(bytes, details, uploadId) })).value;
  check(replay.replayed && replay.quota.used === 1, 'Idempotent upload consumes no extra quota');
  await req('/me/photos', 409, { actor: photographer, method: 'POST', data: form(bytes, details) });
  await req('/me/photos/' + uploaded.id, 404, { actor: other });
  await req('/me/photos/' + uploaded.id + '/original', 401);
  await req('/me/photos/' + uploaded.id + '/original', 404, { actor: other });
  const originalBytes = (await req('/me/photos/' + uploaded.id + '/original', 200, { actor: photographer })).bytes;
  check(originalBytes.equals(bytes), 'Private original preserves exact bytes');
  await req('/gallery/photos/' + details.title, 404);
  const privateDetail = (await req('/me/photos/' + uploaded.id, 200, { actor: photographer })).value;
  check(!JSON.stringify(privateDetail).includes('submissionContext') && !JSON.stringify(privateDetail).includes('storageKey'), 'Private response excludes raw storage/security keys');
  await req('/me/photos/'+uploaded.id+'/actions',400,{actor:photographer,method:'POST',data:{action:'submit',version:privateDetail.photo.version,declarations}});
  await req('/me/photos/'+uploaded.id+'/actions',409,{actor:photographer,method:'POST',data:{action:'submit',version:privateDetail.photo.version,declarations,legalVersions:{...legalVersions,agreement:'obsolete'}}});
  // The "I took this photograph myself" declaration is optional (owner, 10 Dec 2026); the other three stay mandatory.
  for (const key of ['noSensitiveContent', 'licenceToPublish', 'contributorAgreement']) await action(photographer, uploaded.id, 'submit', false, { declarations: { ...declarations, [key]: false } }, 400);
  await action(photographer, uploaded.id, 'submit', false, { declarations });
  const submissionNotices=(await req('/me/notifications?category=submissions',200,{actor:photographer})).value.items;
  check(submissionNotices.some((notice:any)=>notice.title==='Photograph submitted for review'&&notice.href==='/portal/contributions/'+uploaded.id),'Submission in-app receipt links to the photograph');
  await req('/me/photos/' + uploaded.id + '/file', 409, { actor: photographer, method: 'POST', data: form(bytes, { ...details, version: 2 }) });
  await req('/me/photos/' + uploaded.id, 409, { actor: photographer, method: 'PATCH', data: { ...details, version: 1 } });
  await action(admin, uploaded.id, 'request_changes', true, { note: 'Hey' }, 400);
  await action(admin, uploaded.id, 'request_changes', true, { note: 'Please expand the context in your caption.' });
  const changed = (await req('/me/photos/' + uploaded.id, 200, { actor: photographer })).value;
  await req('/me/photos/' + uploaded.id, 200, { actor: photographer, method: 'PATCH', data: { ...details, caption: details.caption + ' Additional context supplied.', version: changed.photo.version } });
  await action(photographer, uploaded.id, 'submit', false, { declarations });
  await action(photographer, uploaded.id, 'approve', false, {}, 403);
  await action(admin, uploaded.id, 'approve', true);
  await processGalleryPublications();
  const live = (await req('/gallery/photos/' + details.title, 200)).value.photo;
  check(live.photographer.name === 'Disposable Photographer' && !JSON.stringify(live).includes('example.invalid'), 'Public credit does not disclose account email/private profile');
  check(live.camera.Make === 'Disposable camera' && !JSON.stringify(live.camera).includes('GPS'), 'Only approved camera fields are exposed');
  const mediaPath = new URL(live.images.display).pathname.replace('/api/v1', '');
  const display = await req(mediaPath, 200), meta = await sharp(display.bytes).metadata();
  check(meta.width === 1400 && meta.height === 959, 'Credit strip is added below the intact photograph');
  const exifr = require('exifr'), publicExif = await exifr.parse(display.bytes);
  check(!publicExif?.latitude && !publicExif?.longitude && publicExif?.Copyright?.includes('Disposable Photographer'), 'Framed public JPEG has copyright and no GPS');
  const files = (await db.query('select * from gallery_files where photo_id=$1', [uploaded.id])).rows;
  check(files.length === 9 && files.filter((file: any) => file.is_public).length === 8, 'Eight real derivatives and one private original');
  for (const file of files.filter((file: any) => file.variant.startsWith('thumb_'))) {
    const content = await fs.readFile(path.join(process.env.MEDIA_DIR!, file.storage_key));
    const info = await sharp(content).metadata(); check(!info.exif, 'Thumbnail contains no EXIF');
  }
  const feed = (await req('/gallery/photos?category=' + categories[0].slug + '&tag='+encodeURIComponent(marker), 200)).value;
  check(feed.total === 1 && feed.items[0].slug === details.title, 'Actual filters select the published photograph');
  check(feed.categories.find((category:any)=>category.slug===categories[0].slug)?.count===categoryBase+1,'Category badge agrees with actual published photograph count');
  check((await req('/gallery/photos?category=missing', 200)).value.total === 0, 'Unmatched category has no results');
  check((await req('/gallery/home', 200)).value.lead.slug === details.title, 'Homepage reads published gallery data');
  check(!(await req('/gallery/photos/' + details.title + '/view', 200, { method: 'POST' })).value.counted, 'No analytics count without consent');
  check(!(await req('/gallery/photos/' + details.title + '/view', 200, { method: 'POST', consent: true, dnt: true })).value.counted, 'Privacy preference excludes counting');
  const consentIp = '198.51.100.201';
  check((await req('/gallery/photos/' + details.title + '/view', 200, { method: 'POST', consent: true, ip: consentIp })).value.counted, 'Consented view counted');
  check(!(await req('/gallery/photos/' + details.title + '/view', 200, { method: 'POST', consent: true, ip: consentIp })).value.counted, 'Same-day view deduplicated');
  const download = await req('/gallery/photos/' + details.title + '/download', 200, { consent: true, ip: consentIp });
  check(download.bytes.equals(display.bytes) && download.response.headers.get('content-disposition')?.includes('attachment'), 'Download contains framed public copy');
  await action(admin, uploaded.id, 'feature', true, { featured: true });
  const selected=(await req('/admin/featured?gallery=true',200,{actor:admin})).value.gallery;
  check(selected.key==='gallery_featured_photo'&&selected.current.id===uploaded.id,'Central featured screen reads existing gallery selection');
  check(selected.items.some((item:any)=>item.id===uploaded.id)&&!JSON.stringify(selected).includes('example.invalid'),'Candidates contain public-only credit and no account email');
  await req('/admin/featured?gallery=true',401);await req('/admin/featured?gallery=true',403,{actor:reader});
  const second=(await req('/me/photos',201,{actor:other,method:'POST',data:form(await image('#956137'),metadata(marker+'-second'))})).value;photos.push(second.id);
  await action(other,second.id,'submit',false,{declarations});await action(admin,second.id,'approve',true);await processGalleryPublications();
  const oldVersion=selected.current.version;
  await action(admin,second.id,'feature',true,{featured:true});
  const afterReplacement=(await req('/admin/featured?gallery=true',200,{actor:admin})).value.gallery;
  check(afterReplacement.current.id===second.id,'Second photo atomically replaces selected photo');
  check((await db.query('select count(*)::int n from gallery_photos where featured_home')).rows[0].n===1,'At most one gallery feature is stored');
  const displaced=(await db.query('select version,featured_home from gallery_photos where id=$1',[uploaded.id])).rows[0];
  check(!displaced.featured_home&&displaced.version===oldVersion+1,'Displaced selection advances optimistic version');
  check((await db.query("select 1 from gallery_reviews where photo_id=$1 and action='feature' and version=$2",[uploaded.id,displaced.version])).rowCount===1,'Displaced selection has permanent editorial history');
  await req('/admin/gallery/'+uploaded.id+'/actions',409,{actor:admin,method:'POST',data:{action:'feature',version:oldVersion,featured:true}});
  await action(admin,uploaded.id,'feature',true,{featured:true});
  check((await req('/gallery/photos?category='+categories[0].slug,200)).value.items[0].slug===details.title,'Chosen older photograph leads the gallery, not just Home');
  check((await req('/gallery/home',200)).value.lead.slug===details.title,'Same chosen photograph leads Home');
  await action(admin,second.id,'deactivate',true);

  await action(photographer, uploaded.id, 'deactivate');
  const liveQueue=(await req('/me/photos?status=published',200,{actor:photographer})).value,inactiveQueue=(await req('/me/photos?status=inactive',200,{actor:photographer})).value;
  check(liveQueue.total===0&&!liveQueue.items.some((item:any)=>item.id===uploaded.id),'Live queue excludes deactivated photographs');
  check(inactiveQueue.total===1&&inactiveQueue.items[0].id===uploaded.id&&inactiveQueue.items.every((item:any)=>!item.active&&item.status==='published'),'Inactive filter shows only inactive published photos');
  check(inactiveQueue.counts.find((row:any)=>row.status==='inactive')?.count===1&&!inactiveQueue.counts.some((row:any)=>row.status==='published'&&row.count>0),'Live/inactive badge counts match actual visibility');
  const inactiveAdmin=(await req('/admin/gallery?status=inactive&photographer='+photographer.id,200,{actor:admin})).value;check(inactiveAdmin.items.every((item:any)=>!item.active&&item.status==='published')&&inactiveAdmin.total===1,'Admin inactive queue respects photographer intersection');
  await req('/gallery/photos/' + details.title, 410); await req(mediaPath, 404);
  await action(photographer, uploaded.id, 'reactivate'); await req('/gallery/photos/' + details.title, 410);
  const reactivation = (await req('/me/photos/' + uploaded.id, 200, { actor: photographer })).value;
  check(reactivation.photo.status === 'pending_reactivation' && !reactivation.photo.active, 'Owner reactivation requires approval');
  await action(photographer,uploaded.id,'delete');
  await action(photographer,uploaded.id,'restore');
  const restored=(await req('/me/photos?status=inactive',200,{actor:photographer})).value;
  check(restored.items.some((row:any)=>row.id===uploaded.id&&row.status==='published'&&!row.active),'Restoration cancels the pending reactivation and puts the photograph back in Inactive');
  await action(photographer,uploaded.id,'reactivate');
  await action(admin, uploaded.id, 'approve', true); await processGalleryPublications(); await req(mediaPath, 200);
  await action(photographer, uploaded.id, 'delete'); await req('/gallery/photos/' + details.title, 410);
  check((await req('/me/photos?status=deleted', 200, { actor: photographer })).value.total === 1, 'Soft deletion remains restorable');
  check((await req('/me/photos', 200, { actor: photographer })).value.quota.used === 1, 'Deletion does not refund quota');
  await action(photographer, uploaded.id, 'restore'); await req('/gallery/photos/' + details.title, 410);
  await action(admin, uploaded.id, 'reactivate', true); await req(mediaPath, 200);
  await action(photographer, uploaded.id, 'delete'); await action(admin, uploaded.id, 'hard_delete', true, { confirmation: 'DELETE' }, 403);
  // The cap is arbitrated in SQL, including two simultaneous valid original uploads.
  await db.query("insert into platform_settings(key,value) values('gallery',$1) on conflict(key) do update set value=excluded.value", [{ monthlyUploadLimit: 2, allowDownloads: true }]);
  const concurrent = await Promise.all(['#c47733', '#4488cc'].map(async (colour, i) => {
    const result = await fetch(base + '/me/photos', { method: 'POST', headers: { Authorization: 'Bearer ' + photographer.token, Origin: 'http://www.localhost:3001' },
      body: form(await image(colour), metadata(marker + '-race-' + i)), signal: AbortSignal.timeout(60000) });
    const value = await result.json(); if (result.status === 201) photos.push(value.id); return result.status;
  }));
  check(concurrent.sort().join(',') === '201,429', 'Concurrent uploads cannot exceed the monthly cap');
  const own = (await req('/me/photos', 200, { actor: photographer })).value;
  check(own.quota.used === 2, 'The winning upload consumes exactly one allowance');
  // An administrator who also photographs keeps full authority over their own photograph (owner, 10 Dec 2026).
  const selfUpload = (await req('/me/photos', 201, { actor: admin, method: 'POST', data: form(await image('#995566'), { ...metadata(marker + '-self'), submit: true, declarations,legalVersions }) })).value;
  photos.push(selfUpload.id); await action(admin, selfUpload.id, 'approve', true, {}, 200);
  // A permission revoked after approval is checked again by the publisher.
  const otherUpload = (await req('/me/photos', 201, { actor: other, method: 'POST', data: form(await image('#1144aa'), { ...metadata(marker + '-revoked'), submit: true, declarations,legalVersions }) })).value;
  photos.push(otherUpload.id); await action(admin, otherUpload.id, 'approve', true);
  await db.query("delete from user_roles where user_id=$1 and role='super_admin'", [admin.id]);
  await processGalleryPublications();
  const revoked = (await req('/me/photos/' + otherUpload.id, 200, { actor: other })).value;
  check(revoked.photo.status === 'pending_review' && revoked.photo.lastError === 'conflict', 'Stale approver authority fails closed');
  await req('/gallery/photos/' + metadata(marker + '-revoked').title, 404);
  await db.query("insert into user_roles(user_id,role) values($1,'super_admin')", [admin.id]);
  const controls = {kind:'gallery_category', name:marker, slug:marker, active:true};
  const created = (await req('/admin/taxonomy', 201, { actor:admin, method:'POST', data:controls })).value.item;
  testCategories.push(created.id);
  const firstPhoto = await person('photographer'), intakeActor = await person('photographer');
  const kept = {...metadata(marker+'-kept'),categoryId:created.id};
  const keptBytes = await image('#26725d'), keptRequest = randomUUID();
  const pending = (await req('/me/photos',201,{actor:firstPhoto,method:'POST',data:form(keptBytes,{...kept,submit:true,declarations,legalVersions},keptRequest)})).value;
  photos.push(pending.id);
  const controlsURL = '/admin/taxonomy/'+created.id;
  let version = created.version;
  const flags = (visible:boolean, uploads:boolean) => ({...controls,showGalleryFilter:visible,acceptGalleryUploads:uploads,version});
  const previousUploadActor=await person('photographer');
  const assignedMetadata=metadata(marker+'-already-assigned');
  const distant=(await req('/me/photos',201,{actor:previousUploadActor,method:'POST',
    data:form(await image('#438291'),assignedMetadata)})).value;
  photos.push(distant.id);
  const closed = (await req(controlsURL,200,{actor:admin,method:'PATCH',data:flags(false,false)})).value.item;
  await req(controlsURL,409,{actor:admin,method:'PATCH',data:flags(true,true)});
  version = closed.version;
  const deniedMove=await req('/me/photos/'+distant.id,400,{actor:previousUploadActor,method:'PATCH',
    data:{...assignedMetadata,categoryId:created.id,version:distant.version}});
  check(deniedMove.value.error.field==='categoryId','Contributor cannot assign an existing draft to a category closed to intake');
  await req('/admin/gallery/queue-actions',400,{actor:admin,method:'POST',data:{action:'move_category',
    selection:[{id:distant.id,version:distant.version}],categoryId:created.id}});
  await req(controlsURL,403,{actor:reader,method:'PATCH',data:flags(true,true)});
  await req('/admin/taxonomy',400,{actor:admin,method:'POST',data:{...flags(true,true),kind:'report_category'}});
  await action(admin,pending.id,'approve',true);
  await processGalleryPublications();
  const keptSlug = (await req('/me/photos/'+pending.id,200,{actor:firstPhoto})).value.photo.slug;
  const allBefore = (await req('/gallery/photos',200)).value.total;
  const states = [[true,true],[true,false],[false,true],[false,false]] as const;
  for (const [index,[show,accept]] of states.entries()) {
    const saved = (await req(controlsURL,200,{actor:admin,method:'PATCH',data:flags(show,accept)})).value.item;
    version = saved.version;
    check(saved.showGalleryFilter === show && saved.acceptGalleryUploads === accept && saved.active, 'Two switches persist independently');
    const publicCategories = (await req('/gallery/categories',200)).value.items;
    check(publicCategories.some((row:any)=>row.id===created.id)===show,'Gallery filter reflects only the filter switch');
    const queue = (await req('/me/photos',200,{actor:intakeActor})).value;
    check(queue.uploadCategories.some((row:any)=>row.id===created.id)===accept && queue.categories.some((row:any)=>row.id===created.id),
      'Upload eligibility and existing category labels are independent');
    const details={...metadata(marker+'-choice-'+index),categoryId:created.id};
    const attempt=await req('/me/photos',accept?201:400,{actor:intakeActor,method:'POST',data:form(await image(['#51352d','#653f32','#855333','#c75441'][index]),details)});
    if(accept) photos.push(attempt.value.id); else check(attempt.value.error.field==='categoryId','Closed intake returns a category validation error');
    const all=(await req('/gallery/photos',200)).value, detail=(await req('/gallery/photos/'+keptSlug,200)).value.photo;
    check(all.items.some((row:any)=>row.slug===keptSlug) && all.allPhotoCount===allBefore && all.total===allBefore,
      'All photos retains the published photograph and its count, including a hidden filter');
    await req(new URL(detail.images.display).pathname.replace('/api/v1',''),200);
    await req('/gallery/photos/'+keptSlug+'/download',200);
  }
  const replayKept=await req('/me/photos',201,{actor:firstPhoto,method:'POST',data:form(keptBytes,{...kept,submit:true,declarations,legalVersions},keptRequest)});
  check(replayKept.value.replayed && replayKept.value.id===pending.id,'An upload completed before intake closed replays idempotently');
  const mixed=(await req(controlsURL,200,{actor:admin,method:'PATCH',data:flags(false,true)})).value.item;
  const inactive=(await req(controlsURL,200,{actor:admin,method:'PATCH',data:{...controls,active:false,version:mixed.version}})).value.item;
  check(!inactive.active && !inactive.showGalleryFilter && inactive.acceptGalleryUploads,'Inactive category preserves saved preferences for later reactivation');
  await req('/gallery/photos/'+keptSlug,410);
  const metadataOnly=(await req(controlsURL,200,{actor:admin,method:'PATCH',data:{...controls,description:'Updated while inactive.',active:false,version:inactive.version}})).value.item;
  check(!metadataOnly.active && !metadataOnly.showGalleryFilter && metadataOnly.acceptGalleryUploads,'Renaming metadata never enables a disabled category or rewrites its choices');
  check(!(await req('/me/photos',200,{actor:firstPhoto})).value.uploadCategories.some((row:any)=>row.id===created.id),'Inactive lifecycle blocks even an enabled intake preference');
  await req('/me/photos',400,{actor:firstPhoto,method:'POST',data:form(await image('#80683c'),{...kept,title:marker+'-inactive'})});
  const reenabled=(await req(controlsURL,200,{actor:admin,method:'PATCH',data:{...controls,active:true,version:metadataOnly.version}})).value.item;
  check(reenabled.active && !reenabled.showGalleryFilter && reenabled.acceptGalleryUploads,'Reactivation restores the prior mixed policy');
  await req('/gallery/photos/'+keptSlug,200);
  const disabledFlags={...controls,slug:marker+'-hidden',name:marker+' hidden',active:false};
  const previousHidden=(await req('/admin/taxonomy',201,{actor:admin,method:'POST',data:disabledFlags})).value.item;
  testCategories.push(previousHidden.id);
  check(!previousHidden.active && previousHidden.showGalleryFilter && previousHidden.acceptGalleryUploads,
    'An inactive legacy category with no override retains the original saved defaults');
  check(!(await req('/gallery/categories',200)).value.items.some((row:any)=>row.id===previousHidden.id),'An inactive legacy category with no override stays off the public filter');
  check(!(await req('/me/photos',200,{actor:firstPhoto})).value.uploadCategories.some((row:any)=>row.id===previousHidden.id),'An inactive legacy category with no override stays closed to uploads');
  await cleanGalleryFiles();
  assert.deepEqual((await db.query("select count(*)::int n,md5(string_agg(row_to_json(p)::text,'' order by id)) digest from posts p where source='archive'")).rows[0], original);
  assert.deepEqual((await db.query("select md5(coalesce(string_agg(row_to_json(c)::text,'' order by id),'')) digest from id_cards c")).rows[0], cards); checks += 2;
  const receipt = { environment: 'separate-loopback-QA', observedAt: new Date().toISOString(), passed: true, checks,
    authority: 'Actual HTTP endpoints, real ClamAV scans, real image variants and durable publication service',
    verified: ['independent Gallery filter and intake in all four combinations, with existing public images/downloads and totals preserved',
      'inactive lifecycle, retained preferences, reactivation, upload replay, stale taxonomy updates and staff permission boundaries',
      'private original and cross-owner/anonymous denials', 'declarations, version checks and review separation',
      'monthly quota race and idempotent upload', 'framed JPEG/WebP plus six thumbnails, GPS removal',
      'published-only filtering, active Live/inactive queue filters and matching counts, homepage and media withdrawal', 'consent-aware deduplicated counters',
      'soft deletion/restoration without silent publication', 'fresh-auth requirement on permanent removal',
      'current approving permission recheck', 'archive and existing card fingerprints unchanged'],
    limits: ['Source/native gallery screens, full password/TOTP hard-delete success, optimized builds, worker startup/health, CI and staging remain pending'],
    productionChanged: false, stagingChanged: false };
  const report = url.pathname === '/psf_gallery_controls_qa' ? 'GALLERY-CATEGORY-CONTROLS-QA.json' : 'GALLERY-API-VERIFICATION.json';
  await fs.writeFile(new URL('../docs/platform-november-2026/'+report, import.meta.url), JSON.stringify(receipt, null, 2) + '\n');
  console.log(JSON.stringify(receipt));
} finally {
  const ownedFiles = (await db.query('select storage_key from gallery_files where photo_id=any($1::uuid[])', [photos])).rows;
  await db.query('delete from gallery_photos where owner_id=any($1::uuid[])', [people]);
  await db.query("delete from platform_settings where key=any($1::text[])",[testCategories.map(id=>'gallery_category_editorial:'+id)]);
  await db.query('delete from taxonomy_aliases where category_id=any($1::uuid[])',[testCategories]);
  await db.query('delete from taxonomy_categories where id=any($1::uuid[])',[testCategories]);
  await db.query('delete from gallery_monthly_quota where user_id=any($1::uuid[])', [people]);
  for (const row of ownedFiles) { const file = path.resolve(process.env.MEDIA_DIR!, row.storage_key);
    assert.ok(file.startsWith(path.resolve(process.env.MEDIA_DIR!) + '/gallery/')); await fs.unlink(file).catch(() => {}); }
  await db.query('delete from users where id=any($1::uuid[])', [people]);
  await db.query('delete from email_outbox where "to" like $1', [marker + '%']);
  if (previous) await db.query('update platform_settings set value=$1,version=$2,updated_by=$3,updated_at=$4,locked=$5 where key=$6',
    [previous.value, previous.version, previous.updated_by, previous.updated_at, previous.locked, 'gallery']);
  else await db.query("delete from platform_settings where key='gallery'");
  await db.end(); await pool.end();
}
