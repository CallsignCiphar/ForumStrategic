import { ZodError, type ZodType } from "zod";

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string, public field?: string, public retryAfter?:number) { super(message); }
}
export const bad = (message: string, field?: string) => new HttpError(400, "bad_request", message, field);
export const unauthorized = (message = "Please sign in.") => new HttpError(401, "unauthorized", message);
export const forbidden = (message = "You don’t have permission to do that.",field?:string) => new HttpError(403, "forbidden", message,field);
export const notFound = (message = "Not found.") => new HttpError(404, "not_found", message);
export const conflict = (message: string, field?: string) => new HttpError(409, "conflict", message, field);
export const tooMany = (message = "Too many attempts. Please wait and try again.") => new HttpError(429, "rate_limited", message);

const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Cross-Origin-Resource-Policy": "same-site",
};

export function ok(body: unknown, init: { status?: number; headers?: Record<string, string> } = {}) {
  return Response.json(body, { status: init.status ?? 200, headers: { ...SECURITY_HEADERS, ...init.headers } });
}

function validationMessage(issue: ZodError["issues"][number] | undefined) {
  if (!issue) return "Check the value and try again.";
  if (issue.code === "too_small" && issue.origin === "string" && issue.message.startsWith("Too small: expected"))
    return `Enter at least ${issue.minimum} characters.`;
  if (issue.code === "too_big" && issue.origin === "string" && issue.message.startsWith("Too big: expected"))
    return `Use ${issue.maximum} characters or fewer.`;
  if (issue.code === "invalid_format" && issue.format === "regex" && issue.message.includes("must match pattern"))
    return "Check the format and try again.";
  return issue.message;
}

export function errorResponse(e: unknown) {
  if (e instanceof HttpError) {
    return ok({ error: { code: e.code, message: e.message, ...(e.field ? { field: e.field } : {}) } }, { status: e.status, ...(e.code==="maintenance"?{headers:{"Retry-After":String(e.retryAfter||60),"X-Robots-Tag":"noindex, nofollow"}}:{}) });
  }
  if (e instanceof ZodError) {
    const i = e.issues[0];
    return ok({ error: { code: "invalid", message: validationMessage(i), field: i?.path.join(".") } }, { status: 400 });
  }
  // Query errors can contain submitted contact details, tokens or document metadata.
  const failure=e instanceof Error?e:null,cause=failure?.cause as {code?:unknown}|undefined;
  console.error("[api] unhandled",{name:failure?.name||"UnknownError",code:typeof cause?.code==="string"&&/^[A-Z0-9]{5}$/.test(cause.code)?cause.code:undefined,frames:failure?.stack?.split("\n").filter(line=>/^\s+at /.test(line)).slice(0,8)});
  return ok({ error: { code: "server_error", message: "Something went wrong. Please try again." } }, { status: 500 });
}

/** Parse bounded UTF-8 JSON, including requests without a Content-Length header. */
export async function body<T>(req: Request, schema: ZodType<T>, maxBytes = 200_000): Promise<T> {
  const tooLarge = () => new HttpError(413, "too_large", "Request is too large.");
  const len = Number(req.headers.get("content-length") || 0);
  if (len > maxBytes) throw tooLarge();
  const reader = req.body?.getReader();
  const chunks: Uint8Array[] = []; let size = 0;
  if (reader) {
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > maxBytes) {
          // Stop consuming an oversized stream before retaining the offending chunk.
          await reader.cancel().catch(() => {});
          throw tooLarge();
        }
        chunks.push(value);
      }
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw bad("Unable to read request body.");
    } finally { reader.releaseLock(); }
  }
  let data: unknown;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks, size));
    data = text ? JSON.parse(text) : {};
  } catch { throw bad("Invalid JSON."); }
  return schema.parse(data);
}

/**
 * Client IP for rate limits and audit. Proxy headers are only honoured when the API is reachable
 * solely through a proxy that overwrites them (Coolify's Traefik does). CLIENT_IP_HEADER names a
 * single trusted header instead (e.g. "cf-connecting-ip" behind Cloudflare).
 * TRUST_PROXY=false ignores forwarding headers entirely.
 */
export function clientIp(req: Request) {
  const named = process.env.CLIENT_IP_HEADER?.trim().toLowerCase();
  if (named) return (req.headers.get(named)?.split(",")[0].trim() || "unknown").slice(0, 64);
  if (process.env.TRUST_PROXY === "false") return "unknown";
  return (req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown").slice(0, 64);
}

const ORIGINS = () => (process.env.APP_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);

/**
 * CSRF defence: state-changing browser requests must come from our own apps.
 * Requests with a Bearer token (mobile/API clients) carry no ambient cookie and are exempt.
 */
export function assertSameOrigin(req: Request) {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return;
  if (req.headers.get("authorization")?.startsWith("Bearer ")) return;
  const origin = req.headers.get("origin");
  const fetchSite = req.headers.get("sec-fetch-site");
  if (origin && ORIGINS().includes(origin)) return;
  if (!origin && fetchSite === "same-origin") return;
  throw forbidden("Request origin not allowed.");
}
