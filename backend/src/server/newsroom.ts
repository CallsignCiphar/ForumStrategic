import {newsroomBody,newsroomBodyImages} from './newsroom-body';
import {NEWSROOM_TYPES} from '../../../shared/newsroom-types';
import {newsroomSelections,newsroomBounds} from '../../../shared/newsroom-filters';
import { and, asc, desc, eq, gt, gte, lt, isNotNull, ilike, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { NewsroomPost, NewsroomFeed } from "@psf/contracts";
import { db, schema } from "@/db/client";
import { taxonomySnapshot } from "./taxonomy";
import { mediaLookup } from "@/server/media";
import { bad } from "./http";
import { audit } from "./audit";
import {newsroomSummary,publicNewsroomSummary} from "./newsroom-summary";
import {publishNewsroomImage,publishNewsroomBodyImages} from './newsroom-media';
import { revalidateSite } from "./revalidate";

export const NewsroomInput = z.object({
  type:z.enum(NEWSROOM_TYPES).optional(),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).min(3).max(160),
  headline: z.string().trim().min(10).max(110),
  summary: z.string().trim().max(10000).default(""),
  summaryDoc:z.unknown().nullable().default(null),
  body: z.string().trim().max(12000, "Use 12,000 characters or fewer for the body.").nullable().optional(),
  bodyDoc:z.unknown().nullable().optional(),
  pinned:z.boolean().optional(),
  breaking:z.boolean().optional(),
  replacePin:z.object({id:z.uuid(),version:z.number().int().positive()}).nullable().optional(),
  locationId: z.string().max(100).nullable().default(null),
  topicSlug: z.string().regex(/^[a-z0-9-]+$/).nullable().default(null),
  sourceUrl: z.string().url().max(1000).refine((s) => s.startsWith("https://"), "Use an HTTPS source URL.").nullable().default(null),
  sourceLabel: z.string().trim().max(100).nullable().default(null),
  imageId: z.string().uuid().nullable().default(null),
  status: z.enum(["draft", "scheduled", "published", "deleted"]).default("draft"),
  scheduledAt: z.iso.datetime({ offset: true }).nullable().default(null),
  expiresAt: z.iso.datetime({ offset: true }).nullable().default(null),
  pinnedUntil: z.iso.datetime({ offset: true }).nullable().default(null),
  breakingUntil: z.iso.datetime({ offset: true }).nullable().default(null),
});

export async function validateNewsroom(input: z.infer<typeof NewsroomInput>, publishedAt?:Date|null, executor:Pick<typeof db,"select">=db) {
  const summary=newsroomSummary(input.summary,input.summaryDoc),formatted=input.bodyDoc?newsroomBody(input.bodyDoc):null;
  const taxonomy=await taxonomySnapshot(executor),chosen=input.topicSlug?taxonomy.resolve("/topics/"+input.topicSlug):null;
  if(input.topicSlug&&(!chosen||!taxonomy.enabled(chosen)))throw bad("Choose an active topic.","topicSlug");
  const publish = input.status === "published" || input.status === "scheduled";
  if (publish && !input.locationId) throw bad("Choose a location before publishing.", "locationId");
  if (input.locationId) {
    const [loc] = await executor.select({ id: schema.locations.id }).from(schema.locations).where(and(eq(schema.locations.id, input.locationId), eq(schema.locations.active, true)));
    if (!loc) throw bad("Choose an active location.", "locationId");
  }
  if (input.imageId) {
    const [m] = await executor.select({ id: schema.media.id }).from(schema.media).where(eq(schema.media.id, input.imageId));
    if (!m) throw bad("Choose an uploaded image.", "imageId");
  }
  if (input.status === "scheduled" && (!input.scheduledAt || new Date(input.scheduledAt).getTime() <= Date.now())) throw bad("Choose a future publication time.", "scheduledAt");
  const start = input.status === "scheduled" ? new Date(input.scheduledAt!).getTime() : publishedAt?.getTime() ?? Date.now();
  if (input.expiresAt && new Date(input.expiresAt).getTime() <= start) throw bad("Expiry must be after publication.", "expiresAt");
  const breakingStart = input.breaking === undefined ? start : input.status === "scheduled" ? start : Date.now();
  if (input.breakingUntil && (input.breaking === undefined && new Date(input.breakingUntil).getTime() <= breakingStart || new Date(input.breakingUntil).getTime() > breakingStart + 6 * 3600000 + 1000)) throw bad("Breaking labels may last up to six hours after publication.", "breakingUntil");
  if (input.pinnedUntil && new Date(input.pinnedUntil).getTime() <= start) throw bad("Pin expiry must be after publication.", "pinnedUntil");
  return {
    ...input, ...summary, ...formatted,
    bodyDoc:formatted?formatted.bodyDoc:undefined,
    scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
    expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
    pinnedUntil: input.pinnedUntil ? new Date(input.pinnedUntil) : null,
    breakingUntil: input.breakingUntil ? new Date(input.breakingUntil) : null,
  };
}

