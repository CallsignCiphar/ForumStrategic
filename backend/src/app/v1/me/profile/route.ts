import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { audit } from "@/server/audit";
import { body, ok } from "@/server/http";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

const Input = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  title: z.string().trim().max(120).nullable().optional(),
  affiliation: z.string().trim().max(160).nullable().optional(),
  bio: z.string().trim().max(1200).nullable().optional(),
  expertise: z.array(z.string().trim().min(2).max(40)).max(10).optional(),
  orcid: z.string().trim().regex(/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/, "ORCID iDs look like 0000-0002-1825-0097.").nullable().optional().or(z.literal("")),
  isPublic: z.boolean().optional(),
});

export const GET = api(async (req) => {
  const u = await requireUser(req);
  const [p] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, u.id)).limit(1);
  return ok({ profile: p ?? null, name: u.name, email: u.email });
});

export const PATCH = api(async (req) => {
  const u = await requireUser(req, "account.self");
  const { name, ...p } = await body(req, Input);
  if (name) await db.update(schema.users).set({ name, updatedAt: new Date() }).where(eq(schema.users.id, u.id));
  const patch = { ...p, orcid: p.orcid === "" ? null : p.orcid, updatedAt: new Date() };
  const [row] = await db.update(schema.profiles).set(patch).where(eq(schema.profiles.userId, u.id)).returning();
  await audit(req, u, "account.profile_updated", { type: "user", id: u.id });
  return ok({ profile: row });
});
