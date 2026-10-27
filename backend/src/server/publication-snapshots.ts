import { isDeepStrictEqual } from "node:util";
import { db, schema } from "@/db/client";
import type { LiveSnapshot } from "@/db/schema";

export type Post = typeof schema.posts.$inferSelect;
export const snapshotOf = (p: Post): LiveSnapshot => ({
  title: p.title, summary: p.summary, format: p.format, topic: p.topic, subtopic: p.subtopic, tags: p.tags,
  ...(p.publication?{publication:p.publication}:{}),
  byline: p.byline, doc: p.doc ?? null, featuredMediaId: p.featuredMediaId, seoTitle: p.seoTitle, seoDescription: p.seoDescription,
});

/** True when the working copy differs from what readers currently see. */
export const hasUnpublishedChanges = (p: Post) => p.status === "published" && !!p.live && !isDeepStrictEqual({...snapshotOf(p),publication:p.publication??null},{...p.live,publication:p.live.publication??null});

export async function addRevision(p: Post, reason: "autosave" | "publish" | "restore" | "manual", by: string | null, executor: Pick<typeof db, "insert"> = db, note: string | null = null) {
  await executor.insert(schema.postRevisions).values({ postId: p.id, fullSnapshot: snapshotOf(p), note, version: p.version, reason, title: p.title, summary: p.summary, doc: p.doc, publication:p.publication, createdBy: by });
}


/** Stable content comparison: optional publication metadata from older snapshots is equivalent to null. */
export function sameSnapshot(a:LiveSnapshot,b:LiveSnapshot){return isDeepStrictEqual({...a,publication:a.publication??null},{...b,publication:b.publication??null});}
export function publicChangeTime(p:Post,next:LiveSnapshot,now=new Date()){return p.publishedAt&&sameSnapshot(p.live||snapshotOf(p),next)?p.publicUpdatedAt:now;}
