import { z } from "zod";
import { findArticle, toDetail } from "@/lib/content";
import { ensureLive } from "@/lib/live";
import { docMediaIds, docToBlocks, type RichNode } from "@/lib/richtext";
import { sanitizeInline } from "@/lib/sanitize";
import { loadPost } from "@/server/cms";
import { ok } from "@/server/http";
import { mediaLookup } from "@/server/media";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

/** The working copy rendered exactly as the public API would send it (drafts included). */
export const GET = api<{ id: string }>(async (req, { params }) => {
  await requireUser(req, "cms.access");
  const p = await loadPost(z.string().uuid().parse(params.id));
  let blocks;
  if (p.doc) blocks = docToBlocks(p.doc as RichNode, await mediaLookup(docMediaIds(p.doc as RichNode)));
  else { await ensureLive(); const a = findArticle(p.slug); blocks = a ? toDetail(a).blocks : []; }
  blocks = blocks.map((b) => (b.type === "paragraph" || b.type === "quote" ? { ...b, html: sanitizeInline(b.html) } : b.type === "list" ? { ...b, items: b.items.map((i) => ({ ...i, html: sanitizeInline(i.html) })) } : b));
  return ok({ title: p.title, summary: p.summary, blocks });
});
