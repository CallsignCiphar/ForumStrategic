import { ensureLive } from "@/lib/live";
import { findArticle, toDetail } from "@/lib/content";
import { error, json, preflight } from "@/lib/http";
import { sanitizeInline } from "@/lib/sanitize";

export const dynamic = "force-dynamic";

export function OPTIONS(req: Request) {
  return preflight(req);
}

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  await ensureLive();
  const { slug } = await ctx.params;
  const a = findArticle(slug);
  if (!a) return error(req, 404, "not_found", "No article with that slug.");
  const detail = toDetail(a);
  // Inline HTML is sanitised server-side so every client receives safe markup.
  detail.blocks = detail.blocks.map((b) => {
    if (b.type === "paragraph" || b.type === "quote") return { ...b, html: sanitizeInline(b.html) };
    if (b.type === "list") return { ...b, items: b.items.map((it) => ({ ...it, html: sanitizeInline(it.html) })) };
    return b;
  });
  return json(req, detail);
}
