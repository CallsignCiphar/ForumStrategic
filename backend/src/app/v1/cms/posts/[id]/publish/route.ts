import { z } from "zod";
import { loadPost, publishNow, schedule } from "@/server/cms";
import { body, conflict, ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

const Input = z.object({ version: z.number().int().positive(), at: z.string().datetime().optional() });

/** Publish now (or push working-copy changes live), or schedule for later with `at`. */
export const POST = api<{ id: string }>(async (req, { params }) => {
  const u = await requireUser(req, "posts.publish");
  const p = await loadPost(z.string().uuid().parse(params.id));
  const { version, at } = await body(req, Input);
  if (version !== p.version) throw conflict("This article changed since you opened it. Reload before publishing.");
  if (["deleted", "under_review", "removed_ban"].includes(p.status)) throw conflict("This article is hidden or deleted by moderation. Restore it in the Portal first.");
  const after = at ? await schedule(req, p, u, new Date(at)) : await publishNow(req, p, u);
  return ok({ post: after });
});
