/** Fixed capabilities from FRD 5.3. Unknown permissions are never accepted. */
export const PLATFORM_PERMISSIONS = [
  "dashboard.view",
  "analytics.view",
  "analytics.export",
  "users.view",
  "users.create",
  "users.edit",
  "users.change_email",
  "users.assign_roles",
  "users.deactivate",
  "users.delete",
  "users.soft_delete",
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
  "articles.write_direct",
  "reports.submit",
  "reports.view_all",
  "reports.edit_any",
  "reports.decide",
  "reports.publish",
  "reports.delete",
  "reports.deactivate",
  "reports.hard_delete",
  "reports.write_direct",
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
  "gallery.write_direct",
  "gallery.view_all",
  "gallery.edit_any",
  "gallery.deactivate",
  "gallery.decide",
  "gallery.publish",
  "gallery.delete",
  "gallery.hard_delete",
  "newsroom.manage",
  "newsroom.deactivate",
  "newsroom.hard_delete",
  "factchecks.manage",
  "factchecks.delete",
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
  "settings.manage",
  "settings.modules",
  "settings.maintenance"
] as const;
export type PlatformPermission = (typeof PLATFORM_PERMISSIONS)[number];
export const ADMIN_PERMISSIONS = new Set<PlatformPermission>(PLATFORM_PERMISSIONS.filter((p) => !["articles.submit", "reports.submit", "research.submit", "research.review", "gallery.submit"].includes(p)));
export const SUPER_ONLY = new Set<PlatformPermission>(["roles.view","roles.manage", "logs.view", "logs.export", "settings.manage", "settings.modules", "settings.maintenance"]);
export const EXCLUSIVE_SUPER_PERMISSIONS = new Set<PlatformPermission>(["roles.view","roles.manage","settings.maintenance"]);
export const APPROVER_DENIED = new Set<PlatformPermission>(["research.see_identities", "research.view_all", "research.screen", "research.assign", "research.final_decide", "research.publish"]);
const EDITOR_PERMISSIONS:PlatformPermission[] = ["dashboard.view", "analytics.view", "articles.submit", "reports.submit", "research.submit", "articles.view_all", "articles.edit_any", "articles.decide", "articles.publish", "reports.view_all", "reports.edit_any", "reports.decide", "reports.publish", "research.view_all", "research.screen", "research.assign", "research.see_identities", "gallery.view_all", "gallery.edit_any", "gallery.decide", "gallery.publish", "gallery.delete", "newsroom.manage", "featured.manage", "taxonomy.manage", "globe.manage", "cms.edit", "cms.publish", "media.manage", "users.view"];
export const isRetiredSystemRole = (key:string) => key === "approver";
export const SYSTEM_ROLE_GRANTS: Record<string, {name: string; rank: number; permissions: PlatformPermission[]}> = {
  super_admin: { name: "Super Admin", rank: 5, permissions: [...PLATFORM_PERMISSIONS].filter(p => p !== "users.impersonate_view" && p !== "research.review") },
  admin: { name: "Admin", rank: 4, permissions: PLATFORM_PERMISSIONS.filter(p => !SUPER_ONLY.has(p) && p !== "users.impersonate_view" && p !== "research.review") },
  editor: { name: "Editor", rank: 2, permissions: EDITOR_PERMISSIONS },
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
      : role === "editor" ? SYSTEM_ROLE_GRANTS.editor.permissions
      : role === "moderator" ? ["dashboard.view", "analytics.view", "articles.view_all", "articles.decide", "articles.publish", "articles.delete", "reports.view_all", "reports.decide", "reports.publish", "reports.delete", "research.view_all", "research.final_decide", "research.publish", "research.see_identities", "applications.view", "applications.decide", "users.view", "users.deactivate", "inbox.view", "inbox.manage"] : [];
    for (const p of list) grants.add(p);
  }
  // A reviewer cannot gain access to anonymous authors through a second editorial role.
  if (grants.has("research.review")) for (const p of APPROVER_DENIED) grants.delete(p);
  return projectCompatiblePermissions([...grants]);
}

function projectCompatiblePermissions(grants:PlatformPermission[]){
  const effective=new Set(grants);
  // Existing grants retain the actions they authorized before these capabilities were named.
  for(const [original,capability] of [
    ["gallery.edit_any","gallery.deactivate"],
    ["users.edit","users.change_email"],
    ["users.delete","users.soft_delete"],
  ] as const) if(effective.has(original))effective.add(capability);
  return [...effective];
}

/** Older saved roles can retain retired role-management bits. Project them exactly as authentication does. */
export function effectiveRolePermissions(key:string,permissions:readonly string[]):PlatformPermission[]{
  const current=permissions.filter((p):p is PlatformPermission=>(PLATFORM_PERMISSIONS as readonly string[]).includes(p));
  const grants=current.filter(p=>key==='super_admin'||!EXCLUSIVE_SUPER_PERMISSIONS.has(p));
  if(key==='super_admin'&&grants.includes("settings.manage"))grants.push("settings.modules","settings.maintenance");
  return projectCompatiblePermissions(grants);
}
