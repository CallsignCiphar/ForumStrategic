import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { bustLive } from "@/lib/live";
import { audit } from "@/server/audit";
import { body, notFound, ok } from "@/server/http";
import { api } from "@/server/route";
import { revalidateSite } from "@/server/revalidate";
import { requireUser } from "@/server/session";

const Input = z.object({
  kind: z.enum(["correction", "clarification", "update"]),
  text: z.string().trim().min(10, "Describe what changed (at least 10 characters).").max(1500),
});

/**
 * Append a public, dated correction note to a post (Corrections policy). Notes are append-only:
 * there is deliberately no edit or delete, so the public record can't be quietly rewritten.
 */
export const POST = api<{ id: string }>(async (req, { params }) => {
  const u = await requireUser(req, "posts.edit");
  const note = { at: new Date().toISOString(), ...(await body(req, Input)) };
  const [p] = await db.update(schema.posts)
    .set({ corrections: sql`${schema.posts.corrections} || ${JSON.stringify([note])}::jsonb`, updatedAt: new Date() })
    .where(eq(schema.posts.id, z.string().uuid().parse(params.id)))
    .returning({ slug: schema.posts.slug, corrections: schema.posts.corrections });
  if (!p) throw notFound("Post not found.");
  await audit(req, u, "post.correction_added", { type: "post", id: p.slug }, null, note);
  bustLive();
  await revalidateSite(["articles", `article:${p.slug}`]);
  return ok({ corrections: p.corrections });
});
