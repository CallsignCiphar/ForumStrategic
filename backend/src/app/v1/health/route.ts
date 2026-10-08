import { ensureLive } from "@/lib/live";
import { allArticles } from "@/lib/content";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureLive();
  const items = allArticles();
  return Response.json({ ok: true, articles: items.length, full: items.filter((a) => a.status === "full").length });
}
