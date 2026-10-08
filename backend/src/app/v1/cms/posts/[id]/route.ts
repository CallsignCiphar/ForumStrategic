import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { bustLive } from "@/lib/live";
import { RichTextError, validateDoc } from "@/lib/richtext";
import { sanitizeInline } from "@/lib/sanitize";
import { getSubtopic, getTopic } from "@/lib/taxonomy";
import { audit } from "@/server/audit";
import { FORMATS, hasUnpublishedChanges, loadPost, maybeAutosaveRevision, uniqueSlug } from "@/server/cms";
import { bad, body, conflict, ok } from "@/server/http";
import { mediaLookup } from "@/server/media";
import { revalidateSite } from "@/server/revalidate";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

type P = { id: string };
const id = (p: P) => z.string().uuid().parse(p.id);

export const GET = api<P>(async (req, { params }) => {
  await requireUser(req, "cms.access");
  const p = await loadPost(id(params));
  const featured = p.featuredMediaId ? (await mediaLookup([p.featuredMediaId]))(p.featuredMediaId) : null;
  return ok({ post: { ...p, unpublishedChanges: hasUnpublishedChanges(p), bodyEditable: p.source !== "archive" && !p.bodyHtml }, featured });
});

const Patch = z.object({
  version: z.number().int().positive(),
  title: z.string().trim().min(1).max(220).optional(),
  summary: z.string().trim().max(600).optional(),
  doc: z.unknown().optional(),
  format: z.enum(FORMATS).optional(),
  topic: z.string().trim().max(40).optional(),
  subtopic: z.string().trim().max(40).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
  byline: z.string().trim().max(120).nullable().optional(),
  slug: z.string().trim().min(3).max(90).regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers and hyphens.").optional(),
  seoTitle: z.string().trim().max(70).nullable().optional(),
  seoDescription: z.string().trim().max(170).nullable().optional(),
  featuredMediaId: z.string().uuid().nullable().optional(),
});

/** Save the working copy (autosave). Never changes what readers see — publishing does. */
export const PATCH = api<P>(async (req, { params }) => {
  const u = await requireUser(req, "posts.edit");
  const p = await loadPost(id(params));
  const input = await body(req, Patch, 1_000_000);
  if (input.version !== p.version) throw conflict("Someone else saved this article since you opened it. Reload to see their changes.");
  const { version: _v, doc, ...patch } = input;
  if (patch.topic && !getTopic(patch.topic)) throw bad("Unknown section.", "topic");
  if (patch.subtopic && !getSubtopic(patch.topic ?? p.topic, patch.subtopic)) throw bad("Unknown subsection.", "subtopic");
  if (patch.title) patch.title = sanitizeInline(patch.title).replace(/<[^>]+>/g, "");
  if (patch.slug && patch.slug !== p.slug) {
    if (p.status === "published" || p.source === "archive") throw bad("The web address can't change after publication (it would break links).", "slug");
    if ((await uniqueSlug(patch.slug, p.id)) !== patch.slug) throw bad("That web address is already used.", "slug");
  }
  let docValue: unknown | undefined;
  if (doc !== undefined) {
    if (p.source === "archive" || p.bodyHtml) throw bad("This article's text can't be edited here — archive text is kept as originally published. Add a correction note instead.");
    try { docValue = validateDoc(doc); } catch (e) { if (e instanceof RichTextError) throw bad(e.message, "doc"); throw e; }
  }
  if (patch.featuredMediaId) {
    const [m] = await db.select({ id: schema.media.id }).from(schema.media).where(eq(schema.media.id, patch.featuredMediaId));
    if (!m) throw bad("That image is not in the media library.", "featuredMediaId");
  }
  const [after] = await db.update(schema.posts).set({
    ...patch, ...(docValue !== undefined ? { doc: docValue } : {}), version: p.version + 1, updatedAt: new Date(), updatedBy: u.id,
  }).where(eq(schema.posts.id, p.id)).returning();
  await maybeAutosaveRevision(after, u.id);
  // Archive posts edited before the CMS have no snapshot: their metadata edits stay immediate, as before.
  if (after.status === "published" && !after.live) { bustLive(); await revalidateSite(["articles", `article:${after.slug}`]); }
  if (patch.slug || patch.title) await audit(req, u, "post.edited", { type: "post", id: after.slug }, { title: p.title, slug: p.slug }, { title: after.title, slug: after.slug });
  return ok({ post: { ...after, unpublishedChanges: hasUnpublishedChanges(after), bodyEditable: after.source !== "archive" && !after.bodyHtml } });
});
