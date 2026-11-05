import {lockRoleManagement} from "@/server/role-management";
import {bad} from "@/server/http";
import {validateArticleLabel} from "@/server/content-labels";
import {cmsVisiblePosts} from "@/server/publication-access";
import { isSuperAdmin } from "@/server/publication-authors";
import { and, desc, eq, ilike, isNull, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { audit } from "@/server/audit";
import { uniqueSlug } from "@/server/cms";
import { intParam } from "@/lib/http";
import { body, ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

const STATUSES = ["draft", "scheduled", "published", "under_review", "archived", "deleted", "removed_ban"] as const;

/** CMS article list: every post (Portal-written, CMS-written and archive) with filters. */
export const GET = api(async (req) => {
  const actor=await requireUser(req, "cms.access");
  const u = new URL(req.url);
  const status = u.searchParams.get("status");
  const source = u.searchParams.get("source");
  const q = (u.searchParams.get("q") ?? "").trim().slice(0, 100);
  let page = intParam(u.searchParams.get("page"), 1, 1, 500);
  const visibility=and(cmsVisiblePosts(actor),isNull(schema.posts.purgedAt),isSuperAdmin(actor)?undefined:ne(schema.posts.status,"removed_ban"));
  const where = and(visibility,
    status && (STATUSES as readonly string[]).includes(status) ? eq(schema.posts.status, status as (typeof STATUSES)[number]) : ne(schema.posts.status, "deleted"),
    source === "archive" ? eq(schema.posts.source, "archive") : source === "native" ? ne(schema.posts.source, "archive") : undefined,
    q ? or(ilike(schema.posts.title, `%${q.replace(/[%_]/g, "\\$&")}%`), ilike(schema.posts.slug, `%${q.replace(/[%_]/g, "\\$&")}%`)) : undefined,
  );
  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(schema.posts).where(where);
  const pageCount = Math.max(1, Math.ceil(total / 50));
  page = Math.min(page, pageCount);
  const rows = await db.select({
    id: schema.posts.id, slug: schema.posts.slug, source: schema.posts.source, status: schema.posts.status, title: schema.posts.title,
    format: schema.posts.format, topic: schema.posts.topic, byline: schema.posts.byline, publishedAt: schema.posts.publishedAt,
    scheduledAt: schema.posts.scheduledAt, updatedAt: schema.posts.updatedAt, hasDoc: sql<boolean>`${schema.posts.doc} is not null`,
    changed: sql<boolean>`${schema.posts.live} is not null and ${schema.posts.status} = 'published' and (${schema.posts.live}->>'title' is distinct from ${schema.posts.title} or ${schema.posts.live}->'doc' is distinct from ${schema.posts.doc} or ${schema.posts.live}->>'summary' is distinct from ${schema.posts.summary})`,
  }).from(schema.posts).where(where).orderBy(desc(schema.posts.updatedAt), desc(schema.posts.id)).limit(50).offset((page - 1) * 50);
  // Who is editing what, right now (heartbeat within 45 s).
  const live = rows.length ? await db.select({ postId: schema.postPresence.postId, name: schema.users.name })
    .from(schema.postPresence).innerJoin(schema.users, eq(schema.users.id, schema.postPresence.userId))
    .where(sql`${schema.postPresence.lastSeen} > now() - interval '45 seconds'`) : [];
  const editing = new Map<string, string[]>();
  for (const l of live) editing.set(l.postId, [...(editing.get(l.postId) ?? []), l.name]);
  const counts = await db.select({ status: schema.posts.status, n: sql<number>`count(*)::int` }).from(schema.posts).where(visibility).groupBy(schema.posts.status);
  return ok({ posts: rows.map((r) => ({ ...r, editing: editing.get(r.id) ?? [] })), counts: Object.fromEntries(counts.map((c) => [c.status, c.n])), page, pageCount, total, pageSize: 50 });
});

const Create = z.object({
  title: z.string().trim().min(1).max(220),
  format: z.string().trim().min(2).max(40).default("Analysis"),
  topic: z.string().trim().max(80).default("national-affairs"),
});

/** Start a new CMS article (draft). */
export const POST = api(async (req) => {
  const u = await requireUser(req, "posts.create");
  const input = await body(req, Create);
  if(["Research paper","Policy brief","Emerging Scholars"].includes(input.format))throw bad("Use the protected research submission and review workflow.","format");
  const p=await db.transaction(async tx=>{const actor=await lockRoleManagement(tx,u,"posts.create");await validateArticleLabel(input.format,tx);
  const [p] = await tx.insert(schema.posts).values({
    slug: `draft-${await uniqueSlug(input.title)}`, source: "studio", status: "draft", title: input.title, format: input.format, topic: input.topic,
    byline: u.name, authorId: u.id, createdBy: u.id, updatedBy: u.id,
    doc: { type: "doc", content: [{ type: "paragraph" }] },
  }).returning();
  await audit(req, actor, "post.created", { type: "post", id: p.slug },undefined,undefined,tx);return p;});
  return ok({ post: p }, { status: 201 });
});
