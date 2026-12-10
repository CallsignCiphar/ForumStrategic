import {securityPolicy} from "./platform-config";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { permissionsFor, topRank, type Permission, type Role } from "./permissions";
import { ADMIN_PERMISSIONS, APPROVER_DENIED, legacyPlatformPermissions, effectiveRolePermissions, type PlatformPermission } from "./platform-permissions";

/** No cache: revocations apply on the very next authenticated request. */
export async function accessFor(userId: string, legacyRoles: Role[], executor: Pick<typeof db,"select"> = db) {
  const roles = await executor.select({ id: schema.platformRoles.id, key: schema.platformRoles.key, name: schema.platformRoles.name, color:schema.platformRoles.color, permissions: schema.platformRoles.permissions, rank: schema.platformRoles.rank })
    .from(schema.platformRoleGrants).innerJoin(schema.platformRoles, eq(schema.platformRoles.id, schema.platformRoleGrants.roleId)).where(eq(schema.platformRoleGrants.userId, userId));
  const [account]=await executor.select({mfaResetRequired:schema.users.mfaResetRequired,mfaRequiredByAdmin:schema.users.mfaRequiredByAdmin}).from(schema.users).where(eq(schema.users.id,userId));
  const permissions = permissionsFor(legacyRoles);
  for (const p of legacyPlatformPermissions(legacyRoles)) permissions.add(p);
  for (const role of roles) for (const p of effectiveRolePermissions(role.key,role.permissions)) permissions.add(p);
  if (["articles.submit", "reports.submit", "research.submit", "articles.write_direct", "reports.write_direct"].some(p => permissions.has(p as Permission))) { permissions.add("submission.create"); permissions.add("submission.own"); }
  if (permissions.has("research.review")) {
    permissions.add("review.perform");
    for (const p of APPROVER_DENIED) permissions.delete(p);
    for (const p of ["pipeline.view", "pipeline.desk", "pipeline.assign", "pipeline.recommend", "pipeline.approve", "pipeline.publish"] as Permission[]) permissions.delete(p);
  }
  const staff = [...permissions].some(p => ADMIN_PERMISSIONS.has(p as PlatformPermission));
  const policy=await securityPolicy(executor),extraMfa=policy.additionalMfaRoleKeys.some(k=>(legacyRoles as string[]).includes(k)||roles.some(r=>r.key===k));
  return { permissions, platformRoles: roles.map(({ permissions: _p, ...r }) => r), rank: Math.max(topRank(legacyRoles), ...roles.map(r => r.rank)), mfaRequired: staff || permissions.has("research.review") || !!account?.mfaResetRequired || !!account?.mfaRequiredByAdmin || extraMfa, staff };
}
