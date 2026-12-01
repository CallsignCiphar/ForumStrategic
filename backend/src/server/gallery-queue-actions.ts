import {and, desc, eq, inArray} from 'drizzle-orm';
import {z} from 'zod';
import {db, schema} from '@/db/client';
import {audit} from './audit';
import {galleryCategory, galleryHistory, galleryVersion, invalidateGallery, lockGalleryPhoto} from './gallery-domain';
import {bad, conflict, forbidden} from './http';
import type {AuthUser} from './session';

const selection = z.array(z.object({id: z.uuid(), version: z.number().int().positive()}).strict()).min(1).max(24);
export const GalleryQueueAction = z.discriminatedUnion('action', [
  z.object({action: z.literal('assign'), selection}).strict(),
  z.object({action: z.literal('move_category'), selection, categoryId: z.uuid()}).strict(),
  z.object({action: z.literal('deactivate'), selection}).strict(),
  z.object({action: z.literal('delete'), selection, note: z.string().trim().min(10, 'Enter a reason of at least 10 characters.').max(2000)}).strict(),
]);
type QueueAction = z.infer<typeof GalleryQueueAction>;

export async function applyGalleryQueueAction(req: Request, actor: AuthUser, input: QueueAction) {
  if (new Set(input.selection.map(row => row.id)).size !== input.selection.length) throw bad('Select each photograph only once.');
  const permission = input.action === 'assign' ? 'gallery.decide' : input.action === 'delete' ? 'gallery.delete' : input.action === 'deactivate' ? 'gallery.deactivate' : 'gallery.edit_any';
  const count = await db.transaction(async tx => {
    const now = new Date();
    let count = 0;
    for (const row of [...input.selection].sort((a, b) => a.id.localeCompare(b.id))) {
      const {current, photo} = await lockGalleryPhoto(tx, actor, row.id, {admin: true, permission, includeDeleted: true});
      galleryVersion(photo, row.version);
      if (photo.deletedAt || photo.status === 'removed_ban') throw conflict('This selection includes a photograph that is no longer available for this action.');
      const changes: Partial<typeof schema.galleryPhotos.$inferInsert> = {version: photo.version + 1, updatedAt: now};
      if (input.action === 'assign') {
        if (!['pending_review', 'pending_reactivation'].includes(photo.status)) throw conflict('Only photographs awaiting a decision can be assigned.');
        if (photo.ownerId === current.id) throw forbidden('Another editor must review your photograph.');
        const [assignment] = await tx.select({actorId: schema.galleryReviews.actorId, action: schema.galleryReviews.action}).from(schema.galleryReviews)
          .where(and(eq(schema.galleryReviews.photoId, row.id), inArray(schema.galleryReviews.action, ['assign', 'submit', 'reopen', 'restore', 'reactivate'])))
          .orderBy(desc(schema.galleryReviews.version)).limit(1);
        if (assignment?.action === 'assign' && assignment.actorId === current.id) continue;
      } else if (input.action === 'move_category') {
        if (photo.status === 'approved') throw conflict('Wait for publication to finish before changing the category.');
        if (photo.categoryId === input.categoryId) continue;
        await galleryCategory(input.categoryId, tx, true);
        changes.categoryId = input.categoryId;
      } else if (input.action === 'deactivate') {
        if (photo.status !== 'published' || !photo.active) throw conflict('Only active published photographs can be deactivated.');
        Object.assign(changes, {active: false, featuredHome: false, deactivatedAt: now, deactivatedBy: current.id});
      } else {
        Object.assign(changes, {active: false, featuredHome: false, deletedAt: now, deletedBy: current.id, approvedVersion: null});
      }
      const note = input.action === 'delete' ? input.note : '';
      await tx.update(schema.galleryPhotos).set(changes).where(eq(schema.galleryPhotos.id, row.id));
      await galleryHistory(tx, photo, current, input.action, note, input.action === 'move_category' ? {categoryId: input.categoryId} : {});
      await audit(req, current, 'gallery.photo_'+input.action, {type: 'gallery_photo', id: row.id},
        {version: photo.version, categoryId: photo.categoryId, active: photo.active},
        {reference: photo.reference, version: changes.version, categoryId: changes.categoryId ?? photo.categoryId, active: changes.active ?? photo.active, note}, tx);
      count++;
    }
    return count;
  });
  if (count > 0) await invalidateGallery();
  return {count};
}
