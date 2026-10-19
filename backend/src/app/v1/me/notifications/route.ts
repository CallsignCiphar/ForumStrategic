import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {body,ok} from "@/server/http";
import {limit} from "@/server/rate-limit";
import {notificationList,changeRead,ReadInput} from "@/server/notifications";
export const GET=api(async req=>ok(await notificationList(await requireUser(req,"account.self"),new URL(req.url).searchParams)));
export const PATCH=api(async req=>{const u=await requireUser(req,"account.self");await limit("notifications:read:"+u.id,120,60);return ok(await changeRead(req,u,await body(req,ReadInput)));});