export const newsroomAuthorAvailable = () => sql<boolean>`not exists (select 1 from ${schema.users} where ${schema.users.id} = ${schema.newsroomPosts.createdBy} and ${schema.users.status} = 'banned')`;
export const newsroomVisible = (now: Date) => and(eq(schema.newsroomPosts.active,true),isNull(schema.newsroomPosts.purgedAt),isNull(schema.newsroomPosts.deletedAt),
  eq(schema.newsroomPosts.status, "published"), lte(schema.newsroomPosts.publishedAt, now), newsroomAuthorAvailable());

export const newsroomActive = (now:Date) => and(newsroomVisible(now),isNull(schema.newsroomPosts.archivedAt),
  or(isNull(schema.newsroomPosts.expiresAt),gt(schema.newsroomPosts.expiresAt,now)));

/** Public availability only; no private title, author identity or moderation reason. */
export async function newsroomAvailability(slug:string,now=new Date()){
 const [row]=await db.select({status:schema.newsroomPosts.status,active:schema.newsroomPosts.active,publishedAt:schema.newsroomPosts.publishedAt,deletedAt:schema.newsroomPosts.deletedAt,authorAvailable:newsroomAuthorAvailable()}).from(schema.newsroomPosts).where(eq(schema.newsroomPosts.slug,slug)).limit(1);
 if(!row)return "unknown";
 const wasPublic=!!row.publishedAt&&row.publishedAt<=now;
 if(wasPublic&&(row.deletedAt||row.status!=="published"||!row.authorAvailable))return "gone";
 if(row.active===false)return "hidden";
 return wasPublic&&row.status==="published"&&row.authorAvailable?"available":"hidden";
}

export const newsroomPinned=(now:Date)=>or(and(isNotNull(schema.newsroomPosts.pinnedAt),or(isNull(schema.newsroomPosts.pinnedUntil),gt(schema.newsroomPosts.pinnedUntil,now))),gt(schema.newsroomPosts.pinnedUntil,now));
type Row = typeof schema.newsroomPosts.$inferSelect;
export const isNewsroomPinned=(r:Row,now=new Date())=>!!(r.pinnedAt||r.pinnedUntil)&&(!r.pinnedUntil||r.pinnedUntil>now);
export async function newsroomPublic(rows: Row[], now: Date): Promise<NewsroomPost[]> {
  const ids=[...new Set(rows.flatMap(r=>r.locationId?[r.locationId]:[]))];
  const locations = ids.length?await db.select().from(schema.locations).where(inArray(schema.locations.id,ids)):[];
  const media = await mediaLookup(rows.flatMap((r) => r.imageId ? [r.imageId] : []));
  const locs = new Map(locations.map((l) => [l.id, l]));
  const taxonomy=await taxonomySnapshot();
  return rows.map((r) => {
    const l = r.locationId ? locs.get(r.locationId) : null;
    return { id: r.id, slug: r.slug,type:r.type as typeof NEWSROOM_TYPES[number], headline: r.headline, summary: publicNewsroomSummary(r),
      publishedAt: (r.publishedAt ?? r.scheduledAt ?? r.createdAt).toISOString(), updatedAt: r.updatedAt.toISOString(),
      breaking: !!r.breakingUntil && r.breakingUntil > now, pinned: isNewsroomPinned(r,now),
      location: l ? [...new Set([l.name, l.countryName].filter(Boolean))].join(", ") : null,
      locationDetails: l ? {id:l.id,name:l.name,countryName:l.countryName||l.name,countryCode:l.countryCode||"",region:l.region} : null,
      topic: r.topicSlug ? taxonomy.classification(r.topicSlug) : null,
      sourceUrl: r.sourceUrl, sourceLabel: r.sourceLabel, image: r.imageId ? media(r.imageId) : null };
  });
}

