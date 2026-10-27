import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Preserve complete bodies for the documented 50 MB report upload; route limits still apply.
  experimental: { proxyClientMaxBodySize: "52mb" },
  async redirects(){return [{source:'/moderation/posts',destination:(process.env.NEXT_PUBLIC_SITE_URL||'http://localhost:3001').replace(/\/$/,'')+'/admin/articles?status=published',permanent:false}];},
  async rewrites() {
    const api = (process.env.API_URL || "http://localhost:4000").replace(/\/+$/, "");
    // Same-origin proxy to the backend: the session cookie is first-party to the Portal.
    return [{ source: "/api/v1/:path*", destination: `${api}/v1/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // The portal is private: never indexed, never framed.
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
