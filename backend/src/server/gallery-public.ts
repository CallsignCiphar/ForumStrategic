import { and, desc, eq, ilike, inArray, isNull, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema } from '@/db/client';
import { HttpError, forbidden, notFound, clientIp } from './http';
import { analyticsConsented, analyticsDay, dailyVisitor, measurementExcluded } from './analytics-privacy';
import { getUser, requireUser } from './session';
import { limit } from './rate-limit';
import { GalleryListQuery, galleryVisible, publicGalleryCategories, publicGalleryFacets, publicGalleryPhoto, publicGalleryPhotos, lockGalleryPhoto } from './gallery-domain';
import { readGalleryBytes } from './gallery-storage';

const g = schema.galleryPhotos;
export async function galleryFeed(params: URLSearchParams) {
  const input = GalleryListQuery.parse(Object.fromEntries(params));
  const category = input.category ? sql`exists(select 1 from taxonomy_categories c where c.id=${g.categoryId} and c.slug=${input.category})` : undefined;
  const photographer = input.photographer ? and(isNull(g.deskCredit), sql`exists(select 1 from profiles p where p.user_id=${g.ownerId} and p.slug=${input.photographer})`) : undefined;
  const escaped = input.q.replace(/[\\%_]/g, '\\$&');
  const where = and(galleryVisible(), category, photographer,
    input.tag ? sql`${input.tag}=any(${g.tags})` : undefined,
    input.q ? or(ilike(g.title, `%${escaped}%`), ilike(g.caption, `%${escaped}%`), ilike(g.location, `%${escaped}%`)) : undefined);
  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(g).where(where);
  const pageCount = Math.max(1, Math.ceil(total / input.pageSize)), page = Math.min(input.page, pageCount);
  const order = input.sort === 'views' ? desc(g.views) : input.sort === 'downloads' ? desc(g.downloads) : desc(g.publishedAt);
  const rows = await db.select().from(g).where(where).orderBy(...input.sort==='newest'?[desc(g.featuredHome)]:[],order, desc(g.publishedAt), desc(g.id))
    .limit(input.pageSize).offset((page - 1) * input.pageSize);
  return { items: await publicGalleryPhotos(rows), total, page, pageCount,
    ...await publicGalleryFacets(db,input.photographer), filters: input };
}

export async function findPublicPhoto(slug: string) {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) throw notFound();
  const [photo] = await db.select().from(g).where(and(eq(g.slug, slug), galleryVisible()));
  if (!photo) {
    const [past] = await db.select({ publishedAt: g.publishedAt }).from(g).where(eq(g.slug, slug));
    if (past?.publishedAt) throw new HttpError(410, 'gone', 'This photograph is no longer available.');
    throw notFound('Photograph not found.');
  }
  return photo;
}

export async function galleryPage(slug: string) {
  const photo = await findPublicPhoto(slug);
  const related = await db.select().from(g).where(and(galleryVisible(), eq(g.categoryId, photo.categoryId), sql`${g.id}<>${photo.id}::uuid`))
    .orderBy(desc(g.publishedAt), desc(g.id)).limit(4);
  return { photo: await publicGalleryPhoto(photo), related: await publicGalleryPhotos(related) };
}

export async function galleryHome() {
  const rows = await db.select().from(g).where(galleryVisible())
    .orderBy(desc(g.featuredHome), desc(g.publishedAt), desc(g.id)).limit(5);
  const cards = await publicGalleryPhotos(rows);
  return { lead: cards[0] || null, recent: cards.slice(1), categories: await publicGalleryCategories() };
}