/** Date boundaries are inclusive calendar days in Pakistan Standard Time. */
export async function listNewsroom(p: URLSearchParams): Promise<NewsroomFeed> {
  const now = new Date();
  const size = Math.max(1, Math.min(50, Math.floor(Number(p.get("pageSize"))) || 20));
  const page = Math.max(1, Math.min(10000, Math.floor(Number(p.get("page"))) || 1));
  const q = p.get("q")?.slice(0, 100).trim();
  if(p.toString().length>8000)throw bad('Too many selected filters.');
  const regionsSelected=newsroomSelections(p,'region'),countriesSelected=newsroomSelections(p,'country').map(v=>v.toUpperCase()),topicsSelected=newsroomSelections(p,'topic'),types=newsroomSelections(p,'type');
  const bounds=newsroomBounds({range:p.get('range')||undefined,from:p.get('from')||undefined,to:p.get('to')||undefined},now);
  if(bounds.error)throw bad(bounds.error,bounds.field);const {from,to,dayStart}=bounds;
  if(countriesSelected.some(v=>!/^([A-Z]{2})$/.test(v)))throw bad('Choose valid countries.','country');
  if(regionsSelected.some(v=>!/^([a-z]+(?:-[a-z]+)*)$/.test(v)))throw bad('Choose valid regions.','region');
  if(types.some(v=>!(NEWSROOM_TYPES as readonly string[]).includes(v)))throw bad('Choose a valid update type.','type');
  if(topicsSelected.some(v=>!/^([a-z0-9]+(?:-[a-z0-9]+)*)$/.test(v)))throw bad('Choose valid topics.','topic');
  const taxonomy=await taxonomySnapshot(),targets=topicsSelected.map(t=>taxonomy.resolve('/topics/'+t)).filter(t=>t?.kind==='topic');
  const topicSlugs=taxonomy.aliases.filter(a=>/^\/topics\/[^/]+$/.test(a.path)&&targets.some(t=>taxonomy.canonical(a.categoryId)?.id===t!.id)).map(a=>a.path.slice(8));
  const where = and(p.get("active") === "true" ? newsroomActive(now) : newsroomVisible(now),
    topicsSelected.length ? (topicSlugs.length?inArray(schema.newsroomPosts.topicSlug,topicSlugs):sql`false`) : undefined,
    p.get("location") ? eq(schema.newsroomPosts.locationId, p.get("location")!) : undefined,
    p.get("exclude") ? sql`${schema.newsroomPosts.slug} <> ${p.get("exclude")!.slice(0,160)}` : undefined,
    regionsSelected.length ? inArray(schema.locations.region, regionsSelected) : undefined,
    countriesSelected.length ? inArray(schema.locations.countryCode, countriesSelected) : undefined,
    types.length ? inArray(schema.newsroomPosts.type,types) : undefined,
    from ? gte(schema.newsroomPosts.publishedAt, from) : undefined,
    to ? lt(schema.newsroomPosts.publishedAt, to) : undefined,
    p.get("breaking") === "true" ? gt(schema.newsroomPosts.breakingUntil, now) : undefined,
    q ? or(ilike(schema.newsroomPosts.headline, "%" + q.replace(/[%_\\]/g, "\\$&") + "%"), ilike(schema.newsroomPosts.summary, "%" + q.replace(/[%_\\]/g, "\\$&") + "%")) : undefined);
  const [count] = await db.select({ total: sql<number>`count(*)::int`, lastUpdated: sql<string|null>`max(${schema.newsroomPosts.updatedAt})` }).from(schema.newsroomPosts).leftJoin(schema.locations,eq(schema.locations.id,schema.newsroomPosts.locationId)).where(where);
  const pageCount = Math.max(1, Math.ceil(count.total / size)), actual = Math.min(page, pageCount);
  const rows = await db.select({post:schema.newsroomPosts}).from(schema.newsroomPosts).leftJoin(schema.locations,eq(schema.locations.id,schema.newsroomPosts.locationId)).where(where)
    .orderBy(...(p.get("sort") === "latest" ? [] : [desc(sql`case when ${newsroomPinned(now)} then 1 else 0 end`)]), desc(schema.newsroomPosts.publishedAt), asc(schema.newsroomPosts.id))
    .limit(size).offset((actual - 1) * size);
  const regions = p.get("includeSummary") === "true" ? await db.select({region:schema.locations.region,count:sql<number>`count(*)::int`}).from(schema.newsroomPosts).innerJoin(schema.locations,eq(schema.locations.id,schema.newsroomPosts.locationId))
    .where(and(newsroomVisible(now),gte(schema.newsroomPosts.publishedAt,new Date(dayStart.getTime()-6*86400000))))
    .groupBy(schema.locations.region).orderBy(desc(sql`count(*)`),asc(schema.locations.region)) : [];
  return { items: await newsroomPublic(rows.map(r=>r.post), now), total: count.total, page: actual, pageSize: size, pageCount, lastUpdated:count.lastUpdated?new Date(count.lastUpdated).toISOString():null, regions, asOf:now.toISOString() };
}

/** Publish newsroom schedules under the same editorial mutation lock used by account restrictions. */
export async function publishNewsroomDue(){
 const now=new Date();
 const changed=await db.transaction(async tx=>{
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
  const due=await tx.select().from(schema.newsroomPosts).where(and(eq(schema.newsroomPosts.status,"scheduled"),isNull(schema.newsroomPosts.deletedAt),lte(schema.newsroomPosts.scheduledAt,now))).for("update");
  let total=0;
  for(const post of due){
   if(post.createdBy){const [author]=await tx.select({status:schema.users.status}).from(schema.users).where(eq(schema.users.id,post.createdBy));if(author?.status==="banned")continue;}
   await publishNewsroomImage(tx,post.imageId);await publishNewsroomBodyImages(tx,newsroomBodyImages(post.bodyDoc));
   await tx.update(schema.newsroomPosts).set({status:"published",publishedAt:post.publishedAt||post.scheduledAt,version:post.version+1,updatedAt:now}).where(eq(schema.newsroomPosts.id,post.id));
   await audit(new Request("http://scheduler.internal/newsroom"),null,"newsroom.published",{type:"newsroom",id:post.id},{status:"scheduled"},{status:"published",publishedAt:post.publishedAt||post.scheduledAt},tx);total++;
  }
  return total;
 });
 if(changed)await revalidateSite(["newsroom","home","coverage"]);return changed;
}
