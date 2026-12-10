import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {body,ok} from "@/server/http";
import {FactCheckInput,factCheckAdminList,saveFactCheck} from "@/server/fact-checks";
export const GET=api(async req=>{const user=await requireUser(req,"factchecks.manage");return ok(await factCheckAdminList(user,new URL(req.url).searchParams));});
export const POST=api(async req=>{const user=await requireUser(req,"factchecks.manage");return ok({item:await saveFactCheck(req,user,await body(req,FactCheckInput,400_000))},{status:201});});
