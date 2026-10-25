import {freshAdmin} from "@/server/admin-overview";
import {api} from "@/server/route";
import {ok} from "@/server/http";
import {requireUser} from "@/server/session";
import {limit} from "@/server/rate-limit";
import {InboxQuery,listInbox} from "@/server/inbox";
export const GET=api(async req=>{const u=await requireUser(req,"inbox.view");await limit("inbox:list:"+u.id,120,60);const result=await listInbox(u,InboxQuery.parse(Object.fromEntries(new URL(req.url).searchParams)));await freshAdmin(req,u);return ok(result);});
