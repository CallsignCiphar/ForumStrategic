import { asc } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { audit } from "@/server/audit";
import { body, ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

const Flashpoint = z.object({
  id: z.string().trim().regex(/^[a-z0-9-]{2,60}$/),
  name: z.string().trim().min(3).max(120),
  short: z.string().trim().min(2).max(40),
  status: z.enum(["Active conflict", "High tension", "Watch"]),
  region: z.enum(["south-asia", "middle-east", "europe", "africa", "east-asia", "americas"]),
  parties: z.string().trim().max(200),
  lon: z.number().min(-180).max(180), lat: z.number().min(-85).max(85),
  radiusLon: z.number().min(0.3).max(15), radiusLat: z.number().min(0.3).max(15),
  summary: z.string().trim().min(20).max(800),
  milestones: z.array(z.object({ date: z.string().trim().max(30), text: z.string().trim().max(300) })).max(12),
  whyItMatters: z.string().trim().min(10).max(600),
  storySlugs: z.array(z.string().regex(/^[a-z0-9-]+$/)).max(20),
  trackerSlug: z.string().regex(/^[a-z0-9-]+$/).nullable().optional(),
  published: z.boolean().default(true),
});

export const GET = api(async (req) => {
  await requireUser(req, "atlas.edit");
  return ok({ flashpoints: await db.select().from(schema.flashpoints).orderBy(asc(schema.flashpoints.region)) });
});

export const POST = api(async (req) => {
  const u = await requireUser(req, "atlas.edit");
  const f = await body(req, Flashpoint);
  const [row] = await db.insert(schema.flashpoints).values({ ...f, updatedBy: u.id, reviewedAt: new Date() }).returning();
  await audit(req, u, "atlas.flashpoint_created", { type: "flashpoint", id: f.id }, undefined, f);
  return ok({ flashpoint: row }, { status: 201 });
});
