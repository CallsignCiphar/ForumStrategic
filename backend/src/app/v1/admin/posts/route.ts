import {z} from "zod";
import { and, desc, eq, ilike, or, sql, ne, isNull, type SQL } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { bad, forbidden, ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { isSuperAdmin } from "@/server/publication-authors";
import { cmsVisiblePosts } from "@/server/publication-access";
import { lockRoleManagement } from "@/server/role-management";
import { postFamily } from "@/server/publication-family";

/** Retained list adapter. Viewing it never imports or mutates archive records. */
export const GET = api(async req=>{
 const actor=await requireUser(req),sp=new URL(req.url).searchParams;
 return ok(await db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,'account.self');
  if(current.permissions.has('research.review')||!['articles.view_all','reports.view_all','research.view_all'].some(p=>current.permissions.has(p as 'articles.view_all')))throw forbidden();
  const base:SQL[]=[isNull(schema.posts.purgedAt),cmsVisiblePosts(current),...isSuperAdmin(current)?[]:[ne(schema.posts.status,'removed_ban')]];
  const conds=[...base],status=sp.get('status'),q=sp.get('q')?.trim();
  if(status&&status!=='all')conds.push(eq(schema.posts.status,z.enum(['draft','in_review','published','under_review','archived','deleted','scheduled','removed_ban']).parse(status)));
  if(q&&q.length>200)throw bad('Keep the search within 200 characters.','q');
  if(q)conds.push(or(ilike(schema.posts.title,`%${q}%`),ilike(schema.posts.slug,`%${q}%`))!);
  const rows=await tx.select({version:schema.posts.version,id:schema.posts.id,slug:schema.posts.slug,source:schema.posts.source,status:schema.posts.status,title:schema.posts.title,format:schema.posts.format,topic:schema.posts.topic,subtopic:schema.posts.subtopic,byline:schema.posts.byline,publishedAt:schema.posts.publishedAt,updatedAt:schema.posts.updatedAt,moderationNote:schema.posts.moderationNote,statusChangedAt:schema.posts.statusChangedAt,publication:schema.posts.publication,live:schema.posts.live}).from(schema.posts).where(and(...conds)).orderBy(desc(schema.posts.publishedAt)).limit(500);
  const counts=await tx.select({status:schema.posts.status,n:sql<number>`count(*)::int`}).from(schema.posts).where(and(...base)).groupBy(schema.posts.status);
  return {posts:rows.map(({publication,live,...p})=>({...p,family:postFamily({...p,publication,live})})),counts:Object.fromEntries(counts.map(r=>[r.status,r.n]))};
 }));
});
