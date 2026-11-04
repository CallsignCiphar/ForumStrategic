import { api } from "@/server/route";
import { body, ok } from "@/server/http";
import { requireUser } from "@/server/session";
import { limit } from "@/server/rate-limit";
import { createReauthentication, ReauthenticationInput } from "@/server/reauthentication";

export const POST = api(async req => {
  const actor = await requireUser(req);
  await limit(`sensitive-action:${actor.id}`, 5, 900);
  return ok(await createReauthentication(req, actor, await body(req, ReauthenticationInput, 2048)));
});
