import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { api } from "@/server/route";
import { body, notFound, ok } from "@/server/http";
import { requireUser } from "@/server/session";
import { lockAccount } from "@/server/account-security";
import { readConfig } from "@/server/platform-config";
import { audit } from "@/server/audit";
import { sha256 } from "@/server/crypto";
import { accountSecurityRevision, clearTrustedDeviceCookie, revokeTrustedDevices, trustedDeviceToken } from "@/server/trusted-devices";

export const GET = api(async req => {
  const actor = await requireUser(req), token = trustedDeviceToken(req);
  const result = await db.transaction(async tx => {
    const user = await lockAccount(tx, actor), policy = (await readConfig("security", tx)).value;
    const rows = await tx.select().from(schema.trustedDevices).where(and(
      eq(schema.trustedDevices.userId, actor.id), eq(schema.trustedDevices.securityRevision, accountSecurityRevision(user)),
      isNull(schema.trustedDevices.revokedAt), gt(schema.trustedDevices.expiresAt, new Date()),
      gt(schema.trustedDevices.createdAt, new Date(Date.now() - policy.trustedDeviceDays * 86400000)),
    )).orderBy(desc(schema.trustedDevices.createdAt));
    return { trustedDeviceDays: policy.trustedDeviceDays, devices: rows.map(row => ({
      id: row.id, label: row.label, createdAt: row.createdAt, lastUsedAt: row.lastUsedAt,
      expiresAt: new Date(Math.min(row.expiresAt.getTime(), row.createdAt.getTime() + policy.trustedDeviceDays * 86400000)),
      current: !!token && row.tokenHash === sha256(token),
    })) };
  });
  await requireUser(req);
  return ok(result);
});
const Input = z.union([z.object({ id: z.uuid() }).strict(), z.object({ all: z.literal(true) }).strict()]);
export const POST = api(async req => {
  const actor = await requireUser(req), input = await body(req, Input);
  const clearCookie = await db.transaction(async tx => {
    await lockAccount(tx, actor);
    let current = "all" in input;
    if ("id" in input) {
      const [row] = await tx.select({ id: schema.trustedDevices.id, tokenHash: schema.trustedDevices.tokenHash }).from(schema.trustedDevices)
        .where(and(eq(schema.trustedDevices.id, input.id), eq(schema.trustedDevices.userId, actor.id)));
      if (!row) throw notFound("Trusted device not found.");
      const token = trustedDeviceToken(req);
      current = !!token && row.tokenHash === sha256(token);
    }
    const count = await revokeTrustedDevices(tx, actor.id, "id" in input ? input.id : undefined);
    await audit(req, actor, "auth.trusted_devices_revoked", { type: "user", id: actor.id }, undefined, { count }, tx);
    return current;
  });
  return ok({ ok: true }, clearCookie ? { headers: { "Set-Cookie": clearTrustedDeviceCookie() } } : {});
});
