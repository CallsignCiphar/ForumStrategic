import { normalizedEmail } from "./email-blocklist";
import type { AuthUser } from "./session";
import type { Permission } from "./permissions";

export const PEER_REVIEWED = new Set(["Research paper", "Policy brief", "Emerging Scholars"]);
export const contentFamily = (type: string) => PEER_REVIEWED.has(type) ? "research" : ["Report", "OSINT report"].includes(type) ? "reports" : "articles";
export function canReadAll(u: AuthUser, type: string) {
  return !u.permissions.has("research.review") && (u.permissions.has("pipeline.view") || u.permissions.has(`${contentFamily(type)}.view_all` as Permission));
}
/** Owner decision of 10 December 2026: an admin who holds the decision permissions keeps full authority over their own article or report. Research peer review is unaffected. The action's own permission is still checked. */
export function mayDecideOwn(u: AuthUser, type: string) {
  return !PEER_REVIEWED.has(type) && canReadAll(u, type);
}
export function isCoauthor(details: Record<string, unknown> | null | undefined, email: string, userId?: string) {
  const authors = Array.isArray(details?.coauthors) ? details.coauthors : [];
  return authors.some(a => a && typeof a === "object" && (!!userId && a.userId === userId || typeof a.email === "string" && normalizedEmail(a.email) === normalizedEmail(email)));
}
/** Only manuscript fields belong in a view that must not disclose authorship. */
export function blindMetadata(metadata: Record<string, unknown> | null | undefined) {
  if (!metadata) return null;
  const { type, title, abstract, areaTopic, areaSub, keywords } = metadata;
  const details = metadata.details as Record<string, unknown> | undefined;
  return { type, title, abstract, areaTopic, areaSub, keywords, details: details ? {
    paperType: details.paperType, referenceStyle: details.referenceStyle, references: details.references,
    manuscriptFileId: details.manuscriptFileId, supplementaryFileIds: details.supplementaryFileIds,
    responseToReviewers: details.responseToReviewers, responseFileId:details.responseFileId,
  } : {} };
}
