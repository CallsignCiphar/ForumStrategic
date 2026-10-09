import { desc, ilike, or, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { audit } from "@/server/audit";
import { intParam } from "@/lib/http";
import { bad, ok } from "@/server/http";
import { MAX_UPLOAD_BYTES, mediaUrl, storeUpload } from "@/server/media";
import { limit } from "@/server/rate-limit";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

export const GET = api(async (req) => {
  await requireUser(req, "cms.access");
  const u = new URL(req.url);
  const q = (u.searchParams.get("q") ?? "").trim().slice(0, 100).replace(/[%_]/g, "\\$&");
  let page = intParam(u.searchParams.get("page"), 1, 1, 500);
  const m = schema.media;
  const where = q ? or(ilike(m.originalName, `%${q}%`), ilike(m.alt, `%${q}%`), ilike(m.caption, `%${q}%`)) : undefined;
  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(m).where(where);
  const pageCount = Math.max(1, Math.ceil(total / 48));
  page = Math.min(page, pageCount);
  const rows = await db.select().from(m).where(where)
    .orderBy(desc(m.createdAt), desc(m.id)).limit(48).offset((page - 1) * 48);
  return ok({ media: rows.map((r) => ({ ...r, url: mediaUrl(r) })), page, pageCount, total, pageSize: 48 });
});

/** Upload one image (multipart field "file"). */
export const POST = api(async (req) => {
  const u = await requireUser(req, "media.manage");
  await limit(`media:upload:${u.id}`, 120, 3600);
  if (Number(req.headers.get("content-length") || 0) > MAX_UPLOAD_BYTES + 100_000) throw bad("Images must be 10 MB or smaller.");
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw bad("Attach an image file.");
  const row = await storeUpload(file, u.id);
  await audit(req, u, "media.uploaded", { type: "media", id: row.id }, null, { name: row.originalName, bytes: row.bytes });
  return ok({ media: { ...row, url: mediaUrl(row) } }, { status: 201 });
});
