import { and, desc, eq, inArray, lte, ne } from "drizzle-orm";
import { db, schema } from "@/db/client";
import type { LiveSnapshot } from "@/db/schema";
import { findArticle, slugify } from "@/lib/content";
import { bustLive } from "@/lib/live";
import { docMediaIds, docWordCount, type RichNode } from "@/lib/richtext";
import { getTopic } from "@/lib/taxonomy";
import { audit } from "./audit";
import { conflict, HttpError, notFound } from "./http";
import { revalidateSite } from "./revalidate";
import type { AuthUser } from "./session";

export type Post = typeof schema.posts.$inferSelect;
export const FORMATS = ["News", "Analysis", "Explainer", "Report", "Opinion", "Profile"] as const;
/** Snapshot at most this often while autosaving; publish and restore always snapshot. */
const AUTOSAVE_REVISION_MS = 10 * 60_000;

export async function loadPost(id: string): Promise<Post> {
  const [p] = await db.select().from(schema.posts).where(eq(schema.posts.id, id)).limit(1);
  if (!p) throw notFound("Article not found.");
  return p;
}

export const snapshotOf = (p: Post): LiveSnapshot => ({
  title: p.title, summary: p.summary, format: p.format, topic: p.topic, subtopic: p.subtopic, tags: p.tags,
  byline: p.byline, doc: p.doc ?? null, featuredMediaId: p.featuredMediaId, seoTitle: p.seoTitle, seoDescription: p.seoDescription,
});

/** True when the working copy differs from what readers currently see. */
export const hasUnpublishedChanges = (p: Post) => p.status === "published" && !!p.live && JSON.stringify(snapshotOf(p)) !== JSON.stringify(p.live);

export async function addRevision(p: Post, reason: "autosave" | "publish" | "restore" | "manual", by: string | null) {
  await db.insert(schema.postRevisions).values({ postId: p.id, version: p.version, reason, title: p.title, summary: p.summary, doc: p.doc, createdBy: by });
}

export async function maybeAutosaveRevision(p: Post, by: string) {
  const [last] = await db.select({ at: schema.postRevisions.createdAt }).from(schema.postRevisions)
    .where(eq(schema.postRevisions.postId, p.id)).orderBy(desc(schema.postRevisions.createdAt)).limit(1);
  if (!last || Date.now() - last.at.getTime() > AUTOSAVE_REVISION_MS) await addRevision(p, "autosave", by);
}

/** A slug that no other post or archive article uses. */
export async function uniqueSlug(base: string, exceptId?: string) {
  const root = slugify(base).slice(0, 80) || "article";
  for (let i = 0; i < 50; i++) {
    const slug = i ? `${root}-${i + 1}` : root;
    const [taken] = await db.select({ id: schema.posts.id }).from(schema.posts)
      .where(exceptId ? and(eq(schema.posts.slug, slug), ne(schema.posts.id, exceptId)) : eq(schema.posts.slug, slug)).limit(1);
    if (!taken && !findArticle(slug)) return slug;
  }
  return `${root}-${Date.now().toString(36)}`;
}

/** Everything that must be right before readers see the article. Returns problems (empty = OK). */
export async function publishProblems(p: Post): Promise<string[]> {
  const out: string[] = [];
  if (p.title.trim().length < 5) out.push("Add a headline (at least 5 characters).");
  if (p.summary.trim().length < 40) out.push("Add a summary of at least 40 characters — it appears on cards, in search and when shared.");
  if (!getTopic(p.topic)) out.push("Choose a section.");
  if (p.source !== "archive") {
    if (!p.doc) out.push("Write the article body.");
    else if (docWordCount(p.doc as RichNode) < 30) out.push("The article body is too short (under 30 words).");
  }
  const ids = [...docMediaIds(p.doc as RichNode), ...(p.featuredMediaId ? [p.featuredMediaId] : [])];
  if (ids.length) {
    const rows = await db.select({ id: schema.media.id, alt: schema.media.alt }).from(schema.media).where(inArray(schema.media.id, [...new Set(ids)]));
    const alt = new Map(rows.map((r) => [r.id, r.alt]));
    const inlineAlt = new Map<string, string>();
    const walk = (n: RichNode) => { if (n.type === "image") inlineAlt.set(String(n.attrs?.mediaId), String(n.attrs?.alt ?? "")); (n.content ?? []).forEach(walk); };
    if (p.doc) walk(p.doc as RichNode);
    for (const id of ids) {
      if (!alt.has(id)) out.push("An image in this article no longer exists in the media library.");
      else if (!(inlineAlt.get(id) || alt.get(id))) out.push("Every image needs alt text (describe it for readers who can't see it). Add it in the media library.");
    }
  }
  return [...new Set(out)];
}

async function goLive(p: Post, actor: AuthUser | null, when = new Date()) {
  const slug = p.status === "published" || p.source === "archive" || !p.slug.startsWith("draft-") ? p.slug : await uniqueSlug(p.title, p.id);
  const [after] = await db.update(schema.posts).set({
    slug, status: "published", live: snapshotOf(p), scheduledAt: null,
    publishedAt: p.publishedAt ?? when, statusChangedAt: new Date(), statusChangedBy: actor?.id ?? null, updatedAt: new Date(),
  }).where(eq(schema.posts.id, p.id)).returning();
  await addRevision(after, "publish", actor?.id ?? null);
  bustLive();
  await revalidateSite(["articles", "home", "topics", `article:${after.slug}`]);
  return after;
}

export async function publishNow(req: Request, p: Post, actor: AuthUser) {
  const problems = await publishProblems(p);
  if (problems.length) throw new HttpError(422, "not_ready", problems.join(" "));
  const after = await goLive(p, actor);
  await audit(req, actor, p.status === "published" ? "post.republished" : "post.published", { type: "post", id: after.slug });
  return after;
}

export async function schedule(req: Request, p: Post, actor: AuthUser, at: Date) {
  if (at.getTime() < Date.now() + 60_000) throw conflict("Choose a time at least a minute from now.");
  const problems = await publishProblems(p);
  if (problems.length) throw new HttpError(422, "not_ready", problems.join(" "));
  const [after] = await db.update(schema.posts).set({ status: "scheduled", scheduledAt: at, updatedAt: new Date() }).where(eq(schema.posts.id, p.id)).returning();
  await audit(req, actor, "post.scheduled", { type: "post", id: p.slug }, null, { at: at.toISOString() });
  return after;
}

/** Called every minute by instrumentation.ts: publish anything whose scheduled time has come. */
export async function publishDue() {
  const due = await db.select().from(schema.posts).where(and(eq(schema.posts.status, "scheduled"), lte(schema.posts.scheduledAt, new Date())));
  for (const p of due) {
    try { await goLive(p, null, p.scheduledAt ?? new Date()); console.info(`[cms] published scheduled post ${p.slug}`); }
    catch (e) { console.warn(`[cms] scheduled publish failed for ${p.slug}:`, (e as Error).message); }
  }
  return due.length;
}
