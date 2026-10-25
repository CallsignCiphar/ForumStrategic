import {api} from "@/server/route";import {ok} from "@/server/http";import {requireUser} from "@/server/session";import {advertisingOptions} from "@/server/ads";
export const GET=api(async req=>{await requireUser(req,"ads.view");return ok(await advertisingOptions());});
