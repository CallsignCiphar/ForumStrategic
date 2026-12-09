import { json, preflight } from "@/lib/http";
import { errorResponse } from "@/server/http";
import { publicFactChecks } from "@/server/fact-checks";
export const dynamic = "force-dynamic";
export function OPTIONS(req: Request) { return preflight(req); }
export async function GET(req: Request) {
  try { return json(req, await publicFactChecks(new URL(req.url).searchParams), { maxAge: 0 }); }
  catch (e) { return errorResponse(e); }
}
