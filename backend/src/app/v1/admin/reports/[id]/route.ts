import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { audit } from "@/server/audit";
import { body, notFound, ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

export const POST = api<{ id: string }>(async (req, { params }) => {
  const u = await requireUser(req, "reports.handle");
  const { status, resolution } = await body(req, z.object({ status: z.enum(["actioned", "dismissed", "open"]), resolution: z.string().trim().max(2000).optional() }));
  const [r] = await db.update(schema.reports).set({ status, resolution: resolution ?? null, handledBy: u.id, handledAt: new Date() })
    .where(eq(schema.reports.id, z.string().uuid().parse(params.id))).returning();
  if (!r) throw notFound();
  await audit(req, u, `report.${status}`, { type: r.targetType, id: r.targetId }, undefined, { resolution });
  return ok({ report: r });
});
