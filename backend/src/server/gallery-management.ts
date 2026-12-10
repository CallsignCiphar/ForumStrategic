import { and, desc, eq, ilike, isNull, or, sql, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema } from '@/db/client';
import {isSuperAdmin} from './publication-authors';
import { audit } from './audit';
import { bad, conflict, forbidden } from './http';
import { notify, notifyStaff } from './notifications';
import { lockRoleManagement } from './role-management';
import { securityContext } from './security-context';
import { checkLegalAcceptance, LegalVersions } from './legal-versions';
import { consumeReauthentication } from './reauthentication';
import type { AuthUser } from './session';
import { galleryCategoryChoices } from './gallery-category-controls';
import { readConfig } from './platform-config';
import { deskCredit } from './gallery-upload';
import {
  GalleryDeclarations, GalleryMetadata, GalleryQueueQuery, galleryCategory,
  galleryQuota, galleryVersion, galleryVisible, invalidateGallery, lockGalleryPhoto,
  validateGalleryReady, type GalleryPhoto,
} from './gallery-domain';

type Reader = Pick<typeof db, 'select'>;
const g = schema.galleryPhotos;
const Version = z.number().int().positive();
export const GalleryEdit = GalleryMetadata.extend({ version: Version }).strict();
export const GalleryAction = z.object({
  action: z.enum(['submit', 'withdraw', 'reopen', 'approve', 'request_changes', 'reject',
    'unpublish', 'deactivate', 'reactivate', 'delete', 'restore', 'hard_delete', 'feature', 'downloads', 'edit_credit']),
  version: Version,
  note: z.string().trim().max(2000).default(''),
  declarations: GalleryDeclarations.optional(),
  legalVersions: LegalVersions.optional(),
  confirmation: z.literal('DELETE').optional(),
  featured: z.boolean().optional(),
  allowDownload: z.boolean().optional(),
  credit: z.string().max(200).optional(),
  reasonCode:z.enum(['not_own_work','sensitive_content','quality','duplicate','out_of_scope','other']).optional(),
}).strict().superRefine((data,context)=>{if(data.action==='submit'&&!data.legalVersions)context.addIssue({code:'custom',path:['legalVersions'],message:'Review and accept the current Contributor Agreement before submitting.'});});
type Action = z.infer<typeof GalleryAction>;

/** Private projection: original storage keys and request security context never reach a contributor. */
export async function galleryDetail(photo: GalleryPhoto, admin: boolean, reader: Reader = db) {
  const [history, files, choices] = await Promise.all([
    reader.select({ id: schema.galleryReviews.id, action: schema.galleryReviews.action,
      note: schema.galleryReviews.note, reasonCode: schema.galleryReviews.reasonCode,
      version: schema.galleryReviews.version, createdAt: schema.galleryReviews.createdAt })
      .from(schema.galleryReviews).where(eq(schema.galleryReviews.photoId, photo.id))
      .orderBy(desc(schema.galleryReviews.createdAt), desc(schema.galleryReviews.id)).limit(100),
    reader.select({ variant: schema.galleryFiles.variant, format: schema.galleryFiles.format,
      width: schema.galleryFiles.width, height: schema.galleryFiles.height, bytes: schema.galleryFiles.bytes })
      .from(schema.galleryFiles).where(eq(schema.galleryFiles.photoId, photo.id)),
    galleryCategoryChoices(reader),
  ]);
  const { submissionContext: _context, sha256: _hash, perceptualHash: _perceptualHash,
    publishAttempts: _attempts, nextPublishAt: _next, ...safe } = photo;
  const [owner]=await reader.select({name:schema.users.name,displayName:schema.profiles.displayName,slug:schema.profiles.slug})
    .from(schema.users).leftJoin(schema.profiles,eq(schema.profiles.userId,schema.users.id)).where(eq(schema.users.id,photo.ownerId));
  const nearDuplicates=admin?await reader.select({id:g.id,title:g.title,reference:g.reference,status:g.status,
    distance:sql<number>`bit_count((('x'||${g.perceptualHash})::bit(64)) # (('x'||${photo.perceptualHash})::bit(64)))::int`})
    .from(g).where(and(sql`${g.id}<>${photo.id}::uuid`,isNull(g.deletedAt),sql`${g.status}<>'removed_ban'`,sql`bit_count((('x'||${g.perceptualHash})::bit(64)) # (('x'||${photo.perceptualHash})::bit(64)))<=6`)).limit(10):[];
  return { photo: safe, history, files, ...choices, owner:owner?{name:owner.displayName||owner.name,slug:owner.slug}:null,nearDuplicates,
    originalUrl: `/api/v1${admin ? '/admin/gallery' : '/me/photos'}/${photo.id}/original`,
    quota: await galleryQuota(photo.ownerId, reader) };
}

