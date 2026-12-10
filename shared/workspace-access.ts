/** Workspace entry is permission-based. Account/application access alone does not activate the portal. */
const CONTRIBUTOR=new Set(['articles.submit','reports.submit','research.submit','research.review','gallery.submit']);
const ADMIN=/^(dashboard|analytics|users|applications|roles|newsroom|factchecks|featured|taxonomy|globe|ads|inbox|cards|cms|navigation|media|logs|settings)\.|^(articles|reports|research|gallery)\.(view_all|edit_any|decide|publish|delete|screen|assign|final_decide|see_identities|hard_delete|write_direct)$/;
export const hasContributorWorkspacePermissions=(permissions:Iterable<string>)=>[...permissions].some(value=>CONTRIBUTOR.has(value));
export const hasAdminWorkspacePermissions=(permissions:Iterable<string>)=>[...permissions].some(value=>ADMIN.test(value));
export const hasWorkspacePermissions=(permissions:Iterable<string>)=>hasContributorWorkspacePermissions(permissions)||hasAdminWorkspacePermissions(permissions);
