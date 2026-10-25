import { json, preflight } from "@/lib/http";
import { errorResponse } from "@/server/http";
import { listNewsroom } from "@/server/newsroom";
export const dynamic = "force-dynamic";
export function OPTIONS(req: Request) { return preflight(req); }
export async function GET(req: Request) {
  try { return json(req, await listNewsroom(new URL(req.url).searchParams), { maxAge: 0 }); }
  catch (e) { return errorResponse(e); }
}