export async function getGalleryDetail(actor: AuthUser, id: string, admin = false) {
  return db.transaction(async tx => {
    const { photo } = await lockGalleryPhoto(tx, actor, id,
      { admin, permission: admin ? 'gallery.view_all' : 'gallery.submit', includeDeleted: true });
    return galleryDetail(photo, admin, tx);
  });
}

export async function listGallery(actor: AuthUser, params: URLSearchParams, admin = false) {
  const input = GalleryQueueQuery.parse({...Object.fromEntries(params),sort:params.get('sort')||(admin?'oldest':'newest')});
  return db.transaction(async tx => {
    const current = await lockRoleManagement(tx, actor, admin ? 'gallery.view_all' : 'gallery.submit');
    const escaped = input.q.replace(/[\\%_]/g, '\\$&');
    const where = and(admin ? undefined : eq(g.ownerId, current.id),
      isSuperAdmin(current)?undefined:sql`${g.status}<>'removed_ban'`,
      input.status === 'deleted' ? sql`${g.deletedAt} is not null` : isNull(g.deletedAt),
      input.status === 'inactive' ? and(eq(g.status,'published'),eq(g.active,false)) :
        input.status === 'published' ? and(eq(g.status,'published'),eq(g.active,true)) :
        ['all', 'deleted'].includes(input.status) ? undefined : eq(g.status, input.status),
      input.category?eq(g.categoryId,input.category):undefined,
      input.photographer&&admin?eq(g.ownerId,input.photographer):undefined,
      input.q ? or(ilike(g.title, `%${escaped}%`), ilike(g.reference, `%${escaped}%`),admin?ilike(schema.users.name,`%${escaped}%`):undefined) : undefined,
      input.from ? sql`${g.createdAt} >= ${input.from}::date at time zone 'Asia/Karachi'` : undefined,
      input.to ? sql`${g.createdAt} < (${input.to}::date + 1) at time zone 'Asia/Karachi'` : undefined);
    const [{ total }] = await tx.select({ total: sql<number>`count(*)::int` }).from(g).innerJoin(schema.users,eq(schema.users.id,g.ownerId)).where(where);
    const pageCount = Math.max(1, Math.ceil(total / 24)), page = Math.min(input.page, pageCount);
    const items = await tx.select({ id: g.id, reference: g.reference, title: g.title, slug: g.slug,
      status: g.status, active: g.active, version: g.version, views: g.views, downloads: g.downloads,
      createdAt: g.createdAt, publishedAt: g.publishedAt, deletedAt: g.deletedAt,
      lastError: g.lastError, featuredHome: g.featuredHome, categoryId: g.categoryId,
      ownerName: schema.users.name,
      ...(admin ? {ownerId: g.ownerId, width: g.width, height: g.height, originalBytes: g.originalBytes, submittedAt: g.submittedAt, assignedTo: sql<string | null>`(select case when r.action='assign' then u.name end
        from gallery_reviews r left join users u on u.id=r.actor_id
        where r.photo_id=${g.id} and r.action in ('assign','submit','reopen','restore','reactivate')
        order by r.version desc limit 1)`} : {lastNote: g.lastNote}) }).from(g).innerJoin(schema.users, eq(schema.users.id, g.ownerId))
      .where(where).orderBy(input.sort==='oldest'?g.createdAt:desc(g.createdAt),desc(g.id)).limit(24).offset((page - 1) * 24);
    const queueStatus=sql<string>`case when ${g.status}='published' and not ${g.active} then 'inactive' else ${g.status} end`;
    const counts=await tx.select({status:queueStatus,count:sql<number>`count(*)::int`}).from(g).where(and(admin?undefined:eq(g.ownerId,current.id),isSuperAdmin(current)?undefined:sql`${g.status}<>'removed_ban'`,isNull(g.deletedAt))).groupBy(queueStatus);
    const [{views30d}]=await tx.select({views30d:sql<number>`coalesce(sum(${schema.galleryStatsDaily.views}),0)::int`}).from(schema.galleryStatsDaily).innerJoin(g,eq(g.id,schema.galleryStatsDaily.photoId)).where(and(admin?undefined:eq(g.ownerId,current.id),sql`${schema.galleryStatsDaily.day}>=(now() at time zone 'Asia/Karachi')::date-29`));
    // The contributor's own readership totals across photographs still on record.
    const [totals]=admin?[undefined]:await tx.select({views:sql<number>`coalesce(sum(${g.views}),0)::int`,downloads:sql<number>`coalesce(sum(${g.downloads}),0)::int`}).from(g).where(and(eq(g.ownerId,current.id),isNull(g.deletedAt),sql`${g.status}<>'removed_ban'`));
    const photographers=admin?await tx.selectDistinct({id:schema.users.id,name:schema.users.name}).from(g).innerJoin(schema.users,eq(schema.users.id,g.ownerId)).where(isSuperAdmin(current)?undefined:sql`${g.status}<>'removed_ban'`).orderBy(schema.users.name):[];
    // Queue summary for the staff page: how long the oldest photograph has waited, and the monthly allowance in force.
    const [oldest]=admin?await tx.select({at:sql<string|null>`min(coalesce(${g.submittedAt},${g.createdAt}))`}).from(g).where(and(inArray(g.status,['pending_review','pending_reactivation']),isNull(g.deletedAt))):[{at:null}];
    const [prior]=admin?await tx.select({views:sql<number>`coalesce(sum(${schema.galleryStatsDaily.views}),0)::int`}).from(schema.galleryStatsDaily).where(and(sql`${schema.galleryStatsDaily.day}>=(now() at time zone 'Asia/Karachi')::date-59`,sql`${schema.galleryStatsDaily.day}<(now() at time zone 'Asia/Karachi')::date-29`)):[{views:0}];
    const monthlyUploadLimit=admin?(await readConfig('gallery',tx)).value.monthlyUploadLimit:undefined;
    return { ...(admin?{viewsPrevious30d:prior.views,oldestPendingAt:oldest.at?new Date(oldest.at).toISOString():null,monthlyUploadLimit}:{}), items, total, page, pageCount, counts, views30d, ...(totals?{totals}:{}), photographers, quota: admin ? null : await galleryQuota(current.id, tx), ...await galleryCategoryChoices(tx) };
  });
}

