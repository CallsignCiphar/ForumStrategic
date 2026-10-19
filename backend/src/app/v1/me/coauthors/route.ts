import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {ok} from "@/server/http";
import {incomingCoauthors} from "@/server/coauthors";
export const GET=api(async req=>{const u=await requireUser(req,"submission.own");return ok({items:await incomingCoauthors(u)});});
