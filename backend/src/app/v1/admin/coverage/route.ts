import {api} from "@/server/route";
import {ok} from "@/server/http";
import {requireUser} from "@/server/session";
import {coverageHealth} from "@/server/coverage-health";
export const GET=api(async req=>{await requireUser(req,"globe.manage");return ok(await coverageHealth(new URL(req.url).searchParams));});