export async function editGallery(req: Request, actor: AuthUser, id: string,
  input: z.infer<typeof GalleryEdit>, admin = false) {
  const result = await db.transaction(async tx => {
    const { current, photo } = await lockGalleryPhoto(tx, actor, id,
      { admin, permission: admin ? 'gallery.edit_any' : 'gallery.submit' });
    galleryVersion(photo, input.version);
    const allowed = admin ? ['draft', 'pending_review', 'changes_requested'] : ['draft', 'changes_requested'];
    if (!allowed.includes(photo.status)) throw conflict('This photograph is not open for editing.');
    await galleryCategory(input.categoryId, tx, input.categoryId!==photo.categoryId);
    if (new Set(input.tags.map(tag => tag.toLowerCase())).size !== input.tags.length)
      throw bad('Use each tag only once.', 'tags');
    const { version: _version, ...metadata } = input;
    const [updated] = await tx.update(g).set({ ...metadata, version: photo.version + 1, updatedAt: new Date(),
      approvedVersion: null }).where(eq(g.id, id)).returning();
    await tx.insert(schema.galleryReviews).values({ photoId: id, actorId: current.id,
      action: 'edited', version: updated.version, changes: { fields: Object.keys(metadata) } });
    await audit(req, current, 'gallery.photo_edited', { type: 'gallery_photo', id },
      { version: photo.version }, { title: updated.title, version: updated.version }, tx);
    return galleryDetail(updated, admin, tx);
  });
  await invalidateGallery();
  return result;
}

