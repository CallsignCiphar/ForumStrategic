import {apiPolicy,HSTS,secureTransport} from '../shared/security-headers';
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Native bindings and optional pg-native must be resolved by Node, never bundled for Edge.
  serverExternalPackages: ["@node-rs/argon2", "pg", "sharp"],
  // Preserve complete bodies for the documented 50 MB report upload; route limits still apply.
  experimental: { proxyClientMaxBodySize: "52mb" },
  transpilePackages: ["@psf/site-content"],
  // Archive/media are runtime volumes, copied or mounted explicitly by deploy/backend.Dockerfile.
  outputFileTracingExcludes: {
    "/**": ["../articles/**", "../media/**"],
  },
  async headers() {
    return [
      {source:"/v1/cards/verify/:path*",headers:[{key:"X-Robots-Tag",value:"noindex, nofollow, noarchive"},{key:"Cache-Control",value:"private, no-store, max-age=0"},{key:"Referrer-Policy",value:"no-referrer"}]},
      { source: "/:path*", headers: [{ key: "X-Content-Type-Options", value: "nosniff" },{key:"Content-Security-Policy",value:apiPolicy()},{key:"Referrer-Policy",value:"no-referrer"},{key:"Permissions-Policy",value:"camera=(), microphone=(), geolocation=()"},...secureTransport()?[{key:"Strict-Transport-Security",value:HSTS}]:[]] },
      {source:"/v1/admin/listings/export",headers:[{key:"Content-Security-Policy",value:apiPolicy(true)}]},
      {source:"/media/uploads/:path*",headers:[{key:"Content-Security-Policy",value:apiPolicy(true)}]},
      ...["/media/documents/:path*","/v1/files/:id/content","/v1/files/:id/preview"].map(source=>({source,headers:[{key:"Content-Security-Policy",value:apiPolicy(true)}]})),
    ];
  },
};

export default nextConfig;
