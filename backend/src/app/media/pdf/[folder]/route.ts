import fs from "node:fs/promises";
import path from "node:path";
import { POSTS_ROOT } from "@/lib/content";
import {currentPublicArticles} from "@/server/public-visibility";
import {stagingMediaPath} from "../../../../../../shared/image-sources";

/** Serves the archival PDF recovered alongside an archive article (posts/<folder>/article.pdf). */
export async function GET(_req: Request, ctx: { params: Promise<{ folder: string }> }) {
  const { folder } = await ctx.params;
  if (!/^[\w.-]+$/.test(folder)) return new Response("Not found", { status: 404 });
  // The recovered file is not its own publication permission. Recheck current visibility.
  const publicPath='/media/pdf/'+encodeURIComponent(folder);
  const visible=(await currentPublicArticles()).some(item=>{
    if(!item.pdfUrl)return false;
    const target=new URL(item.pdfUrl);
    return (stagingMediaPath(target)??target.pathname)===publicPath;
  });
  if(!visible)return new Response("Not found",{status:404});
  const full = path.join(POSTS_ROOT, folder, "article.pdf");
  if (!full.startsWith(POSTS_ROOT + path.sep)) return new Response("Not found", { status: 404 });
  try {
    const data = await fs.readFile(full);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${folder.replace(/^\d{4}-\d{2}-\d{2}__/, "")}.pdf"`,
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
        "Content-Security-Policy": "sandbox; default-src 'none'",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
