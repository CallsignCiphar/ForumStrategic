import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { lockRoleManagement } from "@/server/role-management";
import { cmsVisiblePosts } from "@/server/publication-access";
import { postFamily } from "@/server/publication-family";

export const GET = api(async req=>{
 const actor=await requireUser(req,'reports.handle');
 const status=z.enum(['open','actioned','dismissed']).parse(new URL(req.url).searchParams.get('status')||'open');
 return ok(await db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,'reports.handle');
  const rows=await tx.select({r:schema.reports,reporter:schema.users.email}).from(schema.reports).leftJoin(schema.users,eq(schema.users.id,schema.reports.reporterId)).where(eq(schema.reports.status,status)).orderBy(desc(schema.reports.createdAt)).limit(300);
  const slugs=rows.filter(r=>r.r.targetType==='post').map(r=>r.r.targetId);
  const posts=slugs.length?await tx.select({id:schema.posts.id,slug:schema.posts.slug,title:schema.posts.title,status:schema.posts.status,source:schema.posts.source,format:schema.posts.format,publication:schema.posts.publication,live:schema.posts.live}).from(schema.posts).where(and(inArray(schema.posts.slug,slugs),isNull(schema.posts.purgedAt),cmsVisiblePosts(current))):[];
  return {reports:rows.map(({r,reporter})=>{
   const p=posts.find(p=>p.slug===r.targetId);
   return {...r,reporter,post:p?{id:p.id,slug:p.slug,title:p.title,status:p.status,family:postFamily(p)}:null};
  })};
 }));
});