const mediaHeaders = (mime: string, bytes: Buffer) => ({
  'Content-Type': mime, 'Content-Length': String(bytes.length), 'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; sandbox",
});
export async function galleryPublicMedia(id: string, variant: string) {
  z.uuid().parse(id);
  const match = /^(display_2048|thumb_1200|thumb_800|thumb_400)\.(jpg|webp)$/.exec(variant);
  if (!match) throw notFound();
  const authorize = async () => {
    const [row] = await db.select({ file: schema.galleryFiles }).from(schema.galleryFiles)
      .innerJoin(g, eq(g.id, schema.galleryFiles.photoId)).where(and(eq(g.id, id), galleryVisible(),
        eq(schema.galleryFiles.variant, match[1]), eq(schema.galleryFiles.format, match[2] === 'jpg' ? 'jpeg' : 'webp'),
        eq(schema.galleryFiles.isPublic, true)));
    if (!row) throw notFound();
    return row.file;
  };
  const file = await authorize(), bytes = await readGalleryBytes(file);
  // A withdrawal/deactivation committed during disk I/O must take effect before response.
  await authorize();
  return new Response(new Uint8Array(bytes), { headers: mediaHeaders('image/' + file.format, bytes) });
}

export async function galleryOriginal(req: Request, id: string, admin = false, preview: boolean|'display' = false) {
  const actor = await requireUser(req, admin ? 'gallery.view_all' : 'gallery.submit');
  const authorize = () => db.transaction(async tx => {
    await lockGalleryPhoto(tx, actor, id, { admin, permission: admin ? 'gallery.view_all' : 'gallery.submit', includeDeleted: true });
    const [file] = await tx.select().from(schema.galleryFiles).where(and(eq(schema.galleryFiles.photoId, id), eq(schema.galleryFiles.variant, preview==='display'?'display_2048':preview?'thumb_800':'original'),preview?eq(schema.galleryFiles.format,preview==='display'?'jpeg':'webp'):undefined));
    if (!file) throw notFound(); return file;
  });
  const file = await authorize(), bytes = await readGalleryBytes(file); await authorize();
  return new Response(new Uint8Array(bytes), { headers: { ...mediaHeaders('image/' + file.format, bytes),
    'Content-Disposition': 'inline; filename="private-original.' + (file.format === 'jpeg' ? 'jpg' : file.format) + '"' } });
}

/** Consented, daily-deduplicated aggregate counts; no new cookie or retained IP. */
export async function countGalleryEvent(req: Request, slug: string, event: 'view' | 'download') {
  const photo = await findPublicPhoto(slug);
  if (!await analyticsConsented(req) || await measurementExcluded(req)) return { counted: false };
  const actor = await getUser(req);
  if (actor && (actor.id === photo.ownerId || actor.permissions.has('dashboard.view') || actor.permissions.has('analytics.view') || actor.rank >= 2)) return { counted: false };
  await limit('gallery:count:' + clientIp(req), 120, 60);
  return db.transaction(async tx => {
    const [current] = await tx.select({ id: g.id }).from(g).where(and(eq(g.id, photo.id), galleryVisible())).for('update');
    if (!current) throw notFound();
    const day = analyticsDay();
    const added = await tx.insert(schema.galleryCounterDedupe).values({ photoId: photo.id, day, event,
      visitorHash: dailyVisitor(req) }).onConflictDoNothing().returning({ id: schema.galleryCounterDedupe.photoId });
    if (!added.length) return { counted: false };
    await tx.update(g).set(event === 'view' ? { views: sql`${g.views}+1` } : { downloads: sql`${g.downloads}+1` }).where(eq(g.id, photo.id));
    await tx.insert(schema.galleryStatsDaily).values({ photoId: photo.id, day, views: event === 'view' ? 1 : 0,
      downloads: event === 'download' ? 1 : 0 }).onConflictDoUpdate({ target: [schema.galleryStatsDaily.photoId, schema.galleryStatsDaily.day],
      set: event === 'view' ? { views: sql`${schema.galleryStatsDaily.views}+1` } : { downloads: sql`${schema.galleryStatsDaily.downloads}+1` } });
    return { counted: true };
  });
}

