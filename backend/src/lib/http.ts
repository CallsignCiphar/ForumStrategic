import type { ApiError } from "@psf/contracts";

const allowedOrigins = (process.env.CORS_ORIGINS || "http://localhost:3001,http://localhost:3000")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export function corsHeaders(req: Request, methods = "GET, OPTIONS"): Record<string, string> {
  const origin = req.headers.get("origin");
  // Read endpoints are public. Write endpoints only answer allow-listed origins.
  const allow = methods.includes("POST") ? (origin && allowedOrigins.includes(origin) ? origin : allowedOrigins[0]) : "*";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function json<T>(req: Request, body: T, init: { status?: number; maxAge?: number; methods?: string } = {}) {
  const { status = 200, maxAge = 300, methods } = init;
  return Response.json(body, {
    status,
    headers: {
      ...corsHeaders(req, methods),
      "Cache-Control": status === 200 && maxAge > 0 ? `public, s-maxage=${maxAge}, stale-while-revalidate=${maxAge * 12}` : "no-store",
    },
  });
}

export function error(req: Request, status: number, code: string, message: string, field?: string, methods?: string) {
  const body: ApiError = { error: { code, message, ...(field ? { field } : {}) } };
  return json(req, body, { status, methods });
}

export function preflight(req: Request, methods = "GET, OPTIONS") {
  return new Response(null, { status: 204, headers: corsHeaders(req, methods) });
}

export function intParam(v: string | null, def: number, min: number, max: number) {
  const n = Number.parseInt(v ?? "", 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
}
