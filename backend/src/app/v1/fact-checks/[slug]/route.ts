import { json, preflight } from "@/lib/http";
import { errorResponse } from "@/server/http";
import { publicFactCheck } from "@/server/fact-checks";
export const dynamic = "force-dynamic";
export function OPTIONS(req: Request) { return preflight(req); }
export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  try { const { slug } = await ctx.params; return json(req, await publicFactCheck(slug), { maxAge: 0 }); }
  catch (e) { return errorResponse(e); }
}