export async function galleryDownload(req: Request, slug: string) {
  const photo = await findPublicPhoto(slug), projection = await publicGalleryPhoto(photo);
  if (!projection.allowDownload) throw forbidden('Downloads are disabled for this photograph.');
  await limit('gallery:download:' + clientIp(req), 60, 60);
  const [file] = await db.select().from(schema.galleryFiles).where(and(eq(schema.galleryFiles.photoId, photo.id),
    eq(schema.galleryFiles.variant, 'display_2048'), eq(schema.galleryFiles.format, 'jpeg'), eq(schema.galleryFiles.isPublic, true)));
  if (!file) throw notFound();
  const bytes = await readGalleryBytes(file), current = await findPublicPhoto(slug);
  if (!(await publicGalleryPhoto(current)).allowDownload) throw forbidden('Downloads are disabled for this photograph.');
  await countGalleryEvent(req, slug, 'download');
  return new Response(new Uint8Array(bytes), { headers: { ...mediaHeaders('image/jpeg', bytes),
    'Content-Disposition': `attachment; filename="${photo.slug}-pakistan-strategic-forum.jpg"` } });
}

/** Only photographers with visible published work enter this directory. No city or private contacts. */
export async function galleryPhotographers() {
 const rows=await db.select({slug:schema.profiles.slug,ownerId:g.ownerId,name:g.creditName,
  photos:sql<number>`count(*)::int`}).from(g).innerJoin(schema.profiles,eq(schema.profiles.userId,g.ownerId))
  .where(and(galleryVisible(),isNull(g.deskCredit))).groupBy(schema.profiles.slug,g.ownerId,g.creditName).orderBy(desc(sql`count(*)`));
 const grouped=new Map<string,{slug:string;name:string;photos:number}>();
 for(const row of rows){const previous=grouped.get(row.ownerId);if(previous)previous.photos+=row.photos;
  else grouped.set(row.ownerId,{slug:row.slug,name:row.name||'Photographer',photos:row.photos});}
 return {items:[...grouped.values()]};
}

export async function galleryPhotographer(slug:string):Promise<import('@psf/contracts').GalleryPhotographer>{
 const {PROFILE_PLATFORMS}=await import('../../../shared/profile-links');
 const [alias]=await db.select().from(schema.profileAliases).where(eq(schema.profileAliases.slug,slug));
 const [row]=await db.select({profile:schema.profiles,user:schema.users}).from(schema.profiles)
  .innerJoin(schema.users,eq(schema.users.id,schema.profiles.userId))
  .where(alias?eq(schema.users.id,alias.userId):eq(schema.profiles.slug,slug));
 if(!row||row.user.status==='banned')throw notFound('Photographer not found.');
 const photos=await db.select().from(g).where(and(eq(g.ownerId,row.user.id),isNull(g.deskCredit),galleryVisible())).orderBy(desc(g.publishedAt));
 if(!photos.length)throw notFound('Photographer not found.');
 const p=row.profile,full=p.isPublic&&await(await import('./public-profiles')).profileReady(row.user),name=full?p.displayName||row.user.name:photos[0].creditName||'Photographer';
 const publicProfileImage=async(id:string|null)=>id&&(await (await import('./public-profiles')).publicPhoto(id))?'/api/v1/profile-photos/'+id:null;
 return {slug:p.slug,name,initials:name.split(/\s+/).map(part=>[...part][0]).slice(0,2).join(''),
  bio:full?p.bio:null,fullBio:full?p.fullBio:null,title:full?p.title:null,affiliation:full?p.affiliation:null,
  email:full&&p.showEmail?row.user.email:null,photo:full?await publicProfileImage(p.photoId):null,
  cover:full?await publicProfileImage(p.coverPhotoId):null,links:full?(p.socialLinks||[]).map(link=>({label:PROFILE_PLATFORMS[link.platform],url:link.url})):[],
  since:photos.at(-1)!.publishedAt!.toISOString(),counts:{photos:photos.length,views:photos.reduce((n,p)=>n+p.views,0),downloads:photos.reduce((n,p)=>n+p.downloads,0)},redirect:p.slug!==slug?p.slug:null};
}
