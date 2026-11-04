/** Fixed capabilities from FRD 5.3. Unknown permissions are never accepted. */
export const PLATFORM_PERMISSIONS = [
  "dashboard.view",
  "analytics.view",
  "analytics.export",
  "users.view",
  "users.create",
  "users.edit",
  "users.assign_roles",
  "users.deactivate",
  "users.delete",
  "users.ban",
  "users.view_ip",
  "users.impersonate_view",
  "applications.view",
  "applications.decide",
  "applications.reject_permanent",
  "roles.view",
  "roles.manage",
  "articles.submit",
  "articles.view_all",
  "articles.edit_any",
  "articles.decide",
  "articles.publish",
  "articles.delete",
  "articles.deactivate",
  "articles.hard_delete",
  "reports.submit",
  "reports.view_all",
  "reports.edit_any",
  "reports.decide",
  "reports.publish",
  "reports.delete",
  "reports.deactivate",
  "reports.hard_delete",
  "research.submit",
  "research.review",
  "research.view_all",
  "research.screen",
  "research.assign",
  "research.final_decide",
  "research.publish",
  "research.delete",
  "research.deactivate",
  "research.hard_delete",
  "research.see_identities",
  "gallery.submit",
  "gallery.view_all",
  "gallery.edit_any",
  "gallery.decide",
  "gallery.publish",
  "gallery.delete",
  "gallery.hard_delete",
  "newsroom.manage",
  "newsroom.deactivate",
  "newsroom.hard_delete",
  "featured.manage",
  "taxonomy.manage",
  "globe.manage",
  "ads.view",
  "ads.manage",
  "ads.deactivate",
  "ads.delete",
  "ads.hard_delete",
  "ads.export",
  "inbox.view",
  "inbox.manage",
  "cards.view",
  "cards.manage",
  "cms.edit",
  "cms.publish",
  "cms.deactivate",
  "cms.delete",
  "cms.hard_delete",
  "navigation.manage",
  "media.manage",
  "logs.view",
  "logs.export",
  "settings.manage"
] as const;
export type PlatformPermission = (typeof PLATFORM_PERMISSIONS)[number];
export const ADMIN_PERMISSIONS = new Set<PlatformPermission>(PLATFORM_PERMISSIONS.filter((p) => !["articles.submit", "reports.submit", "research.submit", "research.review", "gallery.submit"].includes(p)));
export const SUPER_ONLY = new Set<PlatformPermission>(["roles.view","roles.manage", "logs.view", "logs.export", "settings.manage"]);
export const APPROVER_DENIED = new Set<PlatformPermission>(["research.see_identities", "research.view_all", "research.screen", "research.assign", "research.final_decide", "research.publish"]);
export const SYSTEM_ROLE_GRANTS: Record<string, {name: string; rank: number; permissions: PlatformPermission[]}> = {
  super_admin: { name: "Super Admin", rank: 5, permissions: [...PLATFORM_PERMISSIONS].filter(p => p !== "users.impersonate_view" && p !== "research.review") },
  admin: { name: "Admin", rank: 4, permissions: PLATFORM_PERMISSIONS.filter(p => !SUPER_ONLY.has(p) && p !== "users.impersonate_view" && p !== "research.review") },
  photographer: {name:"Photographer",rank:1,permissions:["gallery.submit"]},
  article_writer: { name: "Article Writer", rank: 1, permissions: ["articles.submit", "reports.submit"] },
  research_writer: { name: "Research Writer", rank: 1, permissions: ["research.submit", "reports.submit"] },
  academic_reviewer: { name:"Reviewer (academic)",rank:1,permissions:["research.review"] },
  psf_reviewer: { name:"Reviewer (PSF)",rank:1,permissions:["research.review"] },
  approver: { name: "Approver", rank: 1, permissions: ["research.review", "articles.submit", "reports.submit"] },
  expert: { name: "Expert", rank: 1, permissions: ["articles.submit", "reports.submit"] },
};
/** Existing accounts retain their access while new routes use the finer permission model. */
export function legacyPlatformPermissions(roles: string[]): PlatformPermission[] {
  const grants = new Set<PlatformPermission>();
  for (const role of roles) {
    const list: PlatformPermission[] = role === "super_admin" ? SYSTEM_ROLE_GRANTS.super_admin.permissions
      : role === "admin" ? SYSTEM_ROLE_GRANTS.admin.permissions
      : role === "contributor" ? ["articles.submit", "reports.submit", "research.submit"]
      : role === "reviewer" ? SYSTEM_ROLE_GRANTS.approver.permissions
      : role === "editor" ? ["dashboard.view", "analytics.view", "articles.submit", "reports.submit", "research.submit", "articles.view_all", "articles.edit_any", "articles.decide", "articles.publish", "reports.view_all", "reports.edit_any", "reports.decide", "reports.publish", "research.view_all", "research.screen", "research.assign", "research.see_identities", "gallery.view_all", "gallery.edit_any", "gallery.decide", "gallery.publish", "gallery.delete", "newsroom.manage", "featured.manage", "taxonomy.manage", "globe.manage", "cms.edit", "cms.publish", "media.manage", "users.view"]
      : role === "moderator" ? ["dashboard.view", "analytics.view", "articles.view_all", "articles.decide", "articles.publish", "articles.delete", "reports.view_all", "reports.decide", "reports.publish", "reports.delete", "research.view_all", "research.final_decide", "research.publish", "research.see_identities", "applications.view", "applications.decide", "users.view", "users.deactivate", "inbox.view", "inbox.manage"] : [];
    for (const p of list) grants.add(p);
  }
  // A reviewer cannot gain access to anonymous authors through a second editorial role.
  if (grants.has("research.review")) for (const p of APPROVER_DENIED) grants.delete(p);
  return [...grants];
}

/** Older saved roles can retain retired role-management bits. Project them exactly as authentication does. */
export function effectiveRolePermissions(key:string,permissions:readonly string[]):PlatformPermission[]{return permissions.filter((p):p is PlatformPermission=>(PLATFORM_PERMISSIONS as readonly string[]).includes(p)&&(!['roles.view','roles.manage'].includes(p)||key==='super_admin'));}
