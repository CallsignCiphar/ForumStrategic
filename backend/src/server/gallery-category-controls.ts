import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { db, schema } from '@/db/client';
import type { AccountTransaction } from './account-security';

const categories = schema.taxonomyCategories;
const settings = schema.platformSettings;
const prefix = 'gallery_category_editorial:';
type Reader = Pick<typeof db, 'select'>;
type Controls = { showGalleryFilter: boolean; acceptGalleryUploads: boolean };

export const joinGalleryControls = and(
  eq(categories.kind, 'gallery_category'),
  eq(settings.key, sql`${prefix} || ${categories.id}::text`),
);

// Admin retains the stored choices across deactivation. Public/intake callers also require
// currentGalleryCategory, so an inactive, merged or deleted category stays unavailable.
const storedFlag = (key: keyof Controls) =>
  sql<boolean>`coalesce((${settings.value} -> ${key}::text) = 'true'::jsonb, true)`;
export const galleryControlProjection = {
  showGalleryFilter: storedFlag('showGalleryFilter'),
  acceptGalleryUploads: storedFlag('acceptGalleryUploads'),
};

export const currentGalleryCategory = and(eq(categories.kind, 'gallery_category'), eq(categories.active, true),
  isNull(categories.deletedAt), isNull(categories.mergedIntoId));

export async function galleryCategoryChoices(reader: Reader) {
  const rows = await reader.select({ id: categories.id, name: categories.name, slug: categories.slug,
    acceptGalleryUploads: galleryControlProjection.acceptGalleryUploads }).from(categories)
    .leftJoin(settings, joinGalleryControls).where(currentGalleryCategory)
    .orderBy(asc(categories.sortOrder), asc(categories.name));
  return {
    categories: rows.map(({ acceptGalleryUploads: _, ...category }) => category),
    uploadCategories: rows.filter(row => row.acceptGalleryUploads).map(({ acceptGalleryUploads: _, ...category }) => category),
  };
}

// The caller already holds the taxonomy version and role-management transaction locks.
export async function saveGalleryCategoryControls(tx: AccountTransaction, categoryId: string,
  version: number, actorId: string, changes: Partial<Controls>) {
  const key = prefix + categoryId;
  const [previous] = await tx.select({ showGalleryFilter: storedFlag('showGalleryFilter'),
    acceptGalleryUploads: storedFlag('acceptGalleryUploads') }).from(settings).where(eq(settings.key, key));
  const value = { showGalleryFilter: changes.showGalleryFilter ?? previous?.showGalleryFilter ?? true,
    acceptGalleryUploads: changes.acceptGalleryUploads ?? previous?.acceptGalleryUploads ?? true };
  await tx.insert(settings).values({ key, value, version, updatedBy: actorId }).onConflictDoUpdate({
    target: settings.key, set: { value, version, updatedBy: actorId, updatedAt: new Date() },
  });
  return value;
}