export async function actOnGallery(req: Request, actor: AuthUser, id: string, input: Action, admin = false) {
  const context = input.action === 'submit' ? await securityContext(req) : null;
  const result = await db.transaction(async tx => {
    const permission = !admin ? 'gallery.submit' : input.action === 'hard_delete' ? 'gallery.hard_delete' :
      ['delete', 'restore'].includes(input.action) ? 'gallery.delete' :
      ['approve', 'request_changes', 'reject'].includes(input.action) ? 'gallery.decide' :
      input.action === 'feature' ? 'featured.manage' : input.action === 'unpublish' ? 'gallery.publish' : input.action === 'edit_credit' ? 'gallery.write_direct' :
      ['deactivate', 'reactivate'].includes(input.action) ? 'gallery.deactivate' : 'gallery.edit_any';
    const { current, photo } = await lockGalleryPhoto(tx, actor, id, { admin, permission, includeDeleted: true });
    galleryVersion(photo, input.version);
    if (photo.deletedAt && !['restore', 'hard_delete'].includes(input.action))
      throw conflict('Restore this photograph before making other changes.');
    if (!admin && ['approve', 'request_changes', 'reject', 'unpublish', 'hard_delete', 'feature', 'downloads', 'edit_credit'].includes(input.action))
      throw forbidden();
    const now = new Date(), changes: Partial<typeof g.$inferInsert> = {
      version: photo.version + 1, updatedAt: now,
    };
    const expect = (states: string[]) => {
      if (!states.includes(photo.status)) throw conflict('This action is not available in the current state.');
    };
    const noteRequired = () => {
      if (input.note.length < 5) throw bad('Explain this decision in at least 5 characters.', 'note');
    };
    switch (input.action) {
      case 'submit': {
        if (admin) throw forbidden('The photographer must confirm their own declarations.');
        expect(['draft', 'changes_requested']); validateGalleryReady(photo);
        await galleryCategory(photo.categoryId, tx); GalleryDeclarations.parse(input.declarations);
        const legal = await checkLegalAcceptance(tx, input.legalVersions, 'agreement');
        changes.status = 'pending_review'; changes.active = true; changes.approvedVersion = null;
        changes.submittedAt = now; changes.submissionContext = context;
        changes.declarations = { ...Object.fromEntries(Object.keys(GalleryDeclarations.shape)
          .map(key => [key, now.toISOString()])), agreementVersion: legal.agreement };
        changes.lastError = null;
        break;
      }
      case 'withdraw':
        expect(['pending_review', 'changes_requested']);
        changes.status = 'withdrawn'; changes.active = false; changes.approvedVersion = null; break;
      case 'reopen':
        expect(['rejected', 'withdrawn', 'unpublished']);
        changes.status = 'draft'; changes.active = false; changes.approvedVersion = null; break;
      case 'approve': {
        expect(['pending_review', 'pending_reactivation']); validateGalleryReady(photo);
        if (!current.permissions.has('gallery.publish')) throw forbidden('Publishing permission is also required.');
        await galleryCategory(photo.categoryId, tx);
        if (!GalleryDeclarations.safeParse(Object.fromEntries(Object.keys(GalleryDeclarations.shape)
          .map(key => [key, !!photo.declarations[key]]))).success || !photo.declarations.agreementVersion)
          throw conflict('The photographer must complete the declarations first.');
        changes.status = 'approved'; changes.decidedAt = now; changes.decidedBy = current.id;
        changes.approvedVersion = photo.version + 1; changes.publishAttempts = 0;
        changes.nextPublishAt = now; changes.lastError = null; changes.active = true; changes.lastNote=input.note;
        break;
      }
      case 'request_changes':
      case 'reject':
        expect(['pending_review', 'pending_reactivation']); noteRequired();
        if(input.action==='reject'&&!input.reasonCode)throw bad('Choose a reason for rejection.','reasonCode');
        changes.status = input.action === 'reject' ? 'rejected' : 'changes_requested';
        changes.decidedAt = now; changes.decidedBy = current.id;
        changes.lastNote = input.note; changes.approvedVersion = null; break;
      case 'unpublish':
        expect(['published', 'approved']); noteRequired(); changes.status = 'unpublished';
        changes.active = false; changes.featuredHome = false; changes.approvedVersion = null; changes.lastNote=input.note; break;
      case 'deactivate':
        expect(['published']);
        if (!photo.active) throw conflict('This photograph is already inactive.');
        changes.active = false; changes.featuredHome = false;
        changes.deactivatedAt = now; changes.deactivatedBy = current.id; break;
      case 'reactivate':
        if (photo.active) throw conflict('This photograph is already active.');
        expect(['published']);
        if (admin && current.permissions.has('gallery.publish')) {
          changes.active = true; changes.deactivatedAt = null; changes.deactivatedBy = null;
        } else {
          changes.status = 'pending_reactivation'; changes.active = false;
        }
        break;
      case 'delete':
        if (admin) noteRequired();
        if (photo.deletedAt) throw conflict('This photograph is already in deleted items.');
        changes.deletedAt = now; changes.deletedBy = current.id; changes.active = false;
        changes.featuredHome = false; changes.approvedVersion = null; break;
      case 'restore':
        if (!photo.deletedAt) throw conflict('This photograph is not deleted.');
        changes.deletedAt = null; changes.deletedBy = null; changes.active = false;
        // Publication requires a separate action. A cancelled reactivation can be requested again.
        if (photo.status === 'pending_reactivation') changes.status = 'published';
        if (photo.status === 'approved') changes.status = 'pending_review';
        break;
      case 'hard_delete': {
        if (!photo.deletedAt) throw conflict('Move the photograph to deleted items first.');
        if (current.rank < 4 || input.confirmation !== 'DELETE')
          throw bad('Type DELETE to permanently remove this photograph.', 'confirmation');
        await consumeReauthentication(tx, req, current, 'bulk-hard-delete:gallery');
        const files = await tx.select().from(schema.galleryFiles).where(eq(schema.galleryFiles.photoId, id));
        for (const file of files) await tx.insert(schema.galleryFileGarbage)
          .values({ storageKey: file.storageKey }).onConflictDoNothing();
        await audit(req, current, 'gallery.photo_hard_deleted', { type: 'gallery_photo', id },
          { title: photo.title, reference: photo.reference, version: photo.version,
            ownerId: photo.ownerId, files: files.length }, { deleted: true }, tx);
        await tx.delete(g).where(eq(g.id, id));
        return { deleted: true };
      }
      case 'edit_credit': {
        // Owner decision of 10 December 2026: staff holding gallery.write_direct may correct a PSF desk photo's credit after publishing.
        // The credit is part of the framed image, so the photograph is re-framed and published again by the worker.
        expect(['published']);
        if (!current.permissions.has('gallery.write_direct')) throw forbidden('Desk publishing permission is required to change a PSF desk credit.');
        if (!photo.deskCredit) throw bad('Only a PSF desk photograph has a desk credit. A photographer credit comes from their profile.');
        const next = deskCredit(input.credit);
        if (next === photo.deskCredit) throw bad('Enter a different credit.', 'credit');
        changes.deskCredit = next; changes.status = 'approved'; changes.decidedAt = now; changes.decidedBy = current.id;
        changes.approvedVersion = photo.version + 1; changes.publishAttempts = 0; changes.nextPublishAt = now; changes.lastError = null;
        changes.lastNote = 'Credit changed from ' + photo.deskCredit + ' to ' + next + '.';
        break;
      }
      case 'downloads':
        expect(['draft','pending_review','changes_requested','published','unpublished']);
        if(!current.permissions.has('gallery.publish'))throw forbidden();
        if(typeof input.allowDownload!=='boolean')throw bad('Choose the download setting.','allowDownload');
        changes.allowDownload=input.allowDownload;break;
      case 'feature':
        expect(['published']);
        if (!photo.active || typeof input.featured !== 'boolean') throw bad('Choose a published, active photograph.');
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-gallery-featured'))`);
        if(input.featured){
          const [eligible]=await tx.select({id:g.id}).from(g).where(and(eq(g.id,photo.id),galleryVisible()));if(!eligible)throw bad('Choose a currently available published photograph.');
          const displaced=await tx.update(g).set({featuredHome:false,version:sql`${g.version}+1`,updatedAt:now}).where(and(eq(g.featuredHome,true),sql`${g.id}<>${photo.id}::uuid`)).returning({id:g.id,version:g.version,title:g.title});
          for(const previous of displaced){await tx.insert(schema.galleryReviews).values({photoId:previous.id,actorId:current.id,action:'feature',note:'Replaced by another featured photograph.',version:previous.version});await audit(req,current,'gallery.photo_feature',{type:'gallery_photo',id:previous.id},{featuredHome:true},{featuredHome:false,version:previous.version,replacedBy:photo.id},tx);}
        }
        changes.featuredHome = input.featured; break;
    }
    const [updated] = await tx.update(g).set(changes).where(eq(g.id, id)).returning();
    await tx.insert(schema.galleryReviews).values({ photoId: id, actorId: current.id,
      action: input.action, note: input.note, reasonCode:input.reasonCode, version: updated.version });
    await audit(req, current, `gallery.photo_${input.action}`, { type: 'gallery_photo', id },
      { status: photo.status, active: photo.active, version: photo.version },
      { title: photo.title, reference: photo.reference, status: updated.status, active: updated.active,
        version: updated.version, note: input.note }, tx);
    if (input.action === 'submit')
      await notify(tx, { userId: photo.ownerId, kind: 'gallery_submission_received', category: 'submissions', email:false,
        title: 'Photograph submitted for review', body: `${updated.reference} · ${updated.title}`,
        href: '/portal/contributions/' + id, permission: 'gallery.submit',
        dedupeKey: `gallery-receipt:${id}:${updated.version}` });
    if (input.action === 'submit' || input.action === 'reactivate' && !updated.active)
      await notifyStaff(tx, 'gallery.decide', { kind: 'gallery_photo_submitted', category: 'editorial',
        title: 'A photograph is ready for review', body: photo.title, href: '/admin/gallery/' + id,
        dedupeKey: `gallery-review:${id}:${updated.version}` });
    if (['request_changes', 'reject', 'unpublish'].includes(input.action))
      await notify(tx, { userId: photo.ownerId, kind: 'gallery_decision', category: 'submissions',
        title: input.action === 'request_changes' ? 'Changes requested to your photograph' :
          input.action === 'reject' ? 'Photograph not accepted' : 'Photograph unpublished',
        body: `${photo.title}\n\n${input.note}`, href: '/portal/contributions/' + id,
        permission: 'gallery.submit', dedupeKey: `gallery-decision:${id}:${updated.version}` });
    return galleryDetail(updated, admin, tx);
  });
  await invalidateGallery();
  return result;
}
