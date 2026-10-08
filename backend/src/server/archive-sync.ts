import { db, schema } from "@/db/client";
import { archiveArticles } from "@/lib/content";

/** Ensure every archive article (written by the scraper) has an editorial row. New rows start published. */
export async function syncArchive() {
  const files = archiveArticles();
  if (!files.length) return 0;
  const rows = files.map((a) => ({
    slug: a.slug, source: "archive", status: "published" as const, title: a.title, summary: a.summary, format: a.format,
    topic: a.topic.slug, subtopic: a.topic.subtopic?.slug ?? null, tags: a.tags, byline: a.author.name, imageUrl: a.image?.url ?? null,
    publishedAt: new Date(a.publishedAt),
  }));
  const res = await db.insert(schema.posts).values(rows).onConflictDoNothing({ target: schema.posts.slug }).returning({ id: schema.posts.id });
  return res.length;
}
