import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { audit } from "@/server/audit";
import { body, conflict, ok } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

const Input = z.object({
  kind: z.enum(["contributor", "reviewer"]),
  statement: z.string().trim().min(80, "Tell us a little more (at least 80 characters).").max(3000),
  credentials: z.string().trim().max(1000).optional(),
  links: z.string().trim().max(600).optional(),
});

/** Readers apply to become contributors or reviewers; moderators/admins decide. */
export const GET = api(async (req) => {
  const u = await requireUser(req);
  const rows = await db.select().from(schema.applications).where(eq(schema.applications.userId, u.id)).orderBy(desc(schema.applications.createdAt));
  return ok({ applications: rows.map(({ decidedBy: _d, ...r }) => r) });
});

export const POST = api(async (req) => {
  const u = await requireUser(req, "account.self");
  await limit(`apply:${u.id}`, 5, 86400);
  const input = await body(req, Input);
  if (u.roles.includes(input.kind)) throw conflict(`You already have the ${input.kind} role.`);
  const [open] = await db.select({ id: schema.applications.id }).from(schema.applications)
    .where(and(eq(schema.applications.userId, u.id), eq(schema.applications.kind, input.kind), eq(schema.applications.status, "pending"))).limit(1);
  if (open) throw conflict("You already have an application under consideration.");
  const [row] = await db.insert(schema.applications).values({ userId: u.id, ...input }).returning();
  await audit(req, u, "application.created", { type: "application", id: row.id }, undefined, { kind: input.kind });
  return ok({ application: row }, { status: 201 });
});
