import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {ok} from "@/server/http";
import {limit} from "@/server/rate-limit";
import {uploadFactCheckImage} from "@/server/fact-checks";
export const POST=api(async req=>{const user=await requireUser(req,"factchecks.manage");await limit("fact-check:image:"+user.id,60,3600);return ok({media:await uploadFactCheckImage(req,user)},{status:201});});
