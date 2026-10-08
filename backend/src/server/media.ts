import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { eq, inArray } from "drizzle-orm";
import sharp, { type Metadata } from "sharp";
import type { Image } from "@psf/contracts";
import { db, schema } from "@/db/client";
import { apiUrl } from "@/lib/site";
import { bad } from "./http";

/** Persistent upload folder (production: a Coolify volume mounted at /app/media). */
export const MEDIA_DIR = path.resolve(process.env.MEDIA_DIR || path.join(process.cwd(), "..", "media"));
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_EDGE = 2560;
const OUT: Record<string, { ext: string; mime: string }> = {
  jpeg: { ext: "jpg", mime: "image/jpeg" }, png: { ext: "png", mime: "image/png" },
  webp: { ext: "webp", mime: "image/webp" }, gif: { ext: "gif", mime: "image/gif" },
};

export type MediaRow = typeof schema.media.$inferSelect;
export const mediaUrl = (m: Pick<MediaRow, "storageKey">) => apiUrl(`/media/uploads/${m.storageKey}`);
export const toImage = (m: MediaRow): Image => ({ url: mediaUrl(m), width: m.width, height: m.height, alt: m.alt, caption: m.caption, credit: m.credit || undefined });

/**
 * Validate and store an uploaded image. The real format is read from the file itself (never the
 * browser's claim); SVG and everything else is refused. Re-encoding auto-rotates, caps the size and
 * drops ALL metadata (EXIF, GPS, camera serials) — see the Privacy Policy and docs/CMS-PLAN.md.
 */
export async function storeUpload(file: File, uploadedBy: string): Promise<MediaRow> {
  if (file.size > MAX_UPLOAD_BYTES) throw bad("Images must be 10 MB or smaller.");
  const input = Buffer.from(await file.arrayBuffer());
  let meta: Metadata;
  try { meta = await sharp(input, { animated: true }).metadata(); } catch { throw bad("That file isn't a supported image (JPEG, PNG, WebP or GIF)."); }
  const fmt = OUT[meta.format ?? ""];
  if (!fmt) throw bad("Only JPEG, PNG, WebP and GIF images are accepted.");
  let pipeline = sharp(input, { animated: meta.format === "gif" }).rotate().resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true });
  pipeline = meta.format === "jpeg" ? pipeline.jpeg({ quality: 85, mozjpeg: true }) : meta.format === "png" ? pipeline.png({ compressionLevel: 9 }) : meta.format === "webp" ? pipeline.webp({ quality: 85 }) : pipeline.gif();
  const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
  const sha256 = createHash("sha256").update(data).digest("hex");
  const [dupe] = await db.select().from(schema.media).where(eq(schema.media.sha256, sha256)).limit(1);
  if (dupe) return dupe;
  const now = new Date();
  const storageKey = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID()}.${fmt.ext}`;
  const full = path.join(MEDIA_DIR, storageKey);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, data, { flag: "wx" });
  const [row] = await db.insert(schema.media).values({
    storageKey, originalName: file.name.slice(0, 200) || "image", mime: fmt.mime, bytes: data.length,
    width: info.width, height: info.pageHeight ?? info.height, sha256, uploadedBy,
  }).returning();
  return row;
}

/** Load media rows by id into a lookup that returns public Image objects. */
export async function mediaLookup(ids: string[]): Promise<(id: string) => Image | null> {
  const unique = [...new Set(ids)].filter(Boolean);
  const rows = unique.length ? await db.select().from(schema.media).where(inArray(schema.media.id, unique)) : [];
  const map = new Map(rows.map((r) => [r.id, toImage(r)]));
  return (id: string) => map.get(id) ?? null;
}
