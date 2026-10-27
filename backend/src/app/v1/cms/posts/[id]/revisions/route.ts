import {assertPublicationAccess} from "@/server/publication-access";
import { isSuperAdmin } from "@/server/publication-authors";
import { loadPost } from "@/server/cms";
import { notFound } from "@/server/http";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

export const GET = api<{ id: string }>(async (req, { params }) => {
  const actor=await requireUser(req, "cms.access");
  const post=await loadPost(z.uuid().parse(params.id));
  if(post.status==="removed_ban"&&!isSuperAdmin(actor))throw notFound();
  await assertPublicationAccess(db,actor,post);
  const r = schema.postRevisions;
  const rows = await db.select({ id: r.id, version: r.version, reason: r.reason, title: r.title, createdAt: r.createdAt, by: schema.users.name })
    .from(r).leftJoin(schema.users, eq(schema.users.id, r.createdBy))
    .where(eq(r.postId, z.string().uuid().parse(params.id))).orderBy(desc(r.createdAt)).limit(100);
  return ok({ revisions: rows });
});
