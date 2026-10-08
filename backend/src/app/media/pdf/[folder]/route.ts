import fs from "node:fs/promises";
import path from "node:path";
import { POSTS_ROOT } from "@/lib/content";

/** Serves the archival PDF recovered alongside an archive article (posts/<folder>/article.pdf). */
export async function GET(_req: Request, ctx: { params: Promise<{ folder: string }> }) {
  const { folder } = await ctx.params;
  if (!/^[\w.-]+$/.test(folder)) return new Response("Not found", { status: 404 });
  const full = path.join(POSTS_ROOT, folder, "article.pdf");
  if (!full.startsWith(POSTS_ROOT + path.sep)) return new Response("Not found", { status: 404 });
  try {
    const data = await fs.readFile(full);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${folder.replace(/^\d{4}-\d{2}-\d{2}__/, "")}.pdf"`,
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
