import {api} from "@/server/route";
import {ok} from "@/server/http";
import {requireUser} from "@/server/session";
import {adminGlobe} from "@/server/globe-management";
export const GET=api(async req=>{await requireUser(req,"globe.manage");return ok(await adminGlobe());});
