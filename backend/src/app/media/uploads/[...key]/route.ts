import fs from "node:fs/promises";
import path from "node:path";
import { MEDIA_DIR } from "@/server/media";

const TYPES: Record<string, string> = { ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif" };

/** Serves CMS uploads. Keys are generated server-side (yyyy/mm/uuid.ext); anything else is 404. */
export async function GET(_req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const key = (await ctx.params).key.join("/");
  if (!/^\d{4}\/\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp|gif)$/.test(key)) return new Response("Not found", { status: 404 });
  const full = path.join(MEDIA_DIR, key);
  if (!full.startsWith(MEDIA_DIR + path.sep)) return new Response("Not found", { status: 404 });
  try {
    const data = await fs.readFile(full);
    return new Response(new Uint8Array(data), {
      headers: { "Content-Type": TYPES[path.extname(key)], "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "Access-Control-Allow-Origin": "*" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
