import { stagingMediaUrl } from "../../../shared/image-sources";

export const LEGACY_ORIGIN = "https://pakstrategic.com";

/** Public origin of this API, used to build absolute media URLs for web and mobile clients. */
export function apiUrl(path = "/"): string {
  const origin = (process.env.API_PUBLIC_URL || "http://localhost:4000").replace(/\/+$/, "");
  const endpoint = path.startsWith("/") ? path : `/${path}`;
  return stagingMediaUrl(endpoint) ?? origin + endpoint;
}

export function archiveUrlFor(slug: string): string {
  return `https://web.archive.org/web/2024/${LEGACY_ORIGIN}/${slug}/`;
}

/**
 * Legacy CMS account names mapped to public bylines. "Admin PSF" was the old
 * WordPress account; "PSF Desk" is a proposed display byline pending owner approval.
 */
export const bylineDisplay: Record<string, string> = {
  "Admin PSF": "PSF Desk",
  "https://pakstrategic.com/author/pkadmin/#author": "PSF Desk",
};
