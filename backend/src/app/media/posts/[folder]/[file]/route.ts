import {archiveAssetIsPublic} from '@/server/public-archive-assets';
import {archiveTopicCover} from '@/server/archive-topic-cover';
import fs from "node:fs/promises";
import path from "node:path";
import { POSTS_ROOT } from "@/lib/content";

const TYPES: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif" };

/** Serves original images recovered by the archive pipeline. */
export async function GET(req: Request, ctx: { params: Promise<{ folder: string; file: string }> }) {
  const { folder, file } = await ctx.params;
  const ext = path.extname(file).toLowerCase();
  if (!/^[\w.-]+$/.test(folder) || !/^[\w.-]+$/.test(file) || !TYPES[ext]) return new Response("Not found", { status: 404 });
  const full = path.join(POSTS_ROOT, folder, "assets", file);
  if (!full.startsWith(POSTS_ROOT + path.sep)) return new Response("Not found", { status: 404 });
  if(!await archiveAssetIsPublic('/media/posts/'+encodeURIComponent(folder)+'/'+encodeURIComponent(file)))return new Response('Not found',{status:404});
  try {
    const original = await fs.readFile(full);
    const requestedWidth = new URL(req.url).searchParams.get('topic-width');
    const acceptsAvif = req.headers.get('accept')?.split(',').some(type => type.trim().toLowerCase() === 'image/avif');
    const resized = requestedWidth && TYPES[ext] === 'image/jpeg' && acceptsAvif
      ? await archiveTopicCover(original, requestedWidth) : null;
    return new Response(new Uint8Array(resized || original), {
      headers: { "Content-Type": resized ? "image/avif" : TYPES[ext], "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", ...(requestedWidth ? {"Vary":"Accept"} : {}) },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
