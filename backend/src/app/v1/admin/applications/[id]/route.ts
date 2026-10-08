import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { audit } from "@/server/audit";
import { body, conflict, notFound, ok } from "@/server/http";
import { queueEmail } from "@/server/mail";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";

/** Approve (grants the role) or reject an application. */
export const POST = api<{ id: string }>(async (req, { params }) => {
  const u = await requireUser(req, "applications.review");
  const { decision, note } = await body(req, z.object({ decision: z.enum(["approved", "rejected"]), note: z.string().trim().max(2000).optional() }));
  const id = z.string().uuid().parse(params.id);
  const [a] = await db.select().from(schema.applications).where(eq(schema.applications.id, id)).limit(1);
  if (!a) throw notFound();
  if (a.status !== "pending") throw conflict("This application has already been decided.");
  if (a.userId === u.id) throw conflict("You can’t decide your own application.");
  await db.transaction(async (tx) => {
    await tx.update(schema.applications).set({ status: decision, decidedBy: u.id, decidedAt: new Date(), note: note ?? null }).where(and(eq(schema.applications.id, id), eq(schema.applications.status, "pending")));
    if (decision === "approved") await tx.insert(schema.userRoles).values({ userId: a.userId, role: a.kind, grantedBy: u.id }).onConflictDoNothing();
  });
  const [applicant] = await db.select().from(schema.users).where(eq(schema.users.id, a.userId));
  await queueEmail(applicant.email, "application_decision", `Your ${a.kind} application`,
    decision === "approved"
      ? `Hello ${applicant.name},\n\nWelcome — your application to join PSF as a ${a.kind} has been approved. Sign in to the Portal to get started.`
      : `Hello ${applicant.name},\n\nThank you for applying. We aren’t able to approve your ${a.kind} application at this time.${note ? `\n\nNote from the editors:\n${note}` : ""}`);
  await audit(req, u, `application.${decision}`, { type: "user", id: a.userId }, undefined, { kind: a.kind, note });
  return ok({ ok: true });
});
