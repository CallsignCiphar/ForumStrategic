import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Article data lives in ../articles; include it when bundling for deployment.
  outputFileTracingIncludes: {
    "/**": ["../articles/**/*.json", "../articles/**/*.{jpg,jpeg,png,webp,gif}"],
  },
  async headers() {
    return [
      { source: "/:path*", headers: [{ key: "X-Content-Type-Options", value: "nosniff" }] },
    ];
  },
};

export default nextConfig;
