import type { NextConfig } from "next";
import {CARD_VERIFICATION_FONTS} from "./src/lib/card-verification-fonts";

import {imageApiOrigins,publicMediaCollections,stagingMediaOrigin} from '../shared/image-sources';
const apiOrigins=imageApiOrigins().map(origin=>new URL(origin));
const apiIsLocal=apiOrigins.some(o=>['localhost','127.0.0.1','::1'].includes(o.hostname));
const stagingMedia=stagingMediaOrigin();
const proxiedMedia=stagingMedia?publicMediaCollections:['publications','documents','pdf'];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Keep the development indicator from covering the mobile action bar during QA.
  devIndicators: false,
  // The API still enforces a per-purpose limit while streaming each private upload.
  experimental: { inlineCss:false, globalNotFound:true, proxyClientMaxBodySize: "52mb" },
  transpilePackages: ["@psf/editor", "@psf/site-content"],
  images: {
    minimumCacheTTL: 0,
    maximumRedirects: 0,
    maximumDiskCacheSize: 256 * 1024 * 1024,
    formats: ["image/avif", "image/webp"],
    qualities: [60, 72, 75, 80],
    // A compact set of widths keeps srcset markup small while covering phones to large desktops.
    deviceSizes: [320, 640, 768, 960, 1280, 1920, 2400],
    imageSizes: [96, 160, 256, 384],
    remotePatterns: [...apiOrigins.map((o) => ({
      protocol: o.protocol.replace(":", "") as "http" | "https",
      hostname: o.hostname,
      port: o.port,
      pathname: "/media/**",
    })), ...(stagingMedia ? [{protocol: 'https' as const, hostname: new URL(stagingMedia).hostname, pathname: '/api/media/**'}] : [])],
    // Only needed while the API runs on localhost during development.
    dangerouslyAllowLocalIP: apiIsLocal,
  },
  async rewrites() {
    const api = (process.env.API_URL || "http://localhost:4000").replace(/\/+$/, "");
    return [
      // Same-origin proxy to the backend so account cookies stay first-party.
      { source: "/api/v1/:path*", destination: `${api}/v1/:path*` },
      ...proxiedMedia.map(collection=>({source:`/api/media/${collection}/:path*`,destination:`${api}/media/${collection}/:path*`})),
      // Markdown twin of every article for LLMs and other machine readers.
      { source: "/articles/:slug([a-z0-9-]+).md", destination: "/articles/:slug/markdown" },
    ];
  },
  async headers() {
    return [
      ...CARD_VERIFICATION_FONTS.map(source=>({source,headers:[{key:"Cache-Control",value:"public, max-age=31536000, immutable"}]})),
      {
        source: "/:path*",
        headers: [
          // Keep the launch guard effective even when a route overrides metadata.
          ...(process.env.ALLOW_INDEXING === "true" ? [] : [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]),
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
