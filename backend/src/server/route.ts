import {assertOperationalAccess} from "./operational-access";
import { recordSecurityFailure } from "./security-audit";
import { errorResponse, assertSameOrigin } from "./http";

type Handler<P> = (req: Request, ctx: { params: P }) => Promise<Response>;

/** Wraps an API handler: CSRF origin check for writes, uniform error responses, no caching. */
export function api<P = Record<string, string>>(fn: Handler<P>) {
  return async (req: Request, ctx: { params: Promise<P> }) => {
    try {
      assertSameOrigin(req);
      await assertOperationalAccess(req);
      return await fn(req, { params: await ctx.params });
    } catch (e) {
      try { await recordSecurityFailure(req,e); } catch { console.warn("[security audit] recording unavailable"); }
      return errorResponse(e);
    }
  };
}
