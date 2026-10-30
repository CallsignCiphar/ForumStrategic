import { COOKIE } from "@/server/session";
import { pool } from "@/db/client";
import { ensureLive } from "@/lib/live";
import { allArticles } from "@/lib/content";

export const dynamic = "force-dynamic";

export async function GET() {
  // Deployment readiness must include the database, not only the archive cache.
  const headers = { "Cache-Control": "no-store" };
  try {
    await pool.query("select 1");
    await ensureLive();
    const items = allArticles();
    return Response.json({ ok: true, authentication: { hostOnlyCookie: COOKIE === "__Host-psf_session" }, articles: items.length, full: items.filter((a) => a.status === "full").length }, { headers });
  } catch {
    return Response.json({ ok: false, error: "Service temporarily unavailable." }, { status: 503, headers });
  }
}
