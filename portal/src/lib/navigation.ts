/** Only the Portal and configured PSF public hosts may receive a sign-in redirect. */
export function safeReturnTo(raw: string | null, portalOrigin: string, siteOrigin: string) {
  if (!raw || /[\\\u0000-\u0020]/.test(raw)) return "/dashboard";
  try {
    const portal = new URL(portalOrigin);
    const site = new URL(siteOrigin);
    const research = new URL(site);
    research.hostname = "research." + site.hostname.replace(/^www\./, "");
    const target = new URL(raw, portal);
    if (!["http:", "https:"].includes(target.protocol) || target.username || target.password) return "/dashboard";
    if (![portal.origin, site.origin, research.origin].includes(target.origin)) return "/dashboard";
    if (target.origin === portal.origin) {
      if (/^\/(login|signup)(\/|$)/.test(target.pathname)) return "/dashboard";
      return target.pathname + target.search + target.hash;
    }
    return target.href;
  } catch { return "/dashboard"; }
}
