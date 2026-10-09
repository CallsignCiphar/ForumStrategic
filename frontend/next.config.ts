import type { NextConfig } from "next";

// Images come back from the API with its PUBLIC origin; the server may reach the API on a private one.
const apiOrigins = [...new Set([process.env.NEXT_PUBLIC_API_URL, process.env.API_PUBLIC_URL, process.env.API_URL, "http://localhost:4000"].filter(Boolean) as string[])].map((u) => new URL(u));
const apiIsLocal = apiOrigins.some((o) => ["localhost", "127.0.0.1", "::1"].includes(o.hostname));

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [72, 75, 80],
    // A compact set of widths keeps srcset markup small while covering phones to large desktops.
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [96, 160, 256, 384],
    remotePatterns: apiOrigins.map((o) => ({
      protocol: o.protocol.replace(":", "") as "http" | "https",
      hostname: o.hostname,
      port: o.port,
      pathname: "/**",
    })),
    // Only needed while the API runs on localhost during development.
    dangerouslyAllowLocalIP: apiIsLocal,
  },
  async rewrites() {
    const api = (process.env.API_URL || "http://localhost:4000").replace(/\/+$/, "");
    return [
      // Same-origin proxy to the backend so account cookies stay first-party.
      { source: "/api/v1/:path*", destination: `${api}/v1/:path*` },
      // Markdown twin of every article for LLMs and other machine readers.
      { source: "/articles/:slug([a-z0-9-]+).md", destination: "/articles/:slug/markdown" },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Keep the launch guard effective even when a route overrides metadata.
          ...(process.env.ALLOW_INDEXING === "true" ? [] : [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]),
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
