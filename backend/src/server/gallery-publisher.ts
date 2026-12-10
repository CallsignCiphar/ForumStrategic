import fs from 'node:fs/promises';
import { and, eq, isNull, lte, sql } from 'drizzle-orm';
import { db, schema } from '@/db/client';
import { accessFor } from './access';
import { accountIsAvailable } from './account-state';
import { appendAudit } from './audit';
import { HttpError, conflict } from './http';
import { notify, notifyStaff } from './notifications';
import type { Role } from './permissions';
import { galleryVariants } from './gallery-frame';
import { galleryDiskPath, galleryHash, readGalleryBytes, removeUncommittedGalleryFiles, writeGalleryBytes } from './gallery-storage';
import { galleryCategory, invalidateGallery, validateGalleryReady } from './gallery-domain';

/** One image at a time. Public metadata commits only after every output exists. */
export async function processGalleryPublications() {
  let published = 0, failed = 0;
  for (let item = 0; item < 2; item++) {
    let failedPhoto: {id: string; version: number} | undefined;
    const written: string[] = [];
    try {
      const result = await db.transaction(async tx => {
        // Browser writes and this worker acquire permission and row locks in the same order.
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
        const [photo] = await tx.select().from(schema.galleryPhotos).where(and(
          eq(schema.galleryPhotos.status, 'approved'), eq(schema.galleryPhotos.active, true),
          isNull(schema.galleryPhotos.deletedAt), lte(schema.galleryPhotos.nextPublishAt, new Date()),
        )).orderBy(schema.galleryPhotos.nextPublishAt).limit(1).for('update', { skipLocked: true });
        if (!photo) return false;
        failedPhoto = {id: photo.id, version: photo.version};
        const desk = !!photo.deskCredit;
        // Owner decision of 10 December 2026: staff holding gallery.publish may approve their own photograph, and any desk publisher may correct a desk credit. The approver's permission is checked below.
        if (photo.approvedVersion !== photo.version || !photo.decidedBy)
          throw conflict('The approval is no longer current.');
        const [approver] = await tx.select().from(schema.users).where(eq(schema.users.id, photo.decidedBy));
        const roles = await tx.select().from(schema.userRoles).where(eq(schema.userRoles.userId, photo.decidedBy));
        const access = approver ? await accessFor(approver.id, ['reader', ...roles.map(row => row.role)] as Role[], tx) : null;
        if (!approver || !accountIsAvailable(approver) || !approver.mfaEnabled || approver.mfaResetRequired ||
          approver.mfaRecoveryReceiptHash || !access?.permissions.has(desk ? 'gallery.write_direct' : 'gallery.decide') ||
          (!desk && !access.permissions.has('gallery.publish'))) throw conflict('The approving editor must review this photograph again.');
        const [owner] = await tx.select().from(schema.users).where(eq(schema.users.id, photo.ownerId));
        if (!owner || !accountIsAvailable(owner)) throw conflict('The photographer is not currently active.');
        validateGalleryReady(photo); await galleryCategory(photo.categoryId, tx);
        const [original] = await tx.select().from(schema.galleryFiles).where(and(
          eq(schema.galleryFiles.photoId, photo.id), eq(schema.galleryFiles.variant, 'original')));
        if (!original || original.sha256 !== photo.sha256) throw conflict('The approved original has changed.');
        const [profile] = await tx.select().from(schema.profiles).where(eq(schema.profiles.userId, photo.ownerId));
        const credit = photo.deskCredit || profile?.displayName || owner.name;
        const outputs = await galleryVariants(await readGalleryBytes(original), credit);
        const previous = await tx.select().from(schema.galleryFiles).where(and(
          eq(schema.galleryFiles.photoId, photo.id), sql`${schema.galleryFiles.variant}<>'original'`));
        await tx.delete(schema.galleryFiles).where(and(eq(schema.galleryFiles.photoId, photo.id),
          sql`${schema.galleryFiles.variant}<>'original'`));
        for (const output of outputs) {
          const hash = galleryHash(output.bytes), ext = output.format === 'jpeg' ? 'jpg' : output.format;
          const key = `gallery/published/${photo.id}/${hash}-${output.variant}.${ext}`;
          await writeGalleryBytes(key, output.bytes); written.push(key);
          await tx.insert(schema.galleryFiles).values({ photoId: photo.id, variant: output.variant,
            format: output.format, storageKey: key, isPublic: true, width: output.width,
            height: output.height, bytes: output.bytes.length, sha256: hash });
        }
        for (const file of previous) if (!written.includes(file.storageKey))
          await tx.insert(schema.galleryFileGarbage).values({ storageKey: file.storageKey }).onConflictDoNothing();
        const now = new Date();
        await tx.update(schema.galleryPhotos).set({ status: 'published', active: true,
          publishedAt: photo.publishedAt || now, creditName: credit, updatedAt: now,
          publishAttempts: photo.publishAttempts + 1, lastError: null,
          deactivatedAt: null, deactivatedBy: null }).where(eq(schema.galleryPhotos.id, photo.id));
        await tx.insert(schema.galleryReviews).values({ photoId: photo.id, action: 'published',
          version: photo.version, changes: { variants: outputs.length } });
        await appendAudit(null, { action: 'gallery.photo_published', targetType: 'gallery_photo',
          targetId: photo.id, targetLabel: photo.title, after: { reference: photo.reference,
            approvedVersion: photo.version, variants: outputs.length } }, tx);
        await notify(tx, { userId: photo.ownerId, kind: 'gallery_photo_published', category: 'submissions',
          title: 'Your photograph has been published', body: photo.title+(photo.lastNote?'\n\n'+photo.lastNote:''),
          href: '/portal/contributions/' + photo.id, permission: 'gallery.submit',
          dedupeKey: `gallery-published:${photo.id}:${photo.version}` });
        return true;
      });
      if (!result) break;
      published++;
    } catch (error) {
      await removeUncommittedGalleryFiles(written);
      if (!failedPhoto) throw error;
      const failedEntry = failedPhoto;
      const code = error instanceof HttpError ? error.code : 'image_processing_failed';
      await db.transaction(async tx => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
        const [photo] = await tx.select().from(schema.galleryPhotos)
          .where(eq(schema.galleryPhotos.id, failedEntry.id)).for('update');
        if (!photo || photo.status !== 'approved' || photo.deletedAt || photo.version !== failedEntry.version) return;
        const attempts = photo.publishAttempts + 1;
        const final = attempts >= 3 || error instanceof HttpError && error.status < 500;
        const failureCode = ['conflict', 'bad_request', 'gallery_security_check', 'scanner_unavailable',
          'gallery_file_unavailable'].includes(code) ? code : 'image_processing_failed';
        await tx.update(schema.galleryPhotos).set({ publishAttempts: attempts,
          nextPublishAt: new Date(Date.now() + Math.min(3600, 60 * 2 ** attempts) * 1000),
          lastError: failureCode, ...final ? { status: 'pending_review', approvedVersion: null,
            version: photo.version + 1 } : {}, updatedAt: new Date() }).where(eq(schema.galleryPhotos.id, photo.id));
        await appendAudit(null, { action: 'gallery.publish_failed', targetType: 'gallery_photo',
          targetId: photo.id, targetLabel: photo.title, after: { attempts, code: failureCode, needsReview: final } }, tx);
        if (final) await notifyStaff(tx, 'gallery.decide', { kind: 'gallery_publication_failed',
          category: 'editorial', title: 'Photograph publication needs attention', body: photo.title,
          href: '/admin/gallery/' + photo.id, dedupeKey: `gallery-publish-failed:${photo.id}:${photo.version}` });
      });
      failed++;
    }
  }
  if (published || failed) await invalidateGallery();
  return { published, failed };
}

