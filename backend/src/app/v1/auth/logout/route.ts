import {audit} from "@/server/audit";
import { ok } from "@/server/http";
import { api } from "@/server/route";
import { clearCookie, getUser, revokeSession } from "@/server/session";

export const POST = api(async (req) => {
  const u = await getUser(req);
  if (u) { await audit(req,u,"auth.logout",{type:"user",id:u.id}); await revokeSession(u.sessionId); }
  return ok({ ok: true }, { headers: { "Set-Cookie": clearCookie() } });
});
