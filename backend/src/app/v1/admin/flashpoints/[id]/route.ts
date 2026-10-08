import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { audit } from "@/server/audit";
import { body, notFound, ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { revalidateSite } from "@/server/revalidate";

const Patch = z.object({
  status: z.enum(["Active conflict", "High tension", "Watch"]).optional(),
  summary: z.string().trim().min(20).max(800).optional(),
  whyItMatters: z.string().trim().min(10).max(600).optional(),
  parties: z.string().trim().max(200).optional(),
  milestones: z.array(z.object({ date: z.string().trim().max(30), text: z.string().trim().max(300) })).max(12).optional(),
  storySlugs: z.array(z.string().regex(/^[a-z0-9-]+$/)).max(20).optional(),
  published: z.boolean().optional(),
});

/** Editors keep flashpoint status current; every change is audited with before/after. */
export const PATCH = api<{ id: string }>(async (req, { params }) => {
  const u = await requireUser(req, "atlas.edit");
  const id = z.string().regex(/^[a-z0-9-]{2,60}$/).parse(params.id);
  const [before] = await db.select().from(schema.flashpoints).where(eq(schema.flashpoints.id, id)).limit(1);
  if (!before) throw notFound();
  const patch = await body(req, Patch);
  const [after] = await db.update(schema.flashpoints).set({ ...patch, updatedBy: u.id, updatedAt: new Date(), reviewedAt: new Date() }).where(eq(schema.flashpoints.id, id)).returning();
  await audit(req, u, "atlas.flashpoint_updated", { type: "flashpoint", id }, Object.fromEntries(Object.keys(patch).map((k) => [k, before[k as keyof typeof before]])), patch);
  await revalidateSite(["atlas"]);
  return ok({ flashpoint: after });
});
