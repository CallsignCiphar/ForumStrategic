import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Preserve complete bodies for the documented 50 MB report upload; route limits still apply.
  experimental: { proxyClientMaxBodySize: "52mb" },
  transpilePackages: ["@psf/editor"],
  async rewrites() {
    const api = (process.env.API_URL || "http://localhost:4000").replace(/\/+$/, "");
    // Same-origin proxy to the backend: the session cookie stays first-party to the CMS.
    return [{ source: "/api/v1/:path*", destination: `${api}/v1/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Staff-only tool: never indexed, never framed, no referrer leakage.
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
