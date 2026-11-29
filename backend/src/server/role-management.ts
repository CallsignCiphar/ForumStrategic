import {securityPolicy,sessionPolicyActive,networkPolicyAllows} from "./platform-config";
import { accountIsAvailable } from "./account-state";
import { eq,sql } from "drizzle-orm";
import { db,schema } from "@/db/client";
import { accessFor } from "./access";
import type { Permission,Role } from "./permissions";
import { z } from "zod";
import { PLATFORM_PERMISSIONS, SUPER_ONLY, EXCLUSIVE_SUPER_PERMISSIONS, APPROVER_DENIED } from "./platform-permissions";
import { forbidden } from "./http";
import type { AuthUser } from "./session";
export const RoleInput = z.object({ name: z.string().trim().min(2).max(80), description: z.string().trim().max(500).default(""), permissions: z.array(z.enum(PLATFORM_PERMISSIONS)).min(1).max(PLATFORM_PERMISSIONS.length).transform(p => [...new Set(p)]), rank: z.number().int().min(1).max(4), color:z.enum(["green","blue","amber","red","slate","olive"]).default("green") }).strict();
export function mayConfigureRole(actor: AuthUser, role: Pick<z.infer<typeof RoleInput>,"rank"|"permissions">) {
  const superAdmin = actor.roles.includes("super_admin") || actor.platformRoles.some(r => r.key === "super_admin");
  if(role.permissions.some(p=>EXCLUSIVE_SUPER_PERMISSIONS.has(p)))throw forbidden("This capability is reserved to the Super Admin system role.");
  if (role.rank >= actor.rank) throw forbidden("A role must be ranked below your own account.");
  if (role.permissions.includes("users.impersonate_view")) throw forbidden("Read-only impersonation is not enabled.");
  if (role.permissions.some(p => SUPER_ONLY.has(p)) && !superAdmin) throw forbidden("Only a Super Admin can configure these permissions.");
  if (!superAdmin && role.permissions.some(p => !actor.permissions.has(p))) throw forbidden("You cannot grant permissions you do not hold.");
  if (role.permissions.includes("research.review") && role.permissions.some(p => APPROVER_DENIED.has(p))) throw forbidden("An Approver cannot hold permissions that reveal author identities or decide their own reviews.");
}

/** Serialise changes to role assignments and re-check the actor after waiting. */
export async function lockRoleManagement(tx:Parameters<Parameters<typeof db.transaction>[0]>[0],actor:AuthUser,permission:Permission){
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
  const [user]=await tx.select().from(schema.users).where(eq(schema.users.id,actor.id));
  const [session]=await tx.select().from(schema.sessions).where(eq(schema.sessions.id,actor.sessionId));
  const now=new Date();
  if(!user||!accountIsAvailable(user)||!session||session.revokedAt||session.expiresAt<=now||session.idleExpiresAt<=now)throw forbidden("Your access has changed. Sign in again.");
  const rows=await tx.select({role:schema.userRoles.role}).from(schema.userRoles).where(eq(schema.userRoles.userId,actor.id));
  const roles=["reader",...rows.map(r=>r.role)] as Role[];
  const current=await accessFor(actor.id,roles,tx);
  const policy=await securityPolicy(tx);if(!sessionPolicyActive(session,current.staff,policy)||!networkPolicyAllows(actor.requestIp||"unknown",!!actor.adminRequest,policy))throw forbidden("Your security policy has changed. Sign in again from an allowed network.");
  if(user.mfaRecoveryReceiptHash||!current.permissions.has(permission)||current.mfaRequired&&!user.mfaEnabled||user.mfaEnabled&&!session.mfaPassed)throw forbidden("Your access has changed. Sign in again.");
  return {...actor,...current,roles,email:user.email,name:user.name,status:user.status,emailVerified:!!user.emailVerifiedAt,mfaEnabled:user.mfaEnabled,mfaPassed:session.mfaPassed,mfaResetRequired:user.mfaResetRequired,mfaRecoveryPending:!!user.mfaRecoveryReceiptHash};
}
