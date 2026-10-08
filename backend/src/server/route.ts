import { errorResponse, assertSameOrigin } from "./http";

type Handler<P> = (req: Request, ctx: { params: P }) => Promise<Response>;

/** Wraps an API handler: CSRF origin check for writes, uniform error responses, no caching. */
export function api<P = Record<string, string>>(fn: Handler<P>) {
  return async (req: Request, ctx: { params: Promise<P> }) => {
    try {
      assertSameOrigin(req);
      return await fn(req, { params: await ctx.params });
    } catch (e) {
      return errorResponse(e);
    }
  };
}
