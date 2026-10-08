import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";

const ALLOWED = new Set(["articles", "home", "topics", "atlas"]);

/** Called by the backend after publishing or moderation so changes show immediately. */
export async function POST(req: Request) {
  const secret = process.env.REVALIDATE_SECRET ?? "";
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/, "");
  const a = Buffer.from(given), b = Buffer.from(secret);
  if (!secret || a.length !== b.length || !timingSafeEqual(a, b)) return Response.json({ ok: false }, { status: 401 });
  const { tags } = (await req.json().catch(() => ({}))) as { tags?: string[] };
  const list = (tags ?? []).filter((t) => ALLOWED.has(t));
  for (const t of list) revalidateTag(t, { expire: 0 });
  return Response.json({ ok: true, revalidated: list });
}
