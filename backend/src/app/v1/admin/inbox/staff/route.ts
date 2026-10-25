import {api} from "@/server/route";
import {ok,forbidden} from "@/server/http";
import {requireUser} from "@/server/session";
import {inboxStaff} from "@/server/inbox";
export const GET=api(async req=>{const u=await requireUser(req,"inbox.manage");if(!u.permissions.has("inbox.view"))throw forbidden();return ok({staff:await inboxStaff()});});