/** Retryable deletion: a retained gallery file reference always wins over a garbage entry. */
export async function cleanGalleryFiles() {
  let removed = 0;
  const entries = await db.select().from(schema.galleryFileGarbage)
    .orderBy(schema.galleryFileGarbage.createdAt).limit(100);
  for (const entry of entries) {
    await db.transaction(async tx => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
      const [reference] = await tx.select({ id: schema.galleryFiles.id }).from(schema.galleryFiles)
        .where(eq(schema.galleryFiles.storageKey, entry.storageKey));
      if (!reference) {
        try { await fs.unlink(galleryDiskPath(entry.storageKey)); }
        catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
            await tx.update(schema.galleryFileGarbage).set({ attempts: entry.attempts + 1 })
              .where(eq(schema.galleryFileGarbage.storageKey, entry.storageKey));
            return;
          }
        }
        removed++;
      }
      await tx.delete(schema.galleryFileGarbage).where(eq(schema.galleryFileGarbage.storageKey, entry.storageKey));
    });
  }
  await db.delete(schema.galleryCounterDedupe).where(sql`${schema.galleryCounterDedupe.createdAt}<now()-interval '72 hours'`);
  await db.update(schema.galleryPhotos).set({ submissionContext: null }).where(and(
    sql`${schema.galleryPhotos.submittedAt}<now()-interval '90 days'`, sql`${schema.galleryPhotos.submissionContext} is not null`));
  return { removed };
}
