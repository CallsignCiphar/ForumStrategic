import { NextResponse, type NextRequest } from "next/server";

/**
 * Two public hosts, one app:
 *   forumstrategic.com           redirects to www
 *   www.forumstrategic.com       main site; /research/* redirects to the research host
 *   research.forumstrategic.com  PSF Research; /x is served from app/research/x, anything else goes to the main site
 * Without NEXT_PUBLIC_RESEARCH_URL (plain local development) research simply lives under /research.
 */
const RESEARCH = (process.env.NEXT_PUBLIC_RESEARCH_URL || "").replace(/\/+$/, "");
const SITE = (process.env.SITE_URL || "").replace(/\/+$/, "");
/** First path segments that exist under app/research. */
const RESEARCH_ROUTES = new Set(["", "library", "papers", "calls", "guidelines", "scholars", "saved", "robots.txt", "sitemap.xml"]);
/** Served identically on both hosts (assets, API proxy, icons). */
const SHARED = /^\/(_next|api|brand|images|icon\.png|favicon\.ico|apple-icon)(\/|$)/;

const strip = (p: string) => p.slice("/research".length) || "/";

export function proxy(req: NextRequest) {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  const { pathname, search } = req.nextUrl;
  // Bare domain → www (forumstrategic.com → www.forumstrategic.com), done here so it never touches other subdomains.
  if (SITE) {
    const siteHost = new URL(SITE).host;
    if (siteHost.startsWith("www.") && host === siteHost.slice(4)) return NextResponse.redirect(new URL(pathname + search, SITE), 308);
  }
  if (!RESEARCH) return NextResponse.next();
  const researchHost = new URL(RESEARCH).host;
  const underResearch = pathname === "/research" || pathname.startsWith("/research/");

  if (host === researchHost) {
    if (SHARED.test(pathname)) return NextResponse.next();
    if (underResearch) return NextResponse.redirect(new URL(strip(pathname) + search, RESEARCH), 308);
    if (RESEARCH_ROUTES.has(pathname.split("/")[1] ?? "")) {
      const url = req.nextUrl.clone();
      url.pathname = "/research" + (pathname === "/" ? "" : pathname);
      return NextResponse.rewrite(url);
    }
    // Main-site pages (articles, topics, atlas…) are never served from the research host.
    if (SITE) return NextResponse.redirect(new URL(pathname + search, SITE), 308);
    return NextResponse.next();
  }

  if (underResearch) return NextResponse.redirect(new URL(strip(pathname) + search, RESEARCH), 308);
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
