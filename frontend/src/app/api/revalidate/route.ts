import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";

const ALLOWED = new Set(["articles", "home", "topics", "atlas", "research", "newsroom", "featured", "coverage", "taxonomy", "videos", "social", "pages", "policies"]);

/** Called by the backend after publishing or moderation so changes show immediately. */
export async function POST(req: Request) {
  const secret = process.env.REVALIDATE_SECRET ?? "";
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/, "");
  const a = Buffer.from(given), b = Buffer.from(secret);
  if (!secret || a.length !== b.length || !timingSafeEqual(a, b)) return Response.json({ ok: false }, { status: 401 });
  const { tags } = (await req.json().catch(() => ({}))) as { tags?: string[] };
  const list = (Array.isArray(tags) ? tags : []).filter((t) => typeof t === "string" && (ALLOWED.has(t) || /^article:[a-z0-9-]{1,200}$/.test(t)));
  for (const t of list) revalidateTag(t, { expire: 0 });
  return Response.json({ ok: true, revalidated: list });
}
