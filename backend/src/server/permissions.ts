import type { PlatformPermission } from "./platform-permissions";
export const ROLES = ["reader", "contributor", "reviewer", "editor", "moderator", "admin", "super_admin"] as const;
export type Role = (typeof ROLES)[number];

/** Rank decides who may act on whom: staff can only manage accounts ranked below them. */
export const RANK: Record<Role, number> = { reader: 0, contributor: 1, reviewer: 1, editor: 2, moderator: 3, admin: 4, super_admin: 5 };
export const STAFF: Role[] = ["editor", "moderator", "admin", "super_admin"];

export type Permission = PlatformPermission
  | "account.self" | "content.report" | "library.save"
  | "submission.create" | "submission.own"
  | "review.perform"
  | "pipeline.view" | "pipeline.desk" | "pipeline.assign" | "pipeline.recommend"
  | "pipeline.approve" | "pipeline.publish"
  | "posts.edit" | "posts.moderate" | "posts.delete" | "posts.purge"
  | "cms.access" | "posts.create" | "posts.publish" | "media.manage"
  | "reports.handle"
  | "applications.review"
  | "atlas.edit" | "newsroom.create" | "newsroom.edit" | "newsroom.publish" | "newsroom.delete"
  | "users.view" | "users.suspend" | "users.ban" | "users.roles" | "users.delete" | "users.sessions"
  | "audit.view" | "stats.view";

const READER: Permission[] = ["account.self", "content.report", "library.save"];
const GRANTS: Record<Role, Permission[]> = {
  reader: READER,
  contributor: [...READER, "submission.create", "submission.own"],
  reviewer: [...READER, "review.perform"],
  editor: [...READER, "submission.create", "submission.own", "pipeline.view", "pipeline.desk", "pipeline.assign", "pipeline.recommend", "posts.edit", "atlas.edit", "newsroom.create", "newsroom.edit", "newsroom.publish", "stats.view", "users.view",
    "cms.access", "posts.create", "posts.publish", "media.manage"],
  moderator: [...READER, "pipeline.view", "pipeline.approve", "pipeline.publish", "posts.edit", "posts.moderate", "posts.delete", "reports.handle",
    "cms.access", "posts.create", "posts.publish", "media.manage", "applications.review", "users.view", "users.suspend", "users.sessions", "stats.view", "audit.view"],
  admin: [], // filled below
  super_admin: [],
};
GRANTS.admin = [...new Set<Permission>([...GRANTS.editor, ...GRANTS.moderator, "newsroom.delete", "users.ban", "users.roles", "audit.view"])];
GRANTS.super_admin = [...new Set<Permission>([...GRANTS.admin, "posts.purge", "users.delete"])];

export function permissionsFor(roles: Role[]): Set<Permission> {
  return new Set(roles.flatMap((r) => GRANTS[r] ?? []));
}
export const topRank = (roles: Role[]) => Math.max(0, ...roles.map((r) => RANK[r]));
export const isStaff = (roles: Role[]) => roles.some((r) => STAFF.includes(r));

/** Highest role an actor may grant: admins up to moderator, super admins up to admin. */
export function canGrant(actor: Role[], role: Role) {
  if (role === "super_admin") return false; // only via CLI
  if (actor.includes("super_admin")) return true;
  if (actor.includes("admin")) return RANK[role] <= RANK.moderator;
  return false;
}
