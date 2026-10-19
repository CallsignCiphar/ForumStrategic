import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {body,ok} from "@/server/http";
import {limit} from "@/server/rate-limit";
import {preferences,savePreferences,PreferenceInput} from "@/server/notifications";
export const GET=api(async req=>ok(await preferences((await requireUser(req,"account.self")).id)));
export const PUT=api(async req=>{const u=await requireUser(req,"account.self");await limit("notifications:preferences:"+u.id,30,3600);return ok(await savePreferences(req,u,await body(req,PreferenceInput)));});
