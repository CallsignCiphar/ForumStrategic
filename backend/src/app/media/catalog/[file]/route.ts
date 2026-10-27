import {archiveAssetIsPublic} from '@/server/public-archive-assets';
import fs from "node:fs/promises";
import path from "node:path";
import { CATALOG_IMAGES_DIR } from "@/lib/content";

const TYPES: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif" };

/** Serves listing images from articles/catalog/images. */
export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const ext = path.extname(file).toLowerCase();
  if (!/^[\w.-]+$/.test(file) || !TYPES[ext]) return new Response("Not found", { status: 404 });
  if(!await archiveAssetIsPublic('/media/catalog/'+encodeURIComponent(file)))return new Response('Not found',{status:404});
  try {
    const data = await fs.readFile(path.join(CATALOG_IMAGES_DIR, file));
    return new Response(new Uint8Array(data), {
      headers: { "Content-Type": TYPES[ext], "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
