import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import { type AccountTransaction, lockAccount } from "./account-security";
import { accountSecurityRevision } from "./trusted-devices";
import { isSuperAdmin } from "./publication-authors";
import { forbidden } from "./http";
import { randomToken, sha256 } from "./crypto";
import { bad, HttpError } from "./http";
import { verifyPassword } from "./password";
import { verifyFreshTotp } from "./fresh-totp";
import { audit } from "./audit";
import { lockRoleManagement } from "./role-management";
import type { AuthUser } from "./session";

export const ReauthenticationAction = z.enum([
  "settings:maintenance", "settings:security",
  "settings:integrations:YOUTUBE", "settings:integrations:GOOGLE_ANALYTICS", "settings:integrations:CLOUDFLARE", "settings:integrations:NEWSLETTER",
  "bulk-hard-delete:articles", "bulk-hard-delete:reports", "bulk-hard-delete:research",
  "bulk-hard-delete:gallery", "bulk-hard-delete:newsroom", "bulk-hard-delete:ads", "bulk-hard-delete:cms",
]);
export type SensitiveAction = z.infer<typeof ReauthenticationAction>;
export const ReauthenticationInput = z.object({
  password: z.string().min(1).max(128), code: z.string().trim().regex(/^\d{6}$/), action: ReauthenticationAction,
}).strict();

export async function createReauthentication(req: Request, actor: AuthUser, input: z.infer<typeof ReauthenticationInput>) {
  return db.transaction(async tx => {
    const current = await lockRoleManagement(tx, actor, "account.self");
    const permission = input.action.startsWith("settings:") ? "settings.manage" : input.action.replace("bulk-hard-delete:", "") + ".hard_delete";
    if (!new Set<string>(current.permissions).has(permission) || input.action.startsWith("settings:") && !isSuperAdmin(current)) throw forbidden();
    const user = await lockAccount(tx, current);
    if (!user.mfaEnabled || !user.mfaSecret || !await verifyPassword(user.passwordHash, input.password) ||
      !await verifyFreshTotp(user.id, user.mfaSecret, input.code, tx)) {
      throw bad("Check your password and enter a fresh authenticator code. A code can only be used once; wait for the next code if needed.", "code");
    }
    const token = randomToken(), expiresAt = new Date(Date.now() + 5 * 60000);
    await tx.insert(schema.reauthentications).values({ userId: user.id, sessionId: actor.sessionId,
      tokenHash: sha256(token), securityRevision: accountSecurityRevision(user), action: input.action, expiresAt });
    await audit(req, current, "auth.sensitive_action_verified", { type: "user", id: user.id }, undefined,
      { action: input.action, expiresAt: expiresAt.toISOString() }, tx);
    return { token, expiresAt };
  });
}

/** Call inside the action transaction, after its current permission/rank/version checks. */
export async function consumeReauthentication(tx: AccountTransaction, req: Request, actor: AuthUser, action: SensitiveAction) {
  const token = req.headers.get("x-psf-reauth");
  const unavailable = () => new HttpError(403, "reauth_required", "Verify your password and a fresh two-factor code to continue.");
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw unavailable();
  const user = await lockAccount(tx, actor);
  const [proof] = await tx.update(schema.reauthentications).set({ usedAt: new Date() }).where(and(
    eq(schema.reauthentications.tokenHash, sha256(token)), eq(schema.reauthentications.userId, user.id),
    eq(schema.reauthentications.sessionId, actor.sessionId), eq(schema.reauthentications.action, action),
    eq(schema.reauthentications.securityRevision, accountSecurityRevision(user)),
    gt(schema.reauthentications.expiresAt, new Date()), isNull(schema.reauthentications.usedAt),
  )).returning({ id: schema.reauthentications.id });
  if (!proof) throw unavailable();
}
