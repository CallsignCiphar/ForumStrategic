import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { json, preflight } from "@/lib/http";

export const dynamic = "force-dynamic";
export function OPTIONS(req: Request) { return preflight(req); }

/** Public flashpoints for the Atlas, as maintained by editors. */
export async function GET(req: Request) {
  const rows = await db.select().from(schema.flashpoints).where(eq(schema.flashpoints.published, true));
  return json(req, { items: rows.map(({ updatedBy: _u, ...r }) => r) }, { maxAge: 120 });
}
