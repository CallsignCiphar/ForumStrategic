import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {body,ok} from "@/server/http";
import {CategoryInput,taxonomyAdmin,saveCategory} from "@/server/taxonomy-management";
export const GET=api(async req=>{await requireUser(req,"taxonomy.manage");return ok(await taxonomyAdmin());});
export const POST=api(async req=>{const u=await requireUser(req,"taxonomy.manage");return ok({item:await saveCategory(req,u,await body(req,CategoryInput))},{status:201});});
